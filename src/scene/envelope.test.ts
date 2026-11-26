import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { Envelope } from './envelope';

describe('Envelope', () => {
  it('builds a group with body + flap + seal children', () => {
    const scene = new THREE.Scene();
    const e = new Envelope(scene);
    expect(e.object.children.length).toBeGreaterThanOrEqual(3);
    e.dispose();
  });

  it('playEntrance resolves (fake timers)', async () => {
    vi.useFakeTimers();
    const scene = new THREE.Scene();
    const e = new Envelope(scene);
    const p = e.playEntrance();
    vi.advanceTimersByTime(2900);
    await expect(p).resolves.toBeUndefined();
    vi.useRealTimers();
    e.dispose();
  });

  it('playOpen resolves and rotates the flap', async () => {
    vi.useFakeTimers();
    const scene = new THREE.Scene();
    const e = new Envelope(scene);
    const before = e.flapRotationX();
    const p = e.playOpen();
    vi.advanceTimersByTime(1500);
    await expect(p).resolves.toBeUndefined();
    const after = e.flapRotationX();
    expect(after).toBeLessThan(before);
    vi.useRealTimers();
    e.dispose();
  });
});
