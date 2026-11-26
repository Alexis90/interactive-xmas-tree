import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as THREE from 'three';
import { Polaroids } from './polaroids';
import { generateBranchAnchors } from './tree-formation';

let OriginalImage: typeof Image;

function installImageStub(): void {
  OriginalImage = globalThis.Image;
  class StubImage {
    crossOrigin = '';
    width = 600;
    height = 750;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    private _src = '';
    set src(url: string) {
      this._src = url;
      queueMicrotask(() => {
        if (url.startsWith('bad://')) this.onerror?.();
        else this.onload?.();
      });
    }
    get src(): string {
      return this._src;
    }
  }
  // @ts-expect-error — test stub
  globalThis.Image = StubImage;
}

describe('Polaroids', () => {
  beforeEach(installImageStub);
  afterEach(() => {
    globalThis.Image = OriginalImage;
  });

  it('handles empty photos array without throwing (Review Focus #1)', async () => {
    const scene = new THREE.Scene();
    const p = new Polaroids(scene, [], generateBranchAnchors(40));
    await p.load();
    expect(p.object.children.length).toBe(0);
    p.dispose();
  });

  it('handles a single photo (Review Focus #1)', async () => {
    const scene = new THREE.Scene();
    const p = new Polaroids(scene, ['ok://a'], generateBranchAnchors(40));
    await p.load();
    expect(p.object.children.length).toBe(1);
    p.dispose();
  });

  it('discards extra photos beyond anchor count', async () => {
    const scene = new THREE.Scene();
    const urls = Array(50)
      .fill(0)
      .map((_, i) => `ok://p${i}`);
    const p = new Polaroids(scene, urls, generateBranchAnchors(40));
    await p.load();
    expect(p.object.children.length).toBe(40);
    p.dispose();
  });

  it('separates preload from attach so photos can preload at mount (I3)', async () => {
    const scene = new THREE.Scene();
    const p = new Polaroids(scene, ['ok://a', 'ok://b'], generateBranchAnchors(40));
    await p.preload();
    expect(p.object.children.length).toBe(0);
    p.attach();
    expect(p.object.children.length).toBe(2);
    p.dispose();
  });
});
