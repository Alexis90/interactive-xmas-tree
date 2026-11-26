import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { Envelope } from './envelope';

describe('Envelope dispose during tween (I5)', () => {
  it('cancels in-flight entrance tween so disposed meshes are not mutated', async () => {
    vi.useFakeTimers();
    const scene = new THREE.Scene();
    const e = new Envelope(scene);
    const p = e.playEntrance();
    vi.advanceTimersByTime(300);
    e.dispose();
    const flapBefore = e.flapRotationX();
    vi.advanceTimersByTime(5000);
    const flapAfter = e.flapRotationX();
    expect(flapAfter).toBe(flapBefore);
    vi.useRealTimers();
    await p.catch(() => {});
  });
});
