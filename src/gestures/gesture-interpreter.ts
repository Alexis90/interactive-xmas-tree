export interface Landmark {
  x: number;
  y: number;
  z: number;
}

export interface TrackedHand {
  /**
   * Source label (e.g. MediaPipe handedness). Informational only: handedness is unreliable
   * for pinched hands and often duplicates, so identity is assigned by wrist proximity.
   */
  id?: string;
  landmarks: Landmark[];
}

export interface GestureDebugState {
  hands: number;
  pinching: number;
  mode: string;
  spread: number | null;
  pointing: boolean;
  openPalm: boolean;
}

export interface GestureCallbacks {
  /** Fired once when a pinch begins (rising edge). */
  onPinch?: () => void;
  /** One-hand pinch-drag. dx/dy in mirrored, normalized screen units (right/down positive). */
  onOrbit?: (dx: number, dy: number) => void;
  /** Two-hand pinch spread. scale > 1 means hands moved apart (zoom in). */
  onZoom?: (scale: number) => void;
  /** Fired when an orbit/zoom gesture starts or ends. */
  onActiveChange?: (active: boolean) => void;
  /**
   * Index-finger pointing (index out, other fingers curled). Emits the fingertip in mirrored
   * screen space (0..1, origin top-left) every frame while pointing, then null once it stops.
   */
  onPoint?: (p: { x: number; y: number } | null) => void;
  /** Fired once when an open palm has been held for OPEN_PALM_HOLD_MS. */
  onOpenPalm?: () => void;
  /** Fired when the number of hands the tracker sees changes. */
  onHandCount?: (count: number) => void;
}

// Hysteresis so a pinch held near the threshold doesn't flicker on/off.
const PINCH_ON = 0.06;
const PINCH_OFF = 0.09;
const PINCH_DEBOUNCE_MS = 500;
// Exponential smoothing of pinch points to tame landmark jitter.
const SMOOTHING = 0.5;
// Ignore sub-pixel jitter.
const MOVE_DEADZONE = 0.002;
const ZOOM_DEADZONE = 0.005;
// Max wrist travel between frames to still count as the same hand.
const MATCH_RADIUS = 0.25;

// Pointer: heavier smoothing than orbit, since the cursor must sit still to dwell.
const POINTER_SMOOTHING = 0.35;
// The fingertip rarely reaches the camera frame edges; map this inner band to the full screen.
const POINTER_MARGIN = 0.15;
const OPEN_PALM_HOLD_MS = 500;
// Thumb–index gap that rules out a pinch for the open-palm pose.
const OPEN_PALM_MIN_THUMB_GAP = 0.12;

type Mode = 'idle' | 'orbit' | 'zoom';

function pinchDistance(l: Landmark[]): number {
  const t = l[4];
  const i = l[8];
  return Math.hypot(t.x - i.x, t.y - i.y, t.z - i.z);
}

/** A finger is extended when its tip is farther from the wrist than its PIP joint. */
function extended(l: Landmark[], tip: number, pip: number): boolean {
  const w = l[0];
  return Math.hypot(l[tip].x - w.x, l[tip].y - w.y) > Math.hypot(l[pip].x - w.x, l[pip].y - w.y);
}

export function isPointing(l: Landmark[]): boolean {
  return extended(l, 8, 6) && !extended(l, 12, 10) && !extended(l, 16, 14) && !extended(l, 20, 18);
}

export function isOpenPalm(l: Landmark[]): boolean {
  return (
    extended(l, 8, 6) && extended(l, 12, 10) && extended(l, 16, 14) && extended(l, 20, 18) &&
    pinchDistance(l) > OPEN_PALM_MIN_THUMB_GAP
  );
}

function toScreen(v: number, mirror: boolean): number {
  const s = (v - POINTER_MARGIN) / (1 - 2 * POINTER_MARGIN);
  const c = Math.min(1, Math.max(0, s));
  return mirror ? 1 - c : c;
}

export class GestureInterpreter {
  private pinching = new Map<string, boolean>();
  private smoothed = new Map<string, { x: number; y: number }>();
  private mode: Mode = 'idle';
  private lastOrbit: { x: number; y: number } | null = null;
  private lastSpread: number | null = null;
  private lastPinchAt = -Infinity;
  private wrists = new Map<string, { x: number; y: number }>();
  private nextId = 0;
  private debug: GestureDebugState = {
    hands: 0, pinching: 0, mode: 'idle', spread: null, pointing: false, openPalm: false,
  };
  private pointer: { x: number; y: number } | null = null;
  private palmSince: number | null = null;
  private palmFired = false;

  constructor(private cb: GestureCallbacks) {}

  public debugState(): GestureDebugState {
    return this.debug;
  }

  /** Assign each hand a stable id by matching its wrist to the nearest wrist from last frame. */
  private assignIds(hands: Landmark[][]): string[] {
    const ids: Array<string | null> = hands.map(() => null);
    const pairs: Array<{ h: number; id: string; d: number }> = [];
    hands.forEach((l, h) => {
      for (const [id, w] of this.wrists) {
        const d = Math.hypot(l[0].x - w.x, l[0].y - w.y);
        if (d < MATCH_RADIUS) pairs.push({ h, id, d });
      }
    });
    pairs.sort((a, b) => a.d - b.d);
    const used = new Set<string>();
    for (const p of pairs) {
      if (ids[p.h] || used.has(p.id)) continue;
      ids[p.h] = p.id;
      used.add(p.id);
    }
    const out = ids.map((id) => id ?? `h${this.nextId++}`);
    this.wrists.clear();
    hands.forEach((l, i) => this.wrists.set(out[i], { x: l[0].x, y: l[0].y }));
    return out;
  }

  public process(hands: TrackedHand[], now: number = Date.now()): void {
    const pinchPoints: Array<{ x: number; y: number }> = [];
    const valid = hands.map((h) => h.landmarks).filter((l) => l[0] && l[4] && l[8]);
    const ids = this.assignIds(valid);
    let newPinch = false;

    valid.forEach((l, i) => {
      const id = ids[i];
      const d = pinchDistance(l);
      const was = this.pinching.get(id) ?? false;
      const is = was ? d < PINCH_OFF : d < PINCH_ON;
      this.pinching.set(id, is);
      if (is && !was) newPinch = true;

      const raw = { x: (l[4].x + l[8].x) / 2, y: (l[4].y + l[8].y) / 2 };
      const prev = this.smoothed.get(id);
      const p = prev && was
        ? { x: prev.x + (raw.x - prev.x) * SMOOTHING, y: prev.y + (raw.y - prev.y) * SMOOTHING }
        : raw;
      this.smoothed.set(id, p);
      if (is) pinchPoints.push(p);
    });
    const seen = new Set(ids);
    for (const id of [...this.pinching.keys()]) {
      if (!seen.has(id)) {
        this.pinching.delete(id);
        this.smoothed.delete(id);
      }
    }

    if (newPinch && now - this.lastPinchAt > PINCH_DEBOUNCE_MS) {
      this.lastPinchAt = now;
      this.cb.onPinch?.();
    }

    const next: Mode = pinchPoints.length >= 2 ? 'zoom' : pinchPoints.length === 1 ? 'orbit' : 'idle';
    if (next !== this.mode) {
      // Reset reference points on any mode switch so the camera never jumps.
      this.lastOrbit = null;
      this.lastSpread = null;
      if ((this.mode === 'idle') !== (next === 'idle')) this.cb.onActiveChange?.(next !== 'idle');
      this.mode = next;
    }

    this.debug = {
      hands: valid.length,
      pinching: pinchPoints.length,
      mode: next,
      spread: pinchPoints.length >= 2
        ? Math.hypot(pinchPoints[0].x - pinchPoints[1].x, pinchPoints[0].y - pinchPoints[1].y)
        : null,
      pointing: false,
      openPalm: valid.some(isOpenPalm),
    };

    if (next === 'orbit') {
      const p = pinchPoints[0];
      if (this.lastOrbit) {
        // Camera image is unmirrored: moving the hand right lowers x, so flip it.
        const dx = -(p.x - this.lastOrbit.x);
        const dy = p.y - this.lastOrbit.y;
        if (Math.abs(dx) > MOVE_DEADZONE || Math.abs(dy) > MOVE_DEADZONE) {
          this.cb.onOrbit?.(dx, dy);
          this.lastOrbit = p;
        }
      } else {
        this.lastOrbit = p;
      }
    } else if (next === 'zoom') {
      const [a, b] = pinchPoints;
      const spread = Math.hypot(a.x - b.x, a.y - b.y);
      if (this.lastSpread && spread > 0) {
        if (Math.abs(spread - this.lastSpread) > ZOOM_DEADZONE) {
          this.cb.onZoom?.(spread / this.lastSpread);
          this.lastSpread = spread;
        }
      } else {
        this.lastSpread = spread;
      }
    }

    this.processPointer(valid, ids, next);
    this.processOpenPalm(valid, now);
  }

  private processPointer(hands: Landmark[][], ids: string[], mode: Mode): void {
    // Pointing only while no orbit/zoom grab is in progress.
    const i = mode === 'idle'
      ? hands.findIndex((l, k) => !this.pinching.get(ids[k]) && isPointing(l))
      : -1;
    if (i < 0) {
      if (this.pointer) {
        this.pointer = null;
        this.cb.onPoint?.(null);
      }
      return;
    }
    this.debug.pointing = true;
    const tip = hands[i][8];
    const raw = { x: toScreen(tip.x, true), y: toScreen(tip.y, false) };
    const prev = this.pointer;
    this.pointer = prev
      ? {
          x: prev.x + (raw.x - prev.x) * POINTER_SMOOTHING,
          y: prev.y + (raw.y - prev.y) * POINTER_SMOOTHING,
        }
      : raw;
    this.cb.onPoint?.(this.pointer);
  }

  private processOpenPalm(hands: Landmark[][], now: number): void {
    if (!hands.some(isOpenPalm)) {
      this.palmSince = null;
      this.palmFired = false;
      return;
    }
    if (this.palmSince === null) this.palmSince = now;
    if (!this.palmFired && now - this.palmSince >= OPEN_PALM_HOLD_MS) {
      this.palmFired = true;
      this.cb.onOpenPalm?.();
    }
  }
}
