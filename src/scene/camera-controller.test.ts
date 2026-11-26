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
    vi.advanceTimersByTime(3100);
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
      const r = Math.hypot(pts[i], pts[i + 2]);
      expect(pts[i + 1]).toBeGreaterThanOrEqual(0);
      expect(pts[i + 1]).toBeLessThanOrEqual(6);
      expect(r).toBeLessThanOrEqual(3.1);
    }
  });

  it('caps y at the tree height so there is no ceiling-drop into tree phase (I2)', () => {
    const pts = tornadoPoints(2000);
    for (let i = 1; i < pts.length; i += 3) {
      expect(pts[i]).toBeLessThanOrEqual(4.0);
    }
  });
});
