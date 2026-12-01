import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as THREE from 'three';
import { Polaroids } from './polaroids';
import { generateBranchAnchors } from './tree-formation';

let OriginalImage: typeof Image;

function installImageStub(): void {
  OriginalImage = globalThis.Image;
  class StubImage {
    crossOrigin = '';
    width = 1920;
    height = 2560;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    private _src = '';
    set src(url: string) {
      this._src = url;
      queueMicrotask(() => this.onload?.());
    }
    get src(): string {
      return this._src;
    }
  }
  // @ts-expect-error — test stub
  globalThis.Image = StubImage;
}

interface FakeBitmap {
  width: number;
  height: number;
  close: ReturnType<typeof vi.fn>;
}

/** createImageBitmap stub whose results resolve only when the test says so. */
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
function installDeferredBitmaps() {
  const calls: { bitmap: FakeBitmap; resolve: () => void }[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fn = vi.fn<any[], Promise<FakeBitmap>>(
    (_img: unknown, _sx: number, _sy: number, _sw: number, _sh: number, opts: ImageBitmapOptions) =>
      new Promise<FakeBitmap>((res) => {
        const bitmap = { width: opts.resizeWidth!, height: opts.resizeHeight!, close: vi.fn() };
        calls.push({ bitmap, resolve: () => res(bitmap) });
      }),
  );
  vi.stubGlobal('createImageBitmap', fn);
  return { calls, fn };
}

const flushMicrotasks = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
function fakeRenderer() {
  // Mimic three: upload, then fire texture.onUpdate; compileAsync resolves when the test says so.
  let finishCompile: () => void = () => {};
  const compiled = new Promise<void>((res) => (finishCompile = res));
  return {
    initTexture: vi.fn((tex: THREE.Texture) => tex.onUpdate?.()),
    compileAsync: vi.fn((obj: THREE.Object3D) => compiled.then(() => obj)),
    finishCompile: (): void => finishCompile(),
  };
}

describe('Polaroids preparation', () => {
  beforeEach(installImageStub);
  afterEach(() => {
    globalThis.Image = OriginalImage;
    vi.unstubAllGlobals();
  });

  it('crops/downscales in preload, not attach, and caps textures at 768 px', async () => {
    const { calls } = installDeferredBitmaps();
    const p = new Polaroids(new THREE.Scene(), ['a', 'b'], generateBranchAnchors(40));
    const done = p.preload();
    await flushMicrotasks();
    calls.forEach((c) => c.resolve());
    await done;
    expect(calls.length).toBe(2);
    expect(Math.max(calls[0].bitmap.width, calls[0].bitmap.height)).toBe(768);
    p.attach();
    expect(p.object.children.length).toBe(2);
    p.dispose();
  });

  it('stops preparing after dispose and frees every bitmap it created', async () => {
    const { calls, fn } = installDeferredBitmaps();
    const p = new Polaroids(
      new THREE.Scene(),
      ['a', 'b', 'c', 'd', 'e'],
      generateBranchAnchors(40),
    );
    const done = p.preload();
    await flushMicrotasks();
    // Two in flight (concurrency 2); finish one, then dispose mid-preparation.
    expect(fn).toHaveBeenCalledTimes(2);
    calls[0].resolve();
    await flushMicrotasks();
    const startedBeforeDispose = fn.mock.calls.length;
    p.dispose();
    calls.forEach((c) => c.resolve());
    await done;
    await flushMicrotasks();
    expect(fn.mock.calls.length).toBe(startedBeforeDispose);
    for (const c of calls) expect(c.bitmap.close).toHaveBeenCalledTimes(1);
    p.attach();
    expect(p.object.children.length).toBe(0);
  });

  it('uploads via renderer.initTexture across frames, then closes each bitmap', async () => {
    const { calls } = installDeferredBitmaps();
    const renderer = fakeRenderer();
    const p = new Polaroids(new THREE.Scene(), ['a', 'b', 'c'], generateBranchAnchors(40), {
      renderer: renderer as unknown as THREE.WebGLRenderer,
    });
    const done = p.preload();
    for (let i = 0; i < 3; i++) {
      await flushMicrotasks();
      calls[i]?.resolve();
    }
    await done;
    // First frame only starts shader pre-compilation.
    p.update(0);
    expect(renderer.compileAsync).toHaveBeenCalledTimes(1);
    expect(renderer.initTexture).not.toHaveBeenCalled();
    renderer.finishCompile();
    await flushMicrotasks();
    // Zero budget → exactly one upload per frame.
    p.update(0);
    expect(renderer.initTexture).toHaveBeenCalledTimes(1);
    expect(calls[0].bitmap.close).toHaveBeenCalledTimes(1);
    expect(calls[1].bitmap.close).not.toHaveBeenCalled();
    p.update(0);
    p.update(0);
    expect(renderer.initTexture).toHaveBeenCalledTimes(3);
    for (const c of calls) expect(c.bitmap.close).toHaveBeenCalledTimes(1);
    p.attach();
    expect(p.object.children.length).toBe(3);
    p.dispose();
  });

  it('attach() before preparation finishes adds photos in order as they become ready', async () => {
    const { calls } = installDeferredBitmaps();
    const renderer = fakeRenderer();
    const p = new Polaroids(new THREE.Scene(), ['a', 'b', 'c'], generateBranchAnchors(40), {
      renderer: renderer as unknown as THREE.WebGLRenderer,
    });
    const done = p.preload();
    p.attach();
    expect(p.object.children.length).toBe(0);
    await flushMicrotasks();
    // The second photo finishes first: it must wait for the first to keep slot order.
    calls[1].resolve();
    await flushMicrotasks();
    p.update(); // starts shader pre-compilation with the first prepared photo
    p.update();
    expect(p.object.children.length).toBe(0);
    calls[0].resolve();
    await flushMicrotasks();
    p.update();
    // Textures uploaded, but shaders not compiled yet: still nothing on the tree.
    expect(p.object.children.length).toBe(0);
    renderer.finishCompile();
    await flushMicrotasks();
    expect(p.object.children.length).toBe(2);
    expect(p.getGroup(0)?.position.equals(generateBranchAnchors(40)[0])).toBe(true);
    calls[2].resolve();
    await done;
    p.update();
    expect(p.object.children.length).toBe(3);
    p.dispose();
  });

  it('disposes textures and canvases for prepared-but-unattached photos', async () => {
    const { calls } = installDeferredBitmaps();
    const renderer = fakeRenderer();
    const p = new Polaroids(new THREE.Scene(), ['a', 'b'], generateBranchAnchors(40), {
      renderer: renderer as unknown as THREE.WebGLRenderer,
    });
    const done = p.preload();
    await flushMicrotasks();
    calls.forEach((c) => c.resolve());
    await done;
    const disposeSpy = vi.spyOn(THREE.Texture.prototype, 'dispose');
    p.dispose();
    expect(disposeSpy).toHaveBeenCalledTimes(2);
    for (const c of calls) expect(c.bitmap.close).toHaveBeenCalledTimes(1);
    disposeSpy.mockRestore();
  });

  it('keeps the warm-up materials alive until compileAsync settles when disposed mid-compile', async () => {
    const { calls } = installDeferredBitmaps();
    const renderer = fakeRenderer();
    const p = new Polaroids(new THREE.Scene(), ['a'], generateBranchAnchors(40), {
      renderer: renderer as unknown as THREE.WebGLRenderer,
    });
    const done = p.preload();
    await flushMicrotasks();
    calls[0].resolve();
    await done;
    p.update(); // compileAsync in flight
    const warm = renderer.compileAsync.mock.calls[0][0] as THREE.Group;
    const mats: THREE.Material[] = [];
    warm.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) mats.push(m);
    });
    const spies = mats.map((m) => vi.spyOn(m, 'dispose'));
    p.dispose();
    expect(calls[0].bitmap.close).toHaveBeenCalledTimes(1);
    for (const s of spies) expect(s).not.toHaveBeenCalled();
    renderer.finishCompile();
    await flushMicrotasks();
    for (const s of spies) expect(s).toHaveBeenCalledTimes(1);
  });
});
