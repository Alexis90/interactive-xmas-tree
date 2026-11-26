import * as THREE from 'three';
import { PALETTE } from '../config';

const ENTRANCE_MS = 2800;
const OPEN_MS = 1400;

function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5);
}
function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

export type OpenListener = () => void;

export class Envelope {
  public readonly object: THREE.Group;
  private body: THREE.Mesh;
  private flap: THREE.Group;
  private flapPlane: THREE.Mesh;
  private seal: THREE.Mesh;
  private openListeners: Set<OpenListener> = new Set();
  private opening = false;
  private opened = false;
  private wobbleT = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.object = new THREE.Group();

    const bodyGeo = new THREE.BoxGeometry(2.8, 1.9, 0.1);
    const bodyMat = new THREE.MeshStandardMaterial({ color: PALETTE.emerald, roughness: 0.6, metalness: 0.05 });
    this.body = new THREE.Mesh(bodyGeo, bodyMat);
    this.object.add(this.body);

    const flapGeo = new THREE.PlaneGeometry(2.8, 1.05);
    const flapMat = new THREE.MeshStandardMaterial({
      color: PALETTE.emerald,
      roughness: 0.55,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    this.flapPlane = new THREE.Mesh(flapGeo, flapMat);
    this.flapPlane.position.set(0, -0.525, 0);
    this.flap = new THREE.Group();
    this.flap.position.set(0, 0.95, 0.06);
    this.flap.add(this.flapPlane);
    this.object.add(this.flap);

    const sealGeo = new THREE.SphereGeometry(0.16, 16, 16);
    const sealMat = new THREE.MeshStandardMaterial({
      color: PALETTE.gold,
      roughness: 0.3,
      metalness: 0.6,
      transparent: true,
      opacity: 1,
    });
    this.seal = new THREE.Mesh(sealGeo, sealMat);
    this.seal.position.set(0, 0, 0.1);
    this.object.add(this.seal);

    this.object.position.set(0, 0, -10);
    this.object.scale.setScalar(0.8);
    scene.add(this.object);
  }

  public onOpened(cb: OpenListener): () => void {
    this.openListeners.add(cb);
    return () => this.openListeners.delete(cb);
  }

  public playEntrance(): Promise<void> {
    const startZ = -12;
    const endZ = 0;
    return this.tween(ENTRANCE_MS, (t) => {
      const e = easeOutQuint(t);
      this.object.position.z = startZ + (endZ - startZ) * e;
      const s = 0.7 + 0.3 * e;
      this.object.scale.setScalar(s);
    });
  }

  public playOpen(): Promise<void> {
    if (this.opened || this.opening) return Promise.resolve();
    this.opening = true;
    for (const cb of this.openListeners) cb();
    const startRot = 0;
    const endRot = -Math.PI * 0.95;
    return this.tween(OPEN_MS, (t) => {
      const e = easeInOutSine(t);
      this.flap.rotation.x = startRot + (endRot - startRot) * e;
      const mat = this.seal.material as THREE.MeshStandardMaterial;
      mat.opacity = Math.max(0, 1 - e * 1.4);
    }).then(() => {
      this.opened = true;
      this.opening = false;
    });
  }

  public update(dt: number): void {
    if (this.opening || this.opened) return;
    this.wobbleT += dt;
    this.object.rotation.y = Math.sin(this.wobbleT * 1.2) * 0.08;
    this.object.rotation.z = Math.sin(this.wobbleT * 0.9) * 0.04;
  }

  public flapRotationX(): number {
    return this.flap.rotation.x;
  }

  private tween(durationMs: number, step: (t: number) => void): Promise<void> {
    return new Promise((resolve) => {
      const started = Date.now();
      const tick = (): void => {
        if (this.disposed) {
          resolve();
          return;
        }
        const elapsed = Date.now() - started;
        const t = Math.min(1, elapsed / durationMs);
        step(t);
        if (t >= 1) resolve();
        else setTimeout(tick, 16);
      };
      tick();
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.object.removeFromParent();
    (this.body.geometry as THREE.BufferGeometry).dispose();
    (this.body.material as THREE.Material).dispose();
    (this.flapPlane.geometry as THREE.BufferGeometry).dispose();
    (this.flapPlane.material as THREE.Material).dispose();
    (this.seal.geometry as THREE.BufferGeometry).dispose();
    (this.seal.material as THREE.Material).dispose();
    this.openListeners.clear();
  }
}
