import * as THREE from 'three';
import { PALETTE } from '../config';
import { loadImages, preparePhotoSource, type PreparedPhoto } from '../utils/image-loader';

const POLAROID_WIDTH = 0.42;
const POLAROID_HEIGHT = 0.52;
const PHOTO_INSET = 0.028;
const PHOTO_BOTTOM_STRIP = 0.08;
const PHOTO_ASPECT =
  (POLAROID_WIDTH - PHOTO_INSET * 2) / (POLAROID_HEIGHT - PHOTO_INSET * 2 - PHOTO_BOTTOM_STRIP);

const UPLOAD_BUDGET_MS = 4;
const PREPARE_CONCURRENCY = 2;
const FADE_PER_ITEM_MS = 700;
const FADE_TOTAL_MS = 2800;

function preparedToTexture(prepared: PreparedPhoto): THREE.Texture {
  let tex: THREE.Texture;
  if (prepared.kind === 'canvas') {
    tex = new THREE.CanvasTexture(prepared.source);
  } else {
    tex = new THREE.Texture(prepared.source);
    // ImageBitmaps are pre-flipped by createImageBitmap(imageOrientation: 'flipY').
    if (prepared.kind === 'bitmap') tex.flipY = false;
  }
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface PhotoSlot {
  /** pending → (ready → uploaded) | failed */
  state: 'pending' | 'ready' | 'uploaded' | 'failed';
  texture: THREE.Texture | null;
  /** Frees the bitmap/canvas backing `texture`; null once freed. */
  release: (() => void) | null;
  /** Polaroid mesh, built off-scene as soon as the photo is prepared (invisible: opacity 0). */
  group: THREE.Group | null;
  materials: THREE.MeshBasicMaterial[];
}

interface FadeItem {
  group: THREE.Group;
  materials: THREE.MeshBasicMaterial[];
  anchorY: number;
  addedAt: number;
}

export interface PolaroidsOptions {
  /**
   * When given, textures are uploaded and the Polaroid shaders compiled ahead of
   * time (`initTexture` / `compileAsync`), spread over frames by `update()`.
   */
  renderer?: THREE.WebGLRenderer | null;
  /** Camera used for shader pre-compilation (only its layers matter). */
  camera?: THREE.Camera | null;
}

/** Mesh + fade-ready (transparent, opacity 0) materials, exactly as rendered on the tree. */
function buildHiddenPolaroid(texture: THREE.Texture): {
  group: THREE.Group;
  materials: THREE.MeshBasicMaterial[];
} {
  const group = buildPolaroidMesh(texture, -1);
  group.scale.setScalar(0.001);
  const materials: THREE.MeshBasicMaterial[] = [];
  group.traverse((obj) => {
    const m = (obj as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
    if (m && m.transparent !== undefined) {
      m.transparent = true;
      m.opacity = 0;
      materials.push(m);
    }
  });
  return { group, materials };
}

function disposeGroup(group: THREE.Group): void {
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
    else if (mesh.material) (mesh.material as THREE.Material).dispose();
  });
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
  private scene: THREE.Scene;
  private renderer: THREE.WebGLRenderer | null;
  private camera: THREE.Camera;
  /** Shared Polaroid shader programs: compiled ahead of time so the first tree frame doesn't block on a link. */
  private programs: 'cold' | 'compiling' | 'ready' = 'cold';
  private warmGroup: THREE.Group | null = null;
  private groups: THREE.Group[] = [];
  private raycaster = new THREE.Raycaster();
  private selection: SelectionState | null = null;
  private dimmableMaterials: THREE.Material[] = [];
  /** One slot per successfully loaded image, in order; null until the images have loaded. */
  private slots: PhotoSlot[] | null = null;
  private preloadPromise: Promise<void> | null = null;
  /** Next slot to turn into a mesh once attached (meshes are added strictly in slot order). */
  private nextSlotToAttach = 0;
  private fadeItems: FadeItem[] = [];
  private fadeStartedAt = 0;
  private fadeRunning = false;
  private attached = false;
  private disposed = false;

  constructor(
    scene: THREE.Scene,
    urls: string[],
    anchors: THREE.Vector3[],
    options: PolaroidsOptions = {},
  ) {
    this.urls = urls.slice(0, anchors.length);
    this.anchors = anchors;
    this.scene = scene;
    this.renderer = options.renderer ?? null;
    this.camera = options.camera ?? new THREE.Camera();
    if (!this.renderer) this.programs = 'ready';
    scene.add(this.object);
  }

  /**
   * Fetch, decode, crop and downscale every photo (off the main thread where
   * supported). Call early, while the envelope shows, so that `attach()` only
   * has to build meshes. Idempotent.
   */
  public preload(): Promise<void> {
    if (!this.preloadPromise) this.preloadPromise = this.prepareAll();
    return this.preloadPromise;
  }

  private async prepareAll(): Promise<void> {
    if (this.urls.length === 0) {
      this.slots = [];
      return;
    }
    const images: (HTMLImageElement | null)[] = await loadImages(this.urls);
    if (this.disposed) return;
    const slots: PhotoSlot[] = images.map(() => ({
      state: 'pending',
      texture: null,
      release: null,
      group: null,
      materials: [],
    }));
    this.slots = slots;
    let next = 0;
    const isCancelled = (): boolean => this.disposed;
    const worker = async (): Promise<void> => {
      while (!this.disposed && next < images.length) {
        const i = next++;
        const img = images[i];
        images[i] = null; // let the full-size image be collected once prepared
        let prepared: PreparedPhoto | null = null;
        try {
          if (img) prepared = await preparePhotoSource(img, PHOTO_ASPECT, { isCancelled });
        } catch {
          prepared = null;
        }
        if (this.disposed) {
          prepared?.release();
          return;
        }
        this.fillSlot(slots[i], prepared);
        this.flush();
      }
    };
    const workers: Promise<void>[] = [];
    for (let w = 0; w < Math.min(PREPARE_CONCURRENCY, images.length); w++) workers.push(worker());
    await Promise.all(workers);
  }

  private fillSlot(slot: PhotoSlot, prepared: PreparedPhoto | null): void {
    if (!prepared) {
      slot.state = 'failed';
      return;
    }
    const tex = preparedToTexture(prepared);
    slot.texture = tex;
    slot.release = prepared.release;
    // Once the pixels are on the GPU, the CPU copy (bitmap/canvas) is dead weight.
    tex.onUpdate = (): void => {
      slot.release?.();
      slot.release = null;
    };
    const { group, materials } = buildHiddenPolaroid(tex);
    slot.group = group;
    slot.materials = materials;
    slot.state = 'ready';
  }

  /**
   * Compile the Polaroid frame/photo programs off the critical path. Three's
   * `compileAsync` polls KHR_parallel_shader_compile instead of blocking on the
   * link status, which is what otherwise stalls the first frame of the tree.
   */
  private warmPrograms(renderer: THREE.WebGLRenderer, group: THREE.Group): void {
    this.programs = 'compiling';
    this.warmGroup = group;
    const done = (): void => {
      if (this.disposed) {
        // dispose() left this group alive so compileAsync's polling never saw a disposed material.
        disposeGroup(group);
        return;
      }
      this.programs = 'ready';
      if (this.attached) this.attachReady();
    };
    try {
      if (typeof renderer.compileAsync === 'function') {
        renderer.compileAsync(group, this.camera, this.scene).then(done, done);
        return;
      }
      renderer.compile(group, this.camera, this.scene);
    } catch {
      // fall back to compiling on first render
    }
    done();
  }

  /** Without a renderer there is nothing to pre-upload: ready slots count as uploaded. */
  private flush(): void {
    if (!this.slots || this.disposed) return;
    if (!this.renderer) {
      for (const s of this.slots) if (s.state === 'ready') s.state = 'uploaded';
    }
    if (this.attached) this.attachReady();
  }

  /**
   * Per-frame hook: kick off shader pre-compilation (in a frame of its own),
   * upload prepared textures to the GPU (at least one per call, then more while
   * under `budgetMs`), and, once attached, add newly ready photos to the tree.
   */
  public update(budgetMs: number = UPLOAD_BUDGET_MS): void {
    if (this.disposed || !this.slots) return;
    const renderer = this.renderer;
    if (renderer && this.programs === 'cold') {
      const first = this.slots.find((s) => s.group);
      if (first?.group) {
        this.warmPrograms(renderer, first.group);
        return;
      }
    }
    if (renderer) {
      const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());
      const t0 = now();
      for (const s of this.slots) {
        if (s.state !== 'ready' || !s.texture) continue;
        try {
          renderer.initTexture(s.texture);
        } catch {
          // fall back to upload on first render
        }
        s.state = 'uploaded';
        if (now() - t0 >= budgetMs) break;
      }
    }
    if (this.attached) this.attachReady();
  }

  /** Builds meshes only; all pixel work happens in `preload()` / `update()`. */
  public attach(): void {
    if (this.attached || this.disposed) return;
    this.attached = true;
    this.fadeStartedAt = Date.now();
    this.attachReady();
  }

  private attachReady(): void {
    const slots = this.slots;
    if (!slots || this.disposed || this.programs !== 'ready') return;
    let added = false;
    while (this.nextSlotToAttach < slots.length) {
      const slot = slots[this.nextSlotToAttach];
      if (slot.state === 'failed') {
        this.nextSlotToAttach++;
        continue;
      }
      if (slot.state !== 'uploaded' || !slot.group) break;
      this.addPolaroid(slot.group, slot.materials);
      this.nextSlotToAttach++;
      added = true;
    }
    if (added) this.runFade();
  }

  /** Places a pre-built (hidden) Polaroid on its branch anchor and queues its fade-in. */
  private addPolaroid(group: THREE.Group, materials: THREE.MeshBasicMaterial[]): void {
    const index = this.groups.length;
    group.traverse((obj) => {
      obj.userData.index = index;
    });
    group.position.copy(this.anchors[index]);
    this.object.add(group);
    this.groups.push(group);
    this.dimmableMaterials.push(...materials);
    this.fadeItems.push({ group, materials, anchorY: this.anchors[index].y, addedAt: Date.now() });
  }

  public async load(): Promise<void> {
    await this.preload();
    this.attach();
  }

  /** Number of photos expected on the tree (drives the bottom-to-top stagger span). */
  private expectedCount(): number {
    if (!this.slots) return this.urls.length;
    let n = 0;
    for (const s of this.slots) if (s.state !== 'failed') n++;
    return n;
  }

  /**
   * Staggered bottom-to-top fade/scale-in, timed from `attach()`. A photo that
   * arrives after its slot in the stagger has passed starts its own fade when
   * added, rather than popping in.
   */
  private runFade(): void {
    if (this.fadeRunning) return;
    this.fadeRunning = true;
    const shrunk = new THREE.Vector3(0.001, 0.001, 0.001);
    const full = new THREE.Vector3(1, 1, 1);
    const easeOut = (t: number): number => 1 - Math.pow(1 - t, 3);
    const tick = (): void => {
      if (this.disposed) {
        this.fadeRunning = false;
        return;
      }
      const count = Math.max(1, Math.min(this.expectedCount(), this.anchors.length));
      let minY = Infinity;
      let maxY = -Infinity;
      for (let i = 0; i < count; i++) {
        const y = this.anchors[i].y;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      const span = Math.max(0.001, maxY - minY);
      const elapsed = Date.now() - this.fadeStartedAt;
      this.fadeItems = this.fadeItems.filter((item) => {
        const yNorm = Math.min(1, Math.max(0, (item.anchorY - minY) / span));
        const delay = Math.max(
          yNorm * (FADE_TOTAL_MS - FADE_PER_ITEM_MS),
          item.addedAt - this.fadeStartedAt,
        );
        const local = Math.min(1, Math.max(0, (elapsed - delay) / FADE_PER_ITEM_MS));
        const e = easeOut(local);
        for (const m of item.materials) m.opacity = e;
        item.group.scale.lerpVectors(shrunk, full, e);
        return local < 1;
      });
      if (this.fadeItems.length > 0) setTimeout(tick, 16);
      else this.fadeRunning = false;
    };
    tick();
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
    // Fit both ways so the photo isn't cropped on portrait (phone) screens.
    const viewWidth = viewHeight * (persp.aspect || 1);
    const scaleFactor = Math.min((viewHeight * 0.85) / POLAROID_HEIGHT, (viewWidth * 0.9) / POLAROID_WIDTH);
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
    if (this.disposed) return;
    this.disposed = true;
    // Every Polaroid group (attached or not) belongs to a slot.
    for (const slot of this.slots ?? []) {
      if (slot.group) {
        // While compileAsync is still polling, its materials must stay alive; warmPrograms() frees them.
        const compiling = slot.group === this.warmGroup && this.programs === 'compiling';
        if (!compiling) disposeGroup(slot.group);
        slot.group.removeFromParent();
        slot.group = null;
        slot.materials = [];
      }
      slot.release?.();
      slot.release = null;
      slot.texture?.dispose();
      slot.texture = null;
    }
    this.object.removeFromParent();
    this.groups = [];
    this.slots = null;
    this.fadeItems = [];
    this.dimmableMaterials = [];
  }
}
