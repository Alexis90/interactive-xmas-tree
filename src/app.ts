import * as THREE from 'three';
import { SceneRuntime } from './scene/scene';
import { PhaseMachine } from './sequence/state-machine';
import { wireVisibilityToPhase } from './sequence/visibility-wire';
import { ParticleField } from './scene/particles';
import { Envelope } from './scene/envelope';
import { CameraController, fitDistance } from './scene/camera-controller';
import { Polaroids } from './scene/polaroids';
import { Ornaments } from './scene/ornaments';
import { BackgroundLights } from './scene/background-lights';
import { sampleTreePoints, generateBranchAnchors } from './scene/tree-formation';
import { sampleTextPoints } from './scene/text-formation';
import { detectDeviceTier, particleBudget } from './utils/device-tier';
import { AudioManager } from './audio/audio-manager';
import { DEFAULT_AUDIO_ASSETS } from './audio/assets';
import { resolveGreeting, type ChristmasTreeConfig } from './config';
import type { GestureHandle } from './gestures/gesture-controller';
import { ControlsGuide, stageForPhase } from './ui/controls-guide';
import { CameraHint, queryCameraPermission } from './ui/camera-hint';

const POLAROID_ANCHOR_COUNT = 12;
// Greeting box on a wide screen; on narrow screens it shrinks to the visible width
// and the sentence wraps onto more lines.
const TEXT_MAX_WIDTH = 10.5;
const TEXT_Y_OFFSET = 3.8;
// Default framing distances; portrait screens back off further so nothing is cropped.
const ENVELOPE_DISTANCE = 2.6;
const ENVELOPE_HALF_EXTENTS = { w: 1.25, h: 0.95 };
const TREE_DISTANCE = 10.5;
const TREE_HALF_EXTENTS = { w: 4.0, h: 4.4 };
// How long the fingertip must rest on a photo to select it.
const PHOTO_DWELL_MS = 1000;
// A burst of wheel ticks counts as one zoom interaction for the guide.
const WHEEL_INTERACTION_GAP_MS = 800;

export class App {
  private runtime: SceneRuntime;
  private phase: PhaseMachine;
  private particles: ParticleField;
  private envelope: Envelope;
  private cameraController: CameraController;
  private polaroids: Polaroids;
  private ornaments: Ornaments;
  private backgroundLights: BackgroundLights;
  private elapsedTime = 0;
  private config: ChristmasTreeConfig;
  private unsubFrame: (() => void) | null = null;
  private pointerHandler: ((e: PointerEvent) => void) | null = null;
  private keyHandler: ((e: KeyboardEvent) => void) | null = null;
  private pointer = new THREE.Vector2();
  private hostElement: HTMLElement;
  private canvas: HTMLCanvasElement | null;
  private gestureHandle: GestureHandle | null = null;
  private disposed = false;
  private audio: AudioManager;
  private unwireVisibility: (() => void) | null = null;
  private guide: ControlsGuide;
  private cameraHint: CameraHint | null = null;
  private envelopeOpening = false;
  private photoOpen = false;
  private wheelHandler: (() => void) | null = null;
  private dragHandler: ((e: PointerEvent) => void) | null = null;
  private lastAspect = 0;

  constructor(host: HTMLElement, config: ChristmasTreeConfig) {
    this.config = config;
    this.hostElement = host;
    this.runtime = new SceneRuntime(host, {});
    this.canvas = this.runtime.renderer?.domElement ?? null;

    this.addLights();

    const tier = detectDeviceTier(
      typeof window !== 'undefined' ? window.innerWidth : 1024,
      typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches,
    );
    const budget = particleBudget(tier);
    this.particles = new ParticleField(this.runtime.scene, budget.max);

    this.envelope = new Envelope(this.runtime.scene, { sealLogo: this.config.sealLogo });
    this.cameraController = new CameraController(
      this.runtime.camera,
      this.canvas ?? document.createElement('canvas'),
    );

    const anchors = generateBranchAnchors(POLAROID_ANCHOR_COUNT);
    this.polaroids = new Polaroids(this.runtime.scene, this.config.photos, anchors, {
      renderer: this.runtime.renderer,
      camera: this.runtime.camera,
    });
    this.ornaments = new Ornaments(this.runtime.scene, 64);

    this.backgroundLights = new BackgroundLights(this.runtime.scene, 240);

    this.audio = new AudioManager({ autoplayMusic: this.config.autoplayMusic });

    const coarsePointer =
      typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
    this.guide = new ControlsGuide(host, {
      gestures: config.gestures,
      touch: coarsePointer,
      language: config.language,
    });
    this.frameEnvelope();

    this.phase = new PhaseMachine();
    this.wirePhases();
    this.installInput();
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  public start(): void {
    this.unsubFrame = this.runtime.onFrame((dt) => {
      this.elapsedTime += dt;
      if (this.runtime.camera.aspect !== this.lastAspect) this.onAspectChange();
      this.envelope.update(dt);
      this.particles.update(dt);
      this.cameraController.update();
      this.polaroids.update();
      this.polaroids.updateBillboard(this.runtime.camera);
      this.ornaments.update(dt);
      this.backgroundLights.update(this.elapsedTime);
    });
    this.runtime.start();
    this.unwireVisibility = wireVisibilityToPhase(this.phase);
    this.phase.start();
    void this.polaroids.preload();
    void this.audio.attachAssets({
      ...DEFAULT_AUDIO_ASSETS,
      music: this.config.musicUrl ?? DEFAULT_AUDIO_ASSETS.music,
    });
    void this.envelope.playEntrance();
    if (this.config.gestures) void this.maybeEnableGestures();
  }

  private async maybeEnableGestures(): Promise<void> {
    const { loadGestureController, GestureCursor, DwellSelector } = await import(
      './gestures/gesture-controller'
    );
    const canSteer = (): boolean =>
      this.phase.current() === 'explore' && !this.polaroids.hasSelection();
    const cursor = new GestureCursor(this.hostElement);
    const dwell = new DwellSelector<number>(PHOTO_DWELL_MS);
    const ndc = new THREE.Vector2();
    let pointing = false;
    const stopPointing = (): void => {
      cursor.hide();
      dwell.reset();
      if (pointing && canSteer()) this.cameraController.resumeAutoRotate();
      pointing = false;
    };
    const endCameraHint = this.startCameraHint();
    const handle = await loadGestureController({
      onPoint: (p) => {
        if (!p || !canSteer()) {
          stopPointing();
          return;
        }
        if (!pointing) {
          // Hold the tree still so the photo under the finger doesn't drift away mid-dwell.
          pointing = true;
          this.cameraController.pauseAutoRotate();
        }
        this.guide.showActivity('point');
        ndc.set(p.x * 2 - 1, -(p.y * 2 - 1));
        const idx = this.polaroids.raycast(ndc, this.runtime.camera);
        const { progress, fire } = dwell.update(idx, performance.now());
        cursor.show(p.x, p.y, progress);
        if (fire && idx !== null) {
          pointing = false; // auto-rotate stays paused while the photo is open
          cursor.hide();
          dwell.reset();
          this.openPhoto(idx);
        }
      },
      onOpenPalm: () => {
        if (this.phase.current() === 'explore' && this.polaroids.hasSelection()) this.closePhoto();
      },
      onPinch: () => {
        if (this.phase.current() === 'envelope') this.openEnvelope();
      },
      onOrbit: (dx, dy) => {
        if (!canSteer()) return;
        this.guide.showActivity('orbit');
        this.cameraController.gestureOrbit(dx, dy);
      },
      onZoom: (scale) => {
        if (!canSteer()) return;
        this.guide.showActivity('zoom');
        this.cameraController.gestureZoom(scale);
      },
      onHandCount: (count) => this.guide.setHandCount(count),
      onActiveChange: (active) => {
        if (!canSteer()) return;
        if (active) this.guide.notifyInteraction();
        if (active) this.cameraController.pauseAutoRotate();
        else this.cameraController.resumeAutoRotate();
      },
    }, { onCameraResult: endCameraHint });
    // The component may have been torn down while MediaPipe was loading.
    const disposeAll: GestureHandle = {
      dispose: () => {
        handle.dispose();
        cursor.dispose();
      },
    };
    if (this.disposed) {
      disposeAll.dispose();
      return;
    }
    this.gestureHandle = disposeAll;
    // No camera / MediaPipe: drop the Hand tab from the guide.
    if (handle.stream) this.guide.setCameraStream(handle.stream);
    else this.guide.setGesturesAvailable(false);
  }

  /**
   * Point the user at the browser's camera prompt / address-bar icon while it
   * matters. Returns the callback to run once the camera request is answered.
   */
  private startCameraHint(): (granted: boolean) => void {
    const hint = new CameraHint(this.hostElement, this.config.language);
    this.cameraHint = hint;
    let answered = false;
    let status: PermissionStatus | null = null;
    const onChange = (): void => {
      if (status?.state === 'granted') hint.hide();
    };
    // Already-granted cameras resolve almost instantly, so a short delay keeps the
    // hint from flashing; browsers without the Permissions API still get it.
    const promptTimer = setTimeout(() => {
      if (!answered && !this.disposed && hint.current() === null) hint.show('prompt');
    }, 450);
    void queryCameraPermission().then((s) => {
      status = s;
      if (!s || this.disposed) return;
      s.addEventListener('change', onChange);
      if (s.state === 'granted') clearTimeout(promptTimer);
      else if (s.state === 'denied' && !answered) {
        clearTimeout(promptTimer);
        hint.show('denied');
      }
    });
    return (granted) => {
      answered = true;
      clearTimeout(promptTimer);
      if (granted) {
        hint.hide();
        status?.removeEventListener('change', onChange);
      } else if (status && status.state !== 'denied') {
        // Failed for another reason (no camera, device busy): nothing to unblock.
        hint.hide();
      } else if (hint.current() !== 'denied') {
        hint.show('denied');
      }
    };
  }

  public openEnvelope(): void {
    this.envelopeOpening = true;
    this.syncGuide();
    this.audio.unlock();
    this.audio.play('envelope');
    void this.envelope.playOpen().then(() => this.phase.advance());
  }

  /** Distance from which the whole tree (and the greeting above it) fits on screen. */
  private treeDistance(): number {
    return fitDistance(this.runtime.camera, TREE_HALF_EXTENTS.w, TREE_HALF_EXTENTS.h, TREE_DISTANCE);
  }

  /** Keeps the envelope fully in view, whatever the screen shape. */
  private frameEnvelope(): void {
    const cam = this.runtime.camera;
    const d = fitDistance(cam, ENVELOPE_HALF_EXTENTS.w, ENVELOPE_HALF_EXTENTS.h, ENVELOPE_DISTANCE);
    cam.position.set(0, 0, d);
    cam.lookAt(0, 0, 0);
  }

  private onAspectChange(): void {
    this.lastAspect = this.runtime.camera.aspect;
    if (this.phase.current() === 'envelope' && !this.envelopeOpening) this.frameEnvelope();
  }

  /** The greeting box: as wide as the screen allows at the tree distance, taller when narrow. */
  private textBounds(): { width: number; height: number } {
    const cam = this.runtime.camera;
    const d = this.treeDistance();
    const viewH = 2 * d * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
    const viewW = viewH * (cam.aspect > 0 ? cam.aspect : 1);
    const width = Math.min(TEXT_MAX_WIDTH, viewW * 0.84);
    const height = Math.min(viewH * 0.42, Math.max(2.2, 22 / width));
    return { width, height };
  }

  private addLights(): void {
    const ambient = new THREE.AmbientLight(0xffffff, 0.55);
    const envelopeKey = new THREE.DirectionalLight(0xfff2d4, 0.9);
    envelopeKey.position.set(0.5, 1, 4);
    const star = new THREE.PointLight(0xffe7a0, 2.5, 14);
    star.position.set(0, 5.5, 0);
    const rim = new THREE.DirectionalLight(0x7ab0c8, 0.4);
    rim.position.set(-3, 2, -5);
    this.runtime.scene.add(ambient, envelopeKey, star, rim);
  }

  private syncGuide(): void {
    this.guide.setStage(
      stageForPhase(this.phase.current(), { opening: this.envelopeOpening, photoOpen: this.photoOpen }),
    );
  }

  private openPhoto(idx: number): void {
    this.cameraController.pauseAutoRotate();
    this.photoOpen = true;
    this.guide.notifyInteraction();
    this.syncGuide();
    void this.polaroids.select(idx, this.runtime.camera);
  }

  private closePhoto(): void {
    this.photoOpen = false;
    this.guide.notifyInteraction();
    this.syncGuide();
    void this.polaroids.deselect().then(() => this.cameraController.resumeAutoRotate());
  }

  private wirePhases(): void {
    for (const p of ['envelope', 'burst', 'text', 'tornado', 'tree', 'photos', 'explore'] as const) {
      this.phase.onEnter(p, () => this.syncGuide());
    }
    this.phase.onEnter('burst', () => {
      this.particles.startBurst(this.envelope.getCenter());
      this.audio.play('whoosh');
      void this.envelope.fadeOut();
      void this.cameraController.playIntroPullback(this.treeDistance());
    });
    this.phase.onEnter('text', () => {
      const pts = sampleTextPoints(resolveGreeting(this.config), this.particles.count, this.textBounds());
      for (let i = 1; i < pts.length; i += 3) pts[i] += TEXT_Y_OFFSET;
      this.particles.setTargets(pts);
      this.backgroundLights.setBrightness(2.1, 1600);
    });
    this.phase.onExit('text', () => {
      this.backgroundLights.setBrightness(1.0, 1400);
    });
    this.phase.onEnter('tornado', () => {
      // Sentence dissolves gradually into the sky (no vanishing), then the tree gathers it.
      this.particles.startScatter();
      this.audio.play('whoosh');
    });
    this.phase.onEnter('tree', () => {
      this.particles.setTargets(sampleTreePoints(this.particles.count), {
        kOverride: 0.45,
        smoothMorphMs: 4200,
      });
      this.polaroids.attach();
      this.ornaments.startFadeIn();
    });
    this.phase.onEnter('photos', () => {
      // Polaroids already attached during tree phase; this phase is a brief settle buffer.
    });
    this.phase.onEnter('explore', () => {
      this.cameraController.enableOrbit();
    });
  }

  private installInput(): void {
    if (!this.canvas) return;
    const canvas = this.canvas;

    this.pointerHandler = (e: PointerEvent): void => {
      if (this.phase.current() === 'envelope') {
        this.openEnvelope();
        return;
      }
      if (this.phase.current() !== 'explore') return;
      if (this.polaroids.hasSelection()) {
        this.closePhoto();
        return;
      }
      const rect = canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      const idx = this.polaroids.raycast(this.pointer, this.runtime.camera);
      if (idx !== null) this.openPhoto(idx);
      else {
        // Start of an orbit drag.
        this.guide.notifyInteraction();
        this.guide.showActivity('orbit');
      }
    };

    this.dragHandler = (e: PointerEvent): void => {
      if (e.buttons && this.phase.current() === 'explore' && !this.polaroids.hasSelection()) {
        this.guide.showActivity('orbit');
      }
    };

    this.keyHandler = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && this.polaroids.hasSelection()) this.closePhoto();
    };

    let lastWheelAt = -Infinity;
    this.wheelHandler = (): void => {
      const now = Date.now();
      if (this.phase.current() !== 'explore' || this.polaroids.hasSelection()) return;
      if (now - lastWheelAt > WHEEL_INTERACTION_GAP_MS) this.guide.notifyInteraction();
      this.guide.showActivity('zoom');
      lastWheelAt = now;
    };

    canvas.addEventListener('pointerdown', this.pointerHandler);
    canvas.addEventListener('wheel', this.wheelHandler, { passive: true });
    canvas.addEventListener('pointermove', this.dragHandler);
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.keyHandler);
    }
  }

  public dispose(): void {
    this.disposed = true;
    if (this.canvas && this.pointerHandler) {
      this.canvas.removeEventListener('pointerdown', this.pointerHandler);
    }
    if (this.canvas && this.wheelHandler) {
      this.canvas.removeEventListener('wheel', this.wheelHandler);
    }
    if (this.canvas && this.dragHandler) {
      this.canvas.removeEventListener('pointermove', this.dragHandler);
    }
    this.guide.dispose();
    this.cameraHint?.dispose();
    if (this.keyHandler && typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.keyHandler);
    }
    this.unwireVisibility?.();
    this.gestureHandle?.dispose();
    this.audio.dispose();
    this.unsubFrame?.();
    this.envelope.dispose();
    this.particles.dispose();
    this.cameraController.dispose();
    this.polaroids.dispose();
    this.ornaments.dispose();
    this.backgroundLights.dispose();
    this.runtime.dispose();
    void this.hostElement;
  }
}
