import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const PULLBACK_MS = 5000;
// A full sweep of the hand across the camera frame ≈ 1.2 turns of the tree.
const GESTURE_ORBIT_SPEED = Math.PI * 2.4;
// Amplifies two-hand spread so a comfortable arm movement covers the zoom range.
const GESTURE_ZOOM_GAIN = 1.6;

function easeInOutQuint(t: number): number {
  return t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;
}

/**
 * Camera distance at which a box of the given half-extents (centred on the view
 * axis) fits in view at the camera's current aspect, never closer than `minDistance`.
 * Keeps the envelope / tree / greeting fully visible on portrait phone screens.
 */
export function fitDistance(
  camera: THREE.PerspectiveCamera,
  halfWidth: number,
  halfHeight: number,
  minDistance: number,
): number {
  const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  const aspect = camera.aspect > 0 ? camera.aspect : 1;
  return Math.max(minDistance, halfHeight / tanV, halfWidth / (tanV * aspect));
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

  public playIntroPullback(distance = 10.5): Promise<void> {
    const start = this.camera.position.clone();
    const end = new THREE.Vector3(0, 3.6, distance);
    const startTarget = new THREE.Vector3(0, 0, 0);
    const endTarget = new THREE.Vector3(0, 3.6, 0);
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
    this.orbit.minDistance = 7;
    this.orbit.target.set(0, 3.6, 0);
    // Portrait screens start further back to fit the tree; leave room to zoom out from there.
    this.orbit.maxDistance = Math.max(24, this.camera.position.distanceTo(this.orbit.target) * 1.4);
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

  /** Hand-gesture orbit. dx/dy are normalized screen deltas (right/down positive). */
  public gestureOrbit(dx: number, dy: number): void {
    if (!this.orbit) return;
    const offset = this.camera.position.clone().sub(this.orbit.target);
    const s = new THREE.Spherical().setFromVector3(offset);
    // Same feel as dragging the mouse: drag right spins the tree to the right.
    s.theta -= dx * GESTURE_ORBIT_SPEED;
    s.phi = THREE.MathUtils.clamp(
      s.phi - dy * GESTURE_ORBIT_SPEED,
      this.orbit.minPolarAngle + 0.05,
      Math.min(this.orbit.maxPolarAngle, Math.PI) - 0.05,
    );
    s.makeSafe();
    this.camera.position.copy(this.orbit.target).add(offset.setFromSpherical(s));
    this.camera.lookAt(this.orbit.target);
  }

  /** Hand-gesture zoom. scale > 1 moves the camera closer. */
  public gestureZoom(scale: number): void {
    if (!this.orbit || scale <= 0) return;
    const offset = this.camera.position.clone().sub(this.orbit.target);
    const dist = THREE.MathUtils.clamp(
      offset.length() / Math.pow(scale, GESTURE_ZOOM_GAIN),
      this.orbit.minDistance,
      this.orbit.maxDistance,
    );
    this.camera.position.copy(this.orbit.target).add(offset.setLength(dist));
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
