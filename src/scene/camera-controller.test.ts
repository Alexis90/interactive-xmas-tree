import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { CameraController } from './camera-controller';
import { tornadoPoints } from './tornado';

describe('CameraController', () => {
  it('playIntroPullback changes camera Z over time', async () => {
    vi.useFakeTimers();
    const cam = new THREE.PerspectiveCamera();
    cam.position.set(0, 0, 2);
    const canvas = document.createElement('canvas');
    const c = new CameraController(cam, canvas);
    const p = c.playIntroPullback();
    vi.advanceTimersByTime(5100);
    await p;
    expect(cam.position.z).toBeGreaterThan(5);
    vi.useRealTimers();
    c.dispose();
  });

  it('dispose can be called without orbit enabled', () => {
    const cam = new THREE.PerspectiveCamera();
    const canvas = document.createElement('canvas');
    const c = new CameraController(cam, canvas);
    expect(() => c.dispose()).not.toThrow();
  });
});

describe('tornadoPoints', () => {
  it('generates count*3 floats within the cylinder bounds', () => {
    const pts = tornadoPoints(500);
    expect(pts.length).toBe(1500);
    for (let i = 0; i < pts.length; i += 3) {
      expect(pts[i + 1]).toBeGreaterThanOrEqual(0);
      expect(pts[i + 1]).toBeLessThanOrEqual(8.0);
    }
  });

  it('caps y at the tree height so there is no ceiling-drop into tree phase (I2)', () => {
    const pts = tornadoPoints(2000);
    for (let i = 1; i < pts.length; i += 3) {
      expect(pts[i]).toBeLessThanOrEqual(8.0);
    }
  });
});

describe('fitDistance', () => {
  it('keeps the default distance on a wide screen and backs off on a portrait one', async () => {
    const THREE = await import('three');
    const { fitDistance } = await import('./camera-controller');
    const wide = new THREE.PerspectiveCamera(55, 16 / 9);
    const tall = new THREE.PerspectiveCamera(55, 390 / 844);
    expect(fitDistance(wide, 4, 4.4, 10.5)).toBe(10.5);
    const d = fitDistance(tall, 4, 4.4, 10.5);
    expect(d).toBeGreaterThan(10.5);
    // At that distance the half-width is visible.
    const halfW = d * Math.tan(THREE.MathUtils.degToRad(27.5)) * tall.aspect;
    expect(halfW).toBeGreaterThanOrEqual(4 - 1e-9);
  });
});
