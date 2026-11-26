import * as THREE from 'three';
import { PALETTE } from '../config';

const ENTRANCE_MS = 2800;
const OPEN_MS = 1400;
const FADE_MS = 1200;

function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5);
}
function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

export type OpenListener = () => void;

const BODY_WIDTH = 1.9;
const BODY_HEIGHT = 1.28;
const BODY_DEPTH = 0.06;

function makeStarShape(outer: number, inner: number, points: number): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

export class Envelope {
  public readonly object: THREE.Group;
  private materials: THREE.MeshStandardMaterial[] = [];
  private body: THREE.Mesh;
  private flap: THREE.Group;
  private flapPlane: THREE.Mesh;
  private seal: THREE.Group;
  private sealDisc: THREE.Mesh;
  private sealStar: THREE.Mesh;
  private openListeners: Set<OpenListener> = new Set();
  private opening = false;
  private opened = false;
  private wobbleT = 0;
  private disposed = false;
  private faded = false;

  constructor(scene: THREE.Scene) {
    this.object = new THREE.Group();

    const bodyGeo = new THREE.BoxGeometry(BODY_WIDTH, BODY_HEIGHT, BODY_DEPTH);
    const bodyMat = this.makeMat(PALETTE.emerald, 0.55, 0.12);
    this.body = new THREE.Mesh(bodyGeo, bodyMat);
    this.object.add(this.body);

    const flapHeight = BODY_HEIGHT * 0.55;
    const flapGeo = new THREE.PlaneGeometry(BODY_WIDTH, flapHeight);
    const flapMat = this.makeMat(PALETTE.emerald, 0.5, 0.12);
    this.flapPlane = new THREE.Mesh(flapGeo, flapMat);
    this.flapPlane.position.set(0, -flapHeight / 2, 0);
    const flapInner = new THREE.Mesh(flapGeo.clone(), this.makeMat(PALETTE.ivory, 0.5, 0.05));
    flapInner.position.set(0, -flapHeight / 2, -0.002);
    flapInner.rotation.y = Math.PI;
    this.flap = new THREE.Group();
    this.flap.position.set(0, BODY_HEIGHT / 2, BODY_DEPTH / 2 + 0.003);
    this.flap.add(this.flapPlane, flapInner);
    this.object.add(this.flap);

    this.seal = new THREE.Group();
    const discGeo = new THREE.CylinderGeometry(0.19, 0.2, 0.05, 48);
    const sealMat = this.makeMat(PALETTE.gold, 0.22, 0.85);
    this.sealDisc = new THREE.Mesh(discGeo, sealMat);
    this.sealDisc.rotation.x = Math.PI / 2;

    const starShape = makeStarShape(0.11, 0.045, 5);
    const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.025, bevelEnabled: false });
    this.sealStar = new THREE.Mesh(starGeo, sealMat);
    this.sealStar.position.z = 0.03;
    this.seal.add(this.sealDisc, this.sealStar);
    this.seal.position.set(0, -0.04, BODY_DEPTH / 2 + 0.03);
    this.object.add(this.seal);

    this.object.position.set(0, 0, -12);
    this.object.scale.setScalar(0.7);
    scene.add(this.object);
  }

  private makeMat(color: string, roughness: number, metalness: number): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      transparent: true,
      opacity: 1,
      side: THREE.DoubleSide,
    });
    this.materials.push(m);
    return m;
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
    const sealMats = [this.sealDisc.material as THREE.MeshStandardMaterial, this.sealStar.material as THREE.MeshStandardMaterial];
    return this.tween(OPEN_MS, (t) => {
      const e = easeInOutSine(t);
      this.flap.rotation.x = startRot + (endRot - startRot) * e;
      const sealOp = Math.max(0, 1 - e * 1.4);
      for (const m of sealMats) m.opacity = sealOp;
      this.seal.scale.setScalar(1 - 0.3 * e);
    }).then(() => {
      this.opened = true;
      this.opening = false;
    });
  }

  public fadeOut(): Promise<void> {
    if (this.faded) return Promise.resolve();
    this.faded = true;
    const startOps = this.materials.map((m) => m.opacity);
    return this.tween(FADE_MS, (t) => {
      const e = easeInOutSine(t);
      for (let i = 0; i < this.materials.length; i++) {
        this.materials[i].opacity = startOps[i] * (1 - e);
      }
      this.object.scale.setScalar(1 - 0.3 * e);
    }).then(() => {
      this.object.visible = false;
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
    this.object.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
    });
    for (const m of this.materials) m.dispose();
    this.openListeners.clear();
  }
}
