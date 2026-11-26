import * as THREE from 'three';
import { PALETTE } from '../config';
import { loadImages, centerCropRect } from '../utils/image-loader';

const POLAROID_WIDTH = 1.0;
const POLAROID_HEIGHT = 1.25;
const PHOTO_INSET = 0.06;
const PHOTO_BOTTOM_STRIP = 0.18;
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

export class Polaroids {
  public readonly object: THREE.Group = new THREE.Group();
  private urls: string[];
  private anchors: THREE.Vector3[];
  private scene: THREE.Scene;
  private groups: THREE.Group[] = [];
  private textures: THREE.Texture[] = [];
  private raycaster = new THREE.Raycaster();

  constructor(scene: THREE.Scene, urls: string[], anchors: THREE.Vector3[]) {
    this.scene = scene;
    this.urls = urls.slice(0, anchors.length);
    this.anchors = anchors;
    scene.add(this.object);
  }

  public async load(): Promise<void> {
    if (this.urls.length === 0) return;
    const images = await loadImages(this.urls);
    for (let i = 0; i < images.length; i++) {
      const tex = imageToTexture(images[i]);
      this.textures.push(tex);
      const mesh = buildPolaroidMesh(tex, i);
      mesh.position.copy(this.anchors[i]);
      this.object.add(mesh);
      this.groups.push(mesh);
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
