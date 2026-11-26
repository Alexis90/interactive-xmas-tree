import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const PULLBACK_MS = 4500;

function easeInOutQuint(t: number): number {
  return t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;
}

export class CameraController {
  private camera: THREE.PerspectiveCamera;
  private canvas: HTMLCanvasElement;
  private orbit: OrbitControls | null = null;
  private disposed = false;

  constructor(camera: THREE.PerspectiveCamera, canvas: HTMLCanvasElement) {
    this.camera = camera;
    this.canvas = canvas;
  }

  public playIntroPullback(): Promise<void> {
    const start = this.camera.position.clone();
    const end = new THREE.Vector3(0, 2.8, 11.5);
    const startTarget = new THREE.Vector3(0, 0, 0);
    const endTarget = new THREE.Vector3(0, 2.6, 0);
    const currentTarget = new THREE.Vector3();
    return new Promise((resolve) => {
      const started = Date.now();
      const tick = (): void => {
        if (this.disposed) {
          resolve();
          return;
        }
        const elapsed = Date.now() - started;
        const t = Math.min(1, elapsed / PULLBACK_MS);
        const e = easeInOutQuint(t);
        this.camera.position.lerpVectors(start, end, e);
        currentTarget.lerpVectors(startTarget, endTarget, e);
        this.camera.lookAt(currentTarget);
        if (t >= 1) resolve();
        else setTimeout(tick, 16);
      };
      tick();
    });
  }

  public enableOrbit(): void {
    if (this.orbit) return;
    this.orbit = new OrbitControls(this.camera, this.canvas);
    this.orbit.enableDamping = true;
    this.orbit.dampingFactor = 0.08;
    this.orbit.autoRotate = true;
    this.orbit.autoRotateSpeed = 0.25;
    this.orbit.minDistance = 6;
    this.orbit.maxDistance = 20;
    this.orbit.target.set(0, 2.6, 0);
    this.orbit.update();
  }

  public disableOrbit(): void {
    if (!this.orbit) return;
    this.orbit.dispose();
    this.orbit = null;
  }

  public update(): void {
    this.orbit?.update();
  }

  public pauseAutoRotate(): void {
    if (this.orbit) this.orbit.autoRotate = false;
  }

  public resumeAutoRotate(): void {
    if (this.orbit) this.orbit.autoRotate = true;
  }

  public dispose(): void {
    this.disposed = true;
    this.disableOrbit();
  }
}
