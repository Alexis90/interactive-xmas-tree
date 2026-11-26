import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { ParticleField } from './particles';

describe('ParticleField', () => {
  it('allocates N particles with xyz + rgb attributes', () => {
    const scene = new THREE.Scene();
    const f = new ParticleField(scene, 1000);
    const geo = (f.object as THREE.Points).geometry as THREE.BufferGeometry;
    expect(geo.getAttribute('position').count).toBe(1000);
    expect(geo.getAttribute('color').count).toBe(1000);
    f.dispose();
  });

  it('setTargets then update moves particles toward targets', () => {
    const scene = new THREE.Scene();
    const f = new ParticleField(scene, 2);
    const targets = new Float32Array([5, 5, 5, -5, -5, -5]);
    f.setTargets(targets);
    const posAttr = (f.object as THREE.Points).geometry.getAttribute('position');
    const startX = posAttr.getX(0);
    for (let i = 0; i < 60; i++) f.update(1 / 60);
    const endX = posAttr.getX(0);
    expect(Math.abs(endX - 5)).toBeLessThan(Math.abs(startX - 5));
    f.dispose();
  });
});
