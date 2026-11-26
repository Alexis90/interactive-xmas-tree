import * as THREE from 'three';
import { PALETTE } from '../config';
import vertexShader from '../shaders/particle.vert.glsl?raw';
import fragmentShader from '../shaders/particle.frag.glsl?raw';

const PARTICLE_COLORS = [
  { color: PALETTE.champagne, weight: 0.5 },
  { color: PALETTE.ivory, weight: 0.3 },
  { color: PALETTE.gold, weight: 0.2 },
];

function pickColor(rand: number): THREE.Color {
  let acc = 0;
  for (const pc of PARTICLE_COLORS) {
    acc += pc.weight;
    if (rand <= acc) return new THREE.Color(pc.color);
  }
  return new THREE.Color(PARTICLE_COLORS[0].color);
}

const DEFAULT_K = 1.1;

export class ParticleField {
  public readonly count: number;
  public readonly object: THREE.Points;
  private geometry: THREE.BufferGeometry;
  private material: THREE.ShaderMaterial;
  private positions: Float32Array;
  private targets: Float32Array;
  private positionAttr: THREE.BufferAttribute;

  constructor(scene: THREE.Scene, count: number) {
    this.count = count;
    this.positions = new Float32Array(count * 3);
    this.targets = new Float32Array(count * 3);

    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const c = pickColor(Math.random());
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    this.geometry = new THREE.BufferGeometry();
    this.positionAttr = new THREE.BufferAttribute(this.positions, 3);
    this.positionAttr.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', this.positionAttr);
    this.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio, 2) : 1 },
        uSize: { value: 0.12 },
        uIntensity: { value: 1.0 },
      },
    });

    this.object = new THREE.Points(this.geometry, this.material);
    this.object.visible = false;
    scene.add(this.object);
  }

  public show(): void {
    this.object.visible = true;
  }

  public hide(): void {
    this.object.visible = false;
  }

  public setTargets(positions: Float32Array): void {
    if (positions.length !== this.targets.length) {
      throw new Error(`setTargets expected ${this.targets.length} floats, got ${positions.length}`);
    }
    this.targets.set(positions);
  }

  public update(dt: number, easing?: (t: number) => number): void {
    const k = DEFAULT_K;
    const blend = easing ? easing(Math.min(1, dt * k)) : 1 - Math.exp(-k * dt);
    for (let i = 0; i < this.positions.length; i++) {
      this.positions[i] += (this.targets[i] - this.positions[i]) * blend;
    }
    this.positionAttr.needsUpdate = true;
  }

  public dispose(): void {
    this.object.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
