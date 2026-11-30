import { ILLUSTRATIONS, ICON_CHEVRON_DOWN, ICON_HAND, ICON_NEXT, ICON_PREV, type IllustrationKey } from './guide-illustrations';
import { GUIDE_STYLES } from './guide-styles';
import type { Phase } from '../sequence/state-machine';

/** What the scene is doing, from the guide's point of view. */
export type GuideStage = 'envelope' | 'transition' | 'explore' | 'photo';
export type GuideMode = 'hand' | 'mouse' | 'touch';

export interface GuideStep {
  key: IllustrationKey;
  title: string;
  desc: string;
}

const STEPS: Record<GuideMode, Record<Exclude<GuideStage, 'transition'>, GuideStep[]>> = {
  hand: {
    envelope: [{ key: 'pinch', title: 'Pinch to open', desc: 'Touch your thumb and index fingertips together, or just click / tap.' }],
    explore: [
      { key: 'pinchdrag', title: 'Pinch & drag to orbit', desc: 'Hold a pinch and move your hand to turn around the tree.' },
      { key: 'twohand', title: 'Pinch with both hands to zoom', desc: 'Move your hands apart to zoom in, together to zoom out.' },
      { key: 'point', title: 'Point & hold to open a photo', desc: 'Aim at a Polaroid with your index finger and hold still for 1 second.' },
    ],
    photo: [{ key: 'palm', title: 'Open palm to release the photo', desc: 'Show a flat, open hand for half a second.' }],
  },
  mouse: {
    envelope: [{ key: 'click', title: 'Click or tap to open', desc: 'Anywhere on the envelope.' }],
    explore: [
      { key: 'drag', title: 'Drag to orbit', desc: 'Click and drag to turn around the tree.' },
      { key: 'scroll', title: 'Scroll to zoom', desc: 'Use the mouse wheel to zoom in and out.' },
      { key: 'clickphoto', title: 'Click a photo to open it', desc: 'Click any Polaroid to enlarge it.' },
    ],
    photo: [{ key: 'click', title: 'Click again to release the photo', desc: 'Or press Esc.' }],
  },
  touch: {
    envelope: [{ key: 'tap', title: 'Tap to open', desc: 'Anywhere on the envelope.' }],
    explore: [
      { key: 'swipe', title: 'Swipe to orbit', desc: 'Drag one finger across the screen to turn around the tree.' },
      { key: 'twofinger', title: 'Pinch with two fingers to zoom', desc: 'Spread your fingers to zoom in, pinch to zoom out.' },
      { key: 'tapphoto', title: 'Tap a photo to open it', desc: 'Tap any Polaroid to enlarge it.' },
    ],
    photo: [{ key: 'tap', title: 'Tap again to release the photo', desc: 'Anywhere on the screen.' }],
  },
};

/** Tips for a mode and stage. Empty while the scene is transitioning (the guide is hidden then). */
export function stepsFor(mode: GuideMode, stage: GuideStage): GuideStep[] {
  if (stage === 'transition') return [];
  return STEPS[mode][stage];
}

/** What the user is doing right now, so the guide can show the matching tip. */
export type GuideActivity = 'orbit' | 'zoom' | 'point';

const ACTIVITY_INDEX: Record<GuideActivity, number> = { orbit: 0, zoom: 1, point: 2 };

/** Maps the scene phase to a guide stage. */
export function stageForPhase(phase: Phase, opts: { opening?: boolean; photoOpen?: boolean } = {}): GuideStage {
  if (phase === 'envelope') return opts.opening ? 'transition' : 'envelope';
  if (phase === 'explore') return opts.photoOpen ? 'photo' : 'explore';
  return 'transition';
}

export interface ControlsGuideOptions {
  /** Hand gestures are enabled: start in Hand mode and show the Hand tab. */
  gestures: boolean;
  /** Touch device: the pointer tab reads "Touch" and shows touch tips. */
  touch: boolean;
  /** Milliseconds between tips while exploring. */
  rotateMs?: number;
  /** Auto-minimise after this many interactions while exploring. */
  collapseAfterInteractions?: number;
  /** Auto-minimise after this long exploring. */
  collapseAfterMs?: number;
  /** After the user stops interacting, wait this long before rotating tips again. */
  idleResumeMs?: number;
}

const COMPACT_MAX_WIDTH = 560;

/**
 * A small corner window that shows the controls for the current stage of the scene,
 * with an animated illustration of each mouse / touch / hand gesture.
 */
export class ControlsGuide {
  public readonly root: HTMLDivElement;
  private opts: Required<ControlsGuideOptions>;
  private stage: GuideStage = 'envelope';
  private mode: GuideMode;
  private gesturesAvailable: boolean;
  private index = 0;
  private collapsed = false;
  private userToggled = false;
  private autoCollapsed = false;
  private interactions = 0;
  private hovering = false;
  private cameraActive = false;
  private active = false;
  private lastActivityAt = -Infinity;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private rotateTimer: ReturnType<typeof setInterval> | null = null;
  private collapseTimer: ReturnType<typeof setTimeout> | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private renderedKey: string | null = null;

  private el: {
    modes: HTMLDivElement;
    pointerBtn: HTMLButtonElement;
    handBtn: HTMLButtonElement;
    stage: HTMLDivElement;
    title: HTMLDivElement;
    desc: HTMLDivElement;
    nav: HTMLDivElement;
    dots: HTMLDivElement;
    cam: HTMLDivElement;
    camStatus: HTMLSpanElement;
    video: HTMLVideoElement;
  };

  constructor(private host: HTMLElement, options: ControlsGuideOptions) {
    this.opts = { rotateMs: 4500, collapseAfterInteractions: 3, collapseAfterMs: 20000, idleResumeMs: 3000, ...options };
    this.gesturesAvailable = options.gestures;
    this.mode = options.gestures ? 'hand' : this.pointerMode();

    this.root = document.createElement('div');
    this.root.className = 'ctg';
    this.root.innerHTML = `
<style>${GUIDE_STYLES}</style>
<button type="button" class="ctg-pill" aria-label="Show controls guide">
  <span class="ctg-pill-icon">${ICON_HAND}</span>How to explore
</button>
<aside class="ctg-card" aria-label="Controls guide">
  <div class="ctg-head">
    <span class="ctg-title">How to explore</span>
    <div class="ctg-modes" role="group" aria-label="Input method">
      <button type="button" class="ctg-mode" data-mode="pointer"></button>
      <button type="button" class="ctg-mode" data-mode="hand">Hand</button>
    </div>
    <button type="button" class="ctg-icon-btn ctg-min" aria-label="Minimise guide">${ICON_CHEVRON_DOWN}</button>
  </div>
  <div class="ctg-body">
    <div class="ctg-stage"></div>
    <div class="ctg-text"><div class="ctg-step-title"></div><div class="ctg-step-desc"></div></div>
  </div>
  <div class="ctg-nav">
    <div class="ctg-dots"></div>
    <button type="button" class="ctg-icon-btn ctg-prev" aria-label="Previous tip">${ICON_PREV}</button>
    <button type="button" class="ctg-icon-btn ctg-next" aria-label="Next tip">${ICON_NEXT}</button>
  </div>
  <div class="ctg-cam" hidden>
    <div class="ctg-cam-view"><video muted playsinline autoplay></video></div>
    <div class="ctg-cam-text">
      <span class="ctg-cam-status"><span class="ctg-cam-dot"></span><span class="ctg-cam-label">Starting camera…</span></span>
      <span class="ctg-cam-hint">Your movements are mirrored</span>
    </div>
  </div>
</aside>`;

    const q = <T extends Element>(sel: string): T => this.root.querySelector(sel) as T;
    this.el = {
      modes: q('.ctg-modes'),
      pointerBtn: q('[data-mode="pointer"]'),
      handBtn: q('[data-mode="hand"]'),
      stage: q('.ctg-stage'),
      title: q('.ctg-step-title'),
      desc: q('.ctg-step-desc'),
      nav: q('.ctg-nav'),
      dots: q('.ctg-dots'),
      cam: q('.ctg-cam'),
      camStatus: q('.ctg-cam-label'),
      video: q('video'),
    };
    this.el.video.muted = true;
    this.el.pointerBtn.textContent = options.touch ? 'Touch' : 'Mouse';

    q<HTMLButtonElement>('.ctg-pill').addEventListener('click', () => this.setCollapsed(false, true));
    q<HTMLButtonElement>('.ctg-min').addEventListener('click', () => this.setCollapsed(true, true));
    q<HTMLButtonElement>('.ctg-prev').addEventListener('click', () => this.go(this.index - 1, true));
    q<HTMLButtonElement>('.ctg-next').addEventListener('click', () => this.go(this.index + 1, true));
    this.el.pointerBtn.addEventListener('click', () => this.setMode(this.pointerMode()));
    this.el.handBtn.addEventListener('click', () => this.setMode('hand'));
    this.root.addEventListener('pointerenter', () => (this.hovering = true));
    this.root.addEventListener('pointerleave', () => (this.hovering = false));

    host.appendChild(this.root);
    this.observeSize();
    this.render();
  }

  public currentStage(): GuideStage {
    return this.stage;
  }

  public currentMode(): GuideMode {
    return this.mode;
  }

  public currentStep(): GuideStep | null {
    const list = stepsFor(this.mode, this.stage);
    return list.length ? list[this.stepIndex(list)] : null;
  }

  public isCollapsed(): boolean {
    return this.collapsed;
  }

  public isHidden(): boolean {
    return this.stage === 'transition';
  }

  public setStage(stage: GuideStage): void {
    if (stage === this.stage) return;
    const enteringExplore = stage === 'explore' && this.stage !== 'photo';
    this.stage = stage;
    if (enteringExplore) {
      this.index = 0;
      this.startCollapseTimer();
    }
    // Back from a photo: let the user settle before tips start rotating again.
    if (stage === 'explore' && !enteringExplore) this.markActive();
    this.syncRotation();
    this.render();
  }

  /**
   * The user is orbiting / zooming / pointing: show that tip and hold it there. Tips rotate
   * again once nothing has happened for `idleResumeMs`.
   */
  public showActivity(activity: GuideActivity): void {
    if (this.stage !== 'explore') return;
    const i = ACTIVITY_INDEX[activity];
    const changed = i !== this.index;
    // Gesture callbacks fire every frame; only re-arm the idle clock a few times a second.
    const now = Date.now();
    if (!changed && this.active && now - this.lastActivityAt < 250) return;
    this.lastActivityAt = now;
    this.index = i;
    this.markActive();
    if (changed) this.render();
  }

  /** Call when the camera or MediaPipe turned out to be unavailable: drops the Hand tab. */
  public setGesturesAvailable(available: boolean): void {
    this.gesturesAvailable = available;
    if (!available) {
      this.setCameraStream(null);
      if (this.mode === 'hand') this.mode = this.pointerMode();
    }
    this.render();
  }

  public setCameraStream(stream: MediaStream | null): void {
    // With the camera on, the user is learning hand gestures: keep the guide open.
    this.cameraActive = stream !== null;
    if (this.cameraActive && this.collapsed && !this.userToggled) {
      this.collapsed = false;
      this.syncRotation();
      this.render();
    }
    const v = this.el.video;
    try {
      v.srcObject = stream;
      if (stream) void v.play?.()?.catch?.(() => {});
    } catch {
      // happy-dom / older browsers: the thumbnail is optional.
    }
    this.el.camStatus.textContent = stream ? 'Show your hand to the camera' : 'Starting camera…';
  }

  public setHandCount(count: number): void {
    this.el.cam.classList.toggle('has-hand', count > 0);
    this.el.camStatus.textContent = count > 0 ? 'Hand detected' : 'Show your hand to the camera';
  }

  /** Counts a successful interaction (orbit, zoom, photo open / close); auto-minimises after a few. */
  public notifyInteraction(): void {
    if (this.stage !== 'explore' && this.stage !== 'photo') return;
    this.interactions += 1;
    if (this.interactions >= this.opts.collapseAfterInteractions) this.autoCollapse();
  }

  public dispose(): void {
    this.stopRotation();
    if (this.collapseTimer) clearTimeout(this.collapseTimer);
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.resizeObserver?.disconnect();
    this.setCameraStream(null);
    this.root.remove();
  }

  // ---- internals ----

  private pointerMode(): GuideMode {
    return this.opts.touch ? 'touch' : 'mouse';
  }

  private setMode(mode: GuideMode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    this.index = 0;
    this.syncRotation();
    this.render();
  }

  private setCollapsed(collapsed: boolean, byUser: boolean): void {
    if (byUser) this.userToggled = true;
    this.collapsed = collapsed;
    this.syncRotation();
    this.render();
  }

  private markActive(): void {
    this.active = true;
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      this.idleTimer = null;
      this.active = false;
    }, this.opts.idleResumeMs);
    this.syncRotation(); // restart the clock so the next tip doesn't flip in right away
  }

  private autoCollapse(): void {
    if (this.autoCollapsed || this.userToggled || this.cameraActive) return;
    this.autoCollapsed = true;
    this.setCollapsed(true, false);
  }

  private startCollapseTimer(): void {
    if (this.collapseTimer || this.autoCollapsed) return;
    this.collapseTimer = setTimeout(() => this.autoCollapse(), this.opts.collapseAfterMs);
  }

  private go(i: number, byUser = false): void {
    const n = stepsFor(this.mode, this.stage).length;
    if (!n) return;
    this.index = ((i % n) + n) % n;
    if (byUser) this.syncRotation(); // restart the clock so the chosen tip stays up
    this.render();
  }

  private stepIndex(list: GuideStep[]): number {
    return Math.min(this.index, list.length - 1);
  }

  private syncRotation(): void {
    this.stopRotation();
    if (this.stage !== 'explore' || this.collapsed) return;
    // Rotate only while the user is idle (not interacting, not hovering the guide).
    this.rotateTimer = setInterval(() => {
      if (!this.hovering && !this.active) this.go(this.index + 1);
    }, this.opts.rotateMs);
  }

  private stopRotation(): void {
    if (this.rotateTimer) clearInterval(this.rotateTimer);
    this.rotateTimer = null;
  }

  private observeSize(): void {
    const update = (): void => {
      const w = this.host.clientWidth;
      this.root.classList.toggle('is-compact', w > 0 && w <= COMPACT_MAX_WIDTH);
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(update);
      this.resizeObserver.observe(this.host);
    }
  }

  private render(): void {
    const r = this.root.classList;
    r.toggle('is-hidden', this.isHidden());
    r.toggle('is-collapsed', this.collapsed);
    this.root.setAttribute('aria-hidden', String(this.isHidden()));

    this.el.modes.hidden = !this.gesturesAvailable;
    this.el.pointerBtn.setAttribute('aria-pressed', String(this.mode !== 'hand'));
    this.el.handBtn.setAttribute('aria-pressed', String(this.mode === 'hand'));
    this.el.cam.hidden = !(this.gesturesAvailable && this.mode === 'hand');

    const list = stepsFor(this.mode, this.stage);
    if (!list.length) return; // hidden; keep the last tip on screen while it fades out
    const i = this.stepIndex(list);
    const step = list[i];

    const key = `${this.mode}:${step.key}`;
    if (key !== this.renderedKey) {
      this.renderedKey = key;
      this.el.stage.innerHTML = ILLUSTRATIONS[step.key];
    }
    this.el.title.textContent = step.title;
    this.el.desc.textContent = step.desc;

    this.el.nav.hidden = list.length < 2;
    if (this.el.dots.childElementCount !== list.length || this.el.dots.dataset.mode !== this.mode) {
      this.el.dots.dataset.mode = this.mode;
      this.el.dots.replaceChildren(
        ...list.map((s, j) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'ctg-dot';
          b.setAttribute('aria-label', `Tip ${j + 1}: ${s.title}`);
          b.addEventListener('click', () => this.go(j, true));
          return b;
        }),
      );
    }
    Array.from(this.el.dots.children).forEach((d, j) => d.setAttribute('aria-current', String(j === i)));
  }
}
