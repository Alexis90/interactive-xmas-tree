import * as THREE from 'three';
import { SceneRuntime } from './scene/scene';
import { PhaseMachine } from './sequence/state-machine';
import { ParticleField } from './scene/particles';
import { Envelope } from './scene/envelope';
import { CameraController } from './scene/camera-controller';
import { tornadoPoints } from './scene/tornado';
import { detectDeviceTier, particleBudget } from './utils/device-tier';
import type { ChristmasTreeConfig } from './config';

export class App {
  private runtime: SceneRuntime;
  private phase: PhaseMachine;
  private particles: ParticleField;
  private envelope: Envelope;
  private cameraController: CameraController;
  private config: ChristmasTreeConfig;
  private unsubFrame: (() => void) | null = null;

  constructor(host: HTMLElement, config: ChristmasTreeConfig) {
    this.config = config;
    this.runtime = new SceneRuntime(host, {});

    this.addLights();

    const tier = detectDeviceTier(
      typeof window !== 'undefined' ? window.innerWidth : 1024,
      typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches,
    );
    const budget = particleBudget(tier);
    const particleCount = Math.floor((budget.min + budget.max) / 2);
    this.particles = new ParticleField(this.runtime.scene, particleCount);

    this.envelope = new Envelope(this.runtime.scene);
    this.cameraController = new CameraController(
      this.runtime.camera,
      this.runtime.renderer?.domElement ?? host.appendChild(document.createElement('canvas')),
    );

    this.phase = new PhaseMachine();
    this.wirePhases();
  }

  public start(): void {
    this.unsubFrame = this.runtime.onFrame((dt) => {
      this.envelope.update(dt);
      this.particles.update(dt);
      this.cameraController.update();
    });
    this.runtime.start();
    this.phase.start();
    void this.envelope.playEntrance();
  }

  private addLights(): void {
    const ambient = new THREE.AmbientLight(0xffffff, 0.3);
    const star = new THREE.PointLight(0xffe7a0, 2.5, 12);
    star.position.set(0, 4.5, 0);
    const rim = new THREE.DirectionalLight(0x7ab0c8, 0.4);
    rim.position.set(-3, 2, -5);
    this.runtime.scene.add(ambient, star, rim);
  }

  private wirePhases(): void {
    this.phase.onEnter('tornado', () => {
      this.particles.setTargets(tornadoPoints(this.particles.count));
      void this.cameraController.playIntroPullback();
    });
  }

  public openEnvelope(): void {
    void this.envelope.playOpen().then(() => this.phase.advance());
  }

  public dispose(): void {
    this.unsubFrame?.();
    this.envelope.dispose();
    this.particles.dispose();
    this.cameraController.dispose();
    this.runtime.dispose();
  }
}
