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
      queueMicrotask(() => this.onload?.());
    }
    get src(): string {
      return this._src;
    }
  }
  // @ts-expect-error — test stub
  globalThis.Image = StubImage;
}

describe('Polaroid selection', () => {
  beforeEach(installImageStub);
  afterEach(() => {
    globalThis.Image = OriginalImage;
  });

  it('select then deselect restores original position', async () => {
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
    cam.position.set(0, 1, 8);
    const p = new Polaroids(scene, ['ok://a', 'ok://b'], generateBranchAnchors(40));
    await p.load();
    const start = p.object.children[0].position.clone();
    await p.select(0, cam);
    expect(p.object.children[0].position.distanceTo(start)).toBeGreaterThan(1);
    await p.deselect();
    expect(p.object.children[0].position.distanceTo(start)).toBeLessThan(0.01);
    p.dispose();
  });

  it('hasSelection reflects state', async () => {
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
    cam.position.set(0, 1, 8);
    const p = new Polaroids(scene, ['ok://a'], generateBranchAnchors(40));
    await p.load();
    expect(p.hasSelection()).toBe(false);
    await p.select(0, cam);
    expect(p.hasSelection()).toBe(true);
    await p.deselect();
    expect(p.hasSelection()).toBe(false);
    p.dispose();
  });
});
