import * as THREE from 'three';
import { SceneRuntime } from './scene/scene';
import { PhaseMachine } from './sequence/state-machine';
import { wireVisibilityToPhase } from './sequence/visibility-wire';
import { ParticleField } from './scene/particles';
import { Envelope } from './scene/envelope';
import { CameraController } from './scene/camera-controller';
import { Polaroids } from './scene/polaroids';
import { BackgroundLights } from './scene/background-lights';
import { sampleTreePoints, generateBranchAnchors } from './scene/tree-formation';
import { sampleTextPoints } from './scene/text-formation';
import { detectDeviceTier, particleBudget } from './utils/device-tier';
import { AudioManager } from './audio/audio-manager';
import { DEFAULT_AUDIO_ASSETS } from './audio/assets';
import type { ChristmasTreeConfig } from './config';
import type { GestureHandle } from './gestures/gesture-controller';

const POLAROID_ANCHOR_COUNT = 40;
const TEXT_BOUNDS = { width: 7.5, height: 1.4 };
const TEXT_Y_OFFSET = 3.8;

export class App {
  private runtime: SceneRuntime;
  private phase: PhaseMachine;
  private particles: ParticleField;
  private envelope: Envelope;
  private cameraController: CameraController;
  private polaroids: Polaroids;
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
  private audio: AudioManager;
  private unwireVisibility: (() => void) | null = null;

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

    this.envelope = new Envelope(this.runtime.scene);
    this.cameraController = new CameraController(
      this.runtime.camera,
      this.canvas ?? document.createElement('canvas'),
    );

    const anchors = generateBranchAnchors(POLAROID_ANCHOR_COUNT);
    this.polaroids = new Polaroids(this.runtime.scene, this.config.photos, anchors);

    this.backgroundLights = new BackgroundLights(this.runtime.scene, 90);

    this.audio = new AudioManager({ autoplayMusic: this.config.autoplayMusic });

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
      this.envelope.update(dt);
      this.particles.update(dt);
      this.cameraController.update();
      this.polaroids.updateBillboard(this.runtime.camera);
      this.backgroundLights.update(this.elapsedTime);
    });
    this.runtime.start();
    this.unwireVisibility = wireVisibilityToPhase(this.phase);
    this.phase.start();
    void this.polaroids.preload();
    void this.audio.attachAssets(DEFAULT_AUDIO_ASSETS);
    void this.envelope.playEntrance();
    if (this.config.gestures) void this.maybeEnableGestures();
  }

  private async maybeEnableGestures(): Promise<void> {
    const { loadGestureController } = await import('./gestures/gesture-controller');
    this.gestureHandle = await loadGestureController(() => {
      if (this.phase.current() === 'envelope') this.openEnvelope();
    });
  }

  public openEnvelope(): void {
    this.audio.unlock();
    this.audio.play('envelope');
    void this.envelope.playOpen().then(() => this.phase.advance());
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

  private wirePhases(): void {
    this.phase.onEnter('burst', () => {
      this.particles.startBurst(this.envelope.getCenter());
      this.audio.play('whoosh');
      void this.envelope.fadeOut();
      void this.cameraController.playIntroPullback();
    });
    this.phase.onEnter('text', () => {
      const pts = sampleTextPoints(this.config.greetingText, this.particles.count, TEXT_BOUNDS);
      for (let i = 1; i < pts.length; i += 3) pts[i] += TEXT_Y_OFFSET;
      this.particles.setTargets(pts);
    });
    this.phase.onEnter('tornado', () => {
      this.particles.startSwirl();
      this.audio.play('whoosh');
    });
    this.phase.onEnter('tree', () => {
      this.particles.setTargets(sampleTreePoints(this.particles.count));
    });
    this.phase.onEnter('photos', () => {
      this.polaroids.attach();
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
        void this.polaroids.deselect().then(() => this.cameraController.resumeAutoRotate());
        return;
      }
      const rect = canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      const idx = this.polaroids.raycast(this.pointer, this.runtime.camera);
      if (idx !== null) {
        this.cameraController.pauseAutoRotate();
        void this.polaroids.select(idx, this.runtime.camera);
      }
    };

    this.keyHandler = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && this.polaroids.hasSelection()) {
        void this.polaroids.deselect().then(() => this.cameraController.resumeAutoRotate());
      }
    };

    canvas.addEventListener('pointerdown', this.pointerHandler);
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.keyHandler);
    }
  }

  public dispose(): void {
    if (this.canvas && this.pointerHandler) {
      this.canvas.removeEventListener('pointerdown', this.pointerHandler);
    }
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
    this.backgroundLights.dispose();
    this.runtime.dispose();
    void this.hostElement;
  }
}
