import * as THREE from 'three';
import { PALETTE } from '../config';
import { loadImages, centerCropRect } from '../utils/image-loader';

const POLAROID_WIDTH = 0.42;
const POLAROID_HEIGHT = 0.52;
const PHOTO_INSET = 0.028;
const PHOTO_BOTTOM_STRIP = 0.08;
const PHOTO_ASPECT =
  (POLAROID_WIDTH - PHOTO_INSET * 2) / (POLAROID_HEIGHT - PHOTO_INSET * 2 - PHOTO_BOTTOM_STRIP);

function imageToTexture(img: HTMLImageElement): THREE.Texture {
  const srcW = img.width || 1;
  const srcH = img.height || 1;
  const crop = centerCropRect({ width: srcW, height: srcH }, PHOTO_ASPECT);
  if (typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(crop.sw));
      canvas.height = Math.max(1, Math.round(crop.sh));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        try {
          ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, canvas.width, canvas.height);
        } catch {
          // drawImage may fail in environments without real rendering
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
      }
    } catch {
      // getContext may throw in environments without canvas support
    }
  }
  const tex = new THREE.Texture(img);
  tex.needsUpdate = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildPolaroidMesh(texture: THREE.Texture, index: number): THREE.Group {
  const group = new THREE.Group();
  group.userData.index = index;

  const frameGeo = new THREE.PlaneGeometry(POLAROID_WIDTH, POLAROID_HEIGHT);
  const frameMat = new THREE.MeshBasicMaterial({ color: PALETTE.ivory });
  const frame = new THREE.Mesh(frameGeo, frameMat);
  frame.userData.index = index;
  group.add(frame);

  const photoW = POLAROID_WIDTH - PHOTO_INSET * 2;
  const photoH = POLAROID_HEIGHT - PHOTO_INSET * 2 - PHOTO_BOTTOM_STRIP;
  const photoGeo = new THREE.PlaneGeometry(photoW, photoH);
  const photoMat = new THREE.MeshBasicMaterial({ map: texture });
  const photo = new THREE.Mesh(photoGeo, photoMat);
  photo.position.set(0, (POLAROID_HEIGHT / 2 - PHOTO_INSET - photoH / 2), 0.001);
  photo.userData.index = index;
  group.add(photo);

  return group;
}

const SELECT_TWEEN_MS = 600;

type Tween = (t: number) => number;
const easeInOutCubic: Tween = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function tweenValue(durationMs: number, step: (t: number) => void): Promise<void> {
  return new Promise((resolve) => {
    const started = Date.now();
    const tick = (): void => {
      const elapsed = Date.now() - started;
      const t = Math.min(1, elapsed / durationMs);
      step(easeInOutCubic(t));
      if (t >= 1) resolve();
      else setTimeout(tick, 16);
    };
    tick();
  });
}

interface SelectionState {
  index: number;
  startPos: THREE.Vector3;
  startScale: THREE.Vector3;
}

export class Polaroids {
  public readonly object: THREE.Group = new THREE.Group();
  private urls: string[];
  private anchors: THREE.Vector3[];
  private groups: THREE.Group[] = [];
  private textures: THREE.Texture[] = [];
  private raycaster = new THREE.Raycaster();
  private selection: SelectionState | null = null;
  private dimmableMaterials: THREE.Material[] = [];
  private preloadedImages: HTMLImageElement[] | null = null;
  private attached = false;
  private disposed = false;

  constructor(scene: THREE.Scene, urls: string[], anchors: THREE.Vector3[]) {
    this.urls = urls.slice(0, anchors.length);
    this.anchors = anchors;
    scene.add(this.object);
  }

  public async preload(): Promise<void> {
    if (this.preloadedImages || this.urls.length === 0) {
      this.preloadedImages = this.preloadedImages ?? [];
      return;
    }
    this.preloadedImages = await loadImages(this.urls);
  }

  public attach(): void {
    if (this.attached || this.disposed) return;
    this.attached = true;
    const images = this.preloadedImages ?? [];
    const perGroupMaterials: THREE.MeshBasicMaterial[][] = [];
    const startScales: THREE.Vector3[] = [];
    for (let i = 0; i < images.length; i++) {
      const tex = imageToTexture(images[i]);
      this.textures.push(tex);
      const mesh = buildPolaroidMesh(tex, i);
      mesh.position.copy(this.anchors[i]);
      mesh.scale.setScalar(0.001);
      this.object.add(mesh);
      this.groups.push(mesh);
      startScales.push(new THREE.Vector3(1, 1, 1));
      const groupMats: THREE.MeshBasicMaterial[] = [];
      mesh.traverse((obj) => {
        const m = (obj as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
        if (m && m.transparent !== undefined) {
          m.transparent = true;
          m.opacity = 0;
          this.dimmableMaterials.push(m);
          groupMats.push(m);
        }
      });
      perGroupMaterials.push(groupMats);
    }
    void this.fadeInStaggered(perGroupMaterials, startScales);
  }

  public async load(): Promise<void> {
    await this.preload();
    this.attach();
  }

  private fadeInStaggered(
    perGroup: THREE.MeshBasicMaterial[][],
    startScales: THREE.Vector3[],
  ): Promise<void> {
    const count = this.groups.length;
    if (count === 0) return Promise.resolve();
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < count; i++) {
      const y = this.anchors[i].y;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const span = Math.max(0.001, maxY - minY);
    const perItemMs = 700;
    const totalMs = 2800;
    const startedAt = Date.now();
    const easeOut = (t: number): number => 1 - Math.pow(1 - t, 3);
    return new Promise((resolve) => {
      const tick = (): void => {
        if (this.disposed) {
          resolve();
          return;
        }
        const elapsed = Date.now() - startedAt;
        let done = true;
        for (let i = 0; i < count; i++) {
          const yNorm = (this.anchors[i].y - minY) / span;
          const delay = yNorm * (totalMs - perItemMs);
          const local = Math.min(1, Math.max(0, (elapsed - delay) / perItemMs));
          const e = easeOut(local);
          for (const m of perGroup[i]) m.opacity = e;
          this.groups[i].scale.lerpVectors(
            new THREE.Vector3(0.001, 0.001, 0.001),
            startScales[i],
            e,
          );
          if (local < 1) done = false;
        }
        if (done || elapsed >= totalMs) resolve();
        else setTimeout(tick, 16);
      };
      tick();
    });
  }

  public hasSelection(): boolean {
    return this.selection !== null;
  }

  public async select(index: number, camera: THREE.Camera): Promise<void> {
    if (this.selection) return;
    const group = this.groups[index];
    if (!group) return;

    const startPos = group.position.clone();
    const startScale = group.scale.clone();
    this.selection = { index, startPos, startScale };

    const persp = camera as THREE.PerspectiveCamera;
    const near = persp.near ?? 0.1;
    const distance = Math.max(near * 2, 1.2);
    const camWorldPos = new THREE.Vector3();
    camera.getWorldPosition(camWorldPos);
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    const targetPos = camWorldPos.clone().add(camDir.multiplyScalar(distance));

    const fov = (persp.fov ?? 60) * (Math.PI / 180);
    const viewHeight = 2 * Math.tan(fov / 2) * distance;
    const scaleFactor = (viewHeight * 0.85) / POLAROID_HEIGHT;
    const targetScale = new THREE.Vector3(scaleFactor, scaleFactor, scaleFactor);

    this.dimOthers(index, 0.3);

    await tweenValue(SELECT_TWEEN_MS, (e) => {
      if (this.disposed) return;
      group.position.lerpVectors(startPos, targetPos, e);
      group.scale.lerpVectors(startScale, targetScale, e);
    });
  }

  public async deselect(): Promise<void> {
    const sel = this.selection;
    if (!sel) return;
    const group = this.groups[sel.index];
    if (!group) {
      this.selection = null;
      return;
    }
    const fromPos = group.position.clone();
    const fromScale = group.scale.clone();
    await tweenValue(SELECT_TWEEN_MS, (e) => {
      if (this.disposed) return;
      group.position.lerpVectors(fromPos, sel.startPos, e);
      group.scale.lerpVectors(fromScale, sel.startScale, e);
    });
    if (this.disposed) return;
    this.restoreOthers();
    this.selection = null;
  }

  private dimOthers(exceptIndex: number, opacity: number): void {
    for (let i = 0; i < this.groups.length; i++) {
      if (i === exceptIndex) continue;
      this.groups[i].traverse((obj) => {
        const m = (obj as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
        if (m) m.opacity = opacity;
      });
    }
  }

  private restoreOthers(): void {
    for (const mat of this.dimmableMaterials) {
      (mat as THREE.MeshBasicMaterial).opacity = 1;
    }
  }

  public updateBillboard(camera: THREE.Camera): void {
    for (const g of this.groups) g.quaternion.copy(camera.quaternion);
  }

  public raycast(normalizedPointer: THREE.Vector2, camera: THREE.Camera): number | null {
    if (this.groups.length === 0) return null;
    this.raycaster.setFromCamera(normalizedPointer, camera);
    const hits = this.raycaster.intersectObjects(this.groups, true);
    if (hits.length === 0) return null;
    const first = hits[0].object;
    const idx = first.userData.index;
    return typeof idx === 'number' ? idx : null;
  }

  public getAnchor(index: number): THREE.Vector3 | null {
    return this.anchors[index] ?? null;
  }

  public getGroup(index: number): THREE.Group | null {
    return this.groups[index] ?? null;
  }

  public count(): number {
    return this.groups.length;
  }

  public dispose(): void {
    this.disposed = true;
    for (const g of this.groups) {
      g.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
        else if (mesh.material) (mesh.material as THREE.Material).dispose();
      });
    }
    for (const tex of this.textures) tex.dispose();
    this.object.removeFromParent();
    this.groups = [];
    this.textures = [];
  }
}
