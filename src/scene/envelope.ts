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

const BODY_WIDTH = 3.0;
const BODY_HEIGHT = 2.05;
const BODY_DEPTH = 0.08;
const TRIM_THICKNESS = 0.04;
const TRIM_DEPTH = 0.09;

function buildTrim(w: number, h: number, mat: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(w, TRIM_THICKNESS, TRIM_DEPTH), mat);
  top.position.set(0, h / 2 - TRIM_THICKNESS / 2, 0);
  const bot = new THREE.Mesh(new THREE.BoxGeometry(w, TRIM_THICKNESS, TRIM_DEPTH), mat);
  bot.position.set(0, -h / 2 + TRIM_THICKNESS / 2, 0);
  const left = new THREE.Mesh(new THREE.BoxGeometry(TRIM_THICKNESS, h, TRIM_DEPTH), mat);
  left.position.set(-w / 2 + TRIM_THICKNESS / 2, 0, 0);
  const right = new THREE.Mesh(new THREE.BoxGeometry(TRIM_THICKNESS, h, TRIM_DEPTH), mat);
  right.position.set(w / 2 - TRIM_THICKNESS / 2, 0, 0);
  group.add(top, bot, left, right);
  return group;
}

export class Envelope {
  public readonly object: THREE.Group;
  private materials: THREE.MeshStandardMaterial[] = [];
  private body: THREE.Mesh;
  private flap: THREE.Group;
  private flapPlane: THREE.Mesh;
  private seal: THREE.Group;
  private sealDisc: THREE.Mesh;
  private sealEmboss: THREE.Mesh;
  private openListeners: Set<OpenListener> = new Set();
  private opening = false;
  private opened = false;
  private wobbleT = 0;
  private disposed = false;
  private faded = false;

  constructor(scene: THREE.Scene) {
    this.object = new THREE.Group();

    const bodyGeo = new THREE.BoxGeometry(BODY_WIDTH, BODY_HEIGHT, BODY_DEPTH);
    const bodyMat = this.makeMat(PALETTE.champagne, 0.55, 0.05);
    this.body = new THREE.Mesh(bodyGeo, bodyMat);
    this.object.add(this.body);

    const goldMat = this.makeMat(PALETTE.gold, 0.3, 0.7);
    const bodyTrim = buildTrim(BODY_WIDTH, BODY_HEIGHT, goldMat);
    bodyTrim.position.z = BODY_DEPTH / 2;
    this.object.add(bodyTrim);

    const foldLinesMat = this.makeMat(PALETTE.gold, 0.45, 0.5);
    const foldAngle = Math.atan2(BODY_HEIGHT / 2, BODY_WIDTH / 2);
    const foldLen = Math.hypot(BODY_WIDTH / 2, BODY_HEIGHT / 2) * 2;
    const foldGeo = new THREE.BoxGeometry(foldLen, 0.012, 0.01);
    const foldA = new THREE.Mesh(foldGeo, foldLinesMat);
    foldA.position.z = BODY_DEPTH / 2 + 0.001;
    foldA.rotation.z = foldAngle;
    const foldB = new THREE.Mesh(foldGeo, foldLinesMat);
    foldB.position.z = BODY_DEPTH / 2 + 0.001;
    foldB.rotation.z = -foldAngle;
    this.object.add(foldA, foldB);

    const flapHeight = BODY_HEIGHT * 0.52;
    const flapGeo = new THREE.PlaneGeometry(BODY_WIDTH, flapHeight);
    const flapOuterMat = this.makeMat(PALETTE.ivory, 0.5, 0.05);
    const flapInnerMat = this.makeMat(PALETTE.emerald, 0.45, 0.1);
    this.flapPlane = new THREE.Mesh(flapGeo, flapOuterMat);
    this.flapPlane.position.set(0, -flapHeight / 2, 0);
    const flapInner = new THREE.Mesh(flapGeo, flapInnerMat);
    flapInner.position.set(0, -flapHeight / 2, -0.002);
    flapInner.rotation.y = Math.PI;
    this.flap = new THREE.Group();
    this.flap.position.set(0, BODY_HEIGHT / 2, BODY_DEPTH / 2 + 0.005);
    this.flap.add(this.flapPlane, flapInner);
    this.object.add(this.flap);

    this.seal = new THREE.Group();
    const sealDiscGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.05, 32);
    const sealMat = this.makeMat(PALETTE.gold, 0.25, 0.75);
    this.sealDisc = new THREE.Mesh(sealDiscGeo, sealMat);
    this.sealDisc.rotation.x = Math.PI / 2;
    const sealEmbossGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.03, 6);
    this.sealEmboss = new THREE.Mesh(sealEmbossGeo, sealMat);
    this.sealEmboss.rotation.x = Math.PI / 2;
    this.sealEmboss.position.z = 0.04;
    this.seal.add(this.sealDisc, this.sealEmboss);
    this.seal.position.set(0, -0.05, BODY_DEPTH / 2 + 0.03);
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
    const sealMats = [this.sealDisc.material as THREE.MeshStandardMaterial, this.sealEmboss.material as THREE.MeshStandardMaterial];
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
      this.object.scale.setScalar((0.7 + 0.3) * (1 - 0.3 * e));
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
