import * as THREE from 'three';
import { PALETTE } from '../config';
import { loadSealLogoTexture } from '../utils/seal-logo';

const ENTRANCE_MS = 4000;
const OPEN_MS = 2200;
const FADE_MS = 2000;

function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5);
}
function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

export type OpenListener = () => void;

export interface EnvelopeOptions {
  /** Custom wax-seal logo: SVG URL / path, or raw `<svg>` markup. Falls back to the gold star. */
  sealLogo?: string;
}

const SEAL_FACE_RADIUS = 0.2;

const BODY_WIDTH = 2.05;
const BODY_HEIGHT = 1.38;
const BODY_DEPTH = 0.06;
const CORNER_RADIUS = 0.08;

function roundedRectShape(w: number, h: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + radius, -hh);
  s.lineTo(hw - radius, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + radius);
  s.lineTo(hw, hh - radius);
  s.quadraticCurveTo(hw, hh, hw - radius, hh);
  s.lineTo(-hw + radius, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - radius);
  s.lineTo(-hw, -hh + radius);
  s.quadraticCurveTo(-hw, -hh, -hw + radius, -hh);
  return s;
}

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
  private sealLogoMat: THREE.MeshStandardMaterial | null = null;
  private sealLogoTexture: THREE.Texture | null = null;
  private openListeners: Set<OpenListener> = new Set();
  private opening = false;
  private opened = false;
  private wobbleT = 0;
  private disposed = false;
  private faded = false;

  constructor(scene: THREE.Scene, options: EnvelopeOptions = {}) {
    this.object = new THREE.Group();

    const emeraldDark = this.makeMat('#043729', 0.6, 0.1);
    const emeraldBase = this.makeMat(PALETTE.emerald, 0.55, 0.14);
    const emeraldBright = this.makeMat('#0a6648', 0.5, 0.18);
    const ivoryMat = this.makeMat(PALETTE.ivory, 0.5, 0.05);
    const goldMat = this.makeMat(PALETTE.gold, 0.2, 0.9);

    const bodyShape = roundedRectShape(BODY_WIDTH, BODY_HEIGHT, CORNER_RADIUS);
    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: BODY_DEPTH,
      bevelEnabled: true,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      bevelSegments: 2,
      curveSegments: 12,
    });
    this.body = new THREE.Mesh(bodyGeo, emeraldDark);
    this.object.add(this.body);

    const hw = BODY_WIDTH / 2;
    const hh = BODY_HEIGHT / 2;
    const foldZ = BODY_DEPTH + 0.004;
    const foldZ2 = BODY_DEPTH + 0.0025;

    const bottomTri = new THREE.Shape();
    bottomTri.moveTo(-hw + CORNER_RADIUS, -hh);
    bottomTri.lineTo(hw - CORNER_RADIUS, -hh);
    bottomTri.lineTo(0, 0);
    bottomTri.closePath();
    const bottomMesh = new THREE.Mesh(new THREE.ShapeGeometry(bottomTri), emeraldBright);
    bottomMesh.position.z = foldZ;
    this.object.add(bottomMesh);

    const leftTri = new THREE.Shape();
    leftTri.moveTo(-hw, -hh + CORNER_RADIUS);
    leftTri.lineTo(-hw, hh - CORNER_RADIUS);
    leftTri.lineTo(0, 0);
    leftTri.closePath();
    const leftMesh = new THREE.Mesh(new THREE.ShapeGeometry(leftTri), emeraldBase);
    leftMesh.position.z = foldZ2;
    this.object.add(leftMesh);

    const rightTri = new THREE.Shape();
    rightTri.moveTo(hw, -hh + CORNER_RADIUS);
    rightTri.lineTo(hw, hh - CORNER_RADIUS);
    rightTri.lineTo(0, 0);
    rightTri.closePath();
    const rightMesh = new THREE.Mesh(new THREE.ShapeGeometry(rightTri), emeraldBase);
    rightMesh.position.z = foldZ2;
    this.object.add(rightMesh);

    const foldLen = Math.hypot(hw - CORNER_RADIUS, hh - CORNER_RADIUS) + 0.02;
    const foldGeo = new THREE.BoxGeometry(foldLen, 0.012, 0.01);
    const foldAngle = Math.atan2(hh - CORNER_RADIUS, hw - CORNER_RADIUS);
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const fold = new THREE.Mesh(foldGeo.clone(), goldMat);
      fold.position.set((sx * (hw - CORNER_RADIUS)) / 2, (sy * (hh - CORNER_RADIUS)) / 2, foldZ + 0.004);
      fold.rotation.z = sx * sy > 0 ? foldAngle : -foldAngle;
      this.object.add(fold);
    }

    const flapShape = new THREE.Shape();
    flapShape.moveTo(-hw + CORNER_RADIUS, 0);
    flapShape.lineTo(hw - CORNER_RADIUS, 0);
    flapShape.lineTo(0, -hh);
    flapShape.closePath();
    const flapGeo = new THREE.ShapeGeometry(flapShape, 12);
    this.flapPlane = new THREE.Mesh(flapGeo, emeraldBase);
    const flapInner = new THREE.Mesh(flapGeo.clone(), ivoryMat);
    flapInner.position.z = -0.002;
    flapInner.rotation.y = Math.PI;
    this.flap = new THREE.Group();
    this.flap.position.set(0, hh, BODY_DEPTH + 0.008);
    this.flap.add(this.flapPlane, flapInner);
    this.object.add(this.flap);

    this.seal = new THREE.Group();
    const discGeo = new THREE.CylinderGeometry(0.22, 0.24, 0.05, 48);
    this.sealDisc = new THREE.Mesh(discGeo, goldMat);
    this.sealDisc.rotation.x = Math.PI / 2;

    const starShape = makeStarShape(0.14, 0.058, 5);
    const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.035, bevelEnabled: false });
    this.sealStar = new THREE.Mesh(starGeo, goldMat);
    this.sealStar.position.z = 0.03;
    this.seal.add(this.sealDisc, this.sealStar);
    this.seal.position.set(0, -0.02, BODY_DEPTH + 0.05);
    this.object.add(this.seal);
    if (options.sealLogo) this.applySealLogo(options.sealLogo);

    this.object.position.set(0, 0, -12);
    this.object.scale.setScalar(0.7);
    scene.add(this.object);
  }

  /** Swaps the star for the customer's logo once it loads; keeps the star on failure. */
  private applySealLogo(source: string): void {
    loadSealLogoTexture(source)
      .then((texture) => {
        if (this.disposed) {
          texture.dispose();
          return;
        }
        const mat = this.makeMat('#ffffff', 0.55, 0);
        mat.map = texture;
        mat.alphaTest = 0.02;
        mat.opacity = (this.sealDisc.material as THREE.MeshStandardMaterial).opacity;
        const face = new THREE.Mesh(new THREE.CircleGeometry(SEAL_FACE_RADIUS, 48), mat);
        face.position.z = 0.027;
        this.seal.add(face);
        this.sealStar.visible = false;
        this.sealLogoMat = mat;
        this.sealLogoTexture = texture;
      })
      .catch((err) => {
        console.warn('[christmas-tree]', err instanceof Error ? err.message : err);
      });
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
      const sealOp = Math.max(0, 1 - e * 1.6);
      for (const m of sealMats) m.opacity = sealOp;
      if (this.sealLogoMat) this.sealLogoMat.opacity = sealOp;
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

  public getCenter(out: THREE.Vector3 = new THREE.Vector3()): THREE.Vector3 {
    return out.copy(this.object.position);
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
    this.sealLogoTexture?.dispose();
    this.openListeners.clear();
  }
}
