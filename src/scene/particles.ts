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
const AMBIENT_RADIUS = 14;
const AMBIENT_DRIFT = 0.08;

export class ParticleField {
  public readonly count: number;
  public readonly object: THREE.Points;
  private geometry: THREE.BufferGeometry;
  private material: THREE.ShaderMaterial;
  private positions: Float32Array;
  private targets: Float32Array;
  private kScales: Float32Array;
  private driftVelocities: Float32Array;
  private positionAttr: THREE.BufferAttribute;
  private ambientMode = true;

  constructor(scene: THREE.Scene, count: number) {
    this.count = count;
    this.positions = new Float32Array(count * 3);
    this.targets = new Float32Array(count * 3);
    this.kScales = new Float32Array(count);
    this.driftVelocities = new Float32Array(count * 3);

    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const c = pickColor(Math.random());
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = AMBIENT_RADIUS * Math.pow(Math.random(), 0.5);
      this.positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      this.positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      this.positions[i * 3 + 2] = -Math.abs(r * Math.cos(phi)) - 2;
      this.targets[i * 3] = this.positions[i * 3];
      this.targets[i * 3 + 1] = this.positions[i * 3 + 1];
      this.targets[i * 3 + 2] = this.positions[i * 3 + 2];

      this.kScales[i] = 0.5 + Math.random() * 1.2;

      this.driftVelocities[i * 3] = (Math.random() - 0.5) * AMBIENT_DRIFT;
      this.driftVelocities[i * 3 + 1] = (Math.random() - 0.5) * AMBIENT_DRIFT;
      this.driftVelocities[i * 3 + 2] = (Math.random() - 0.5) * AMBIENT_DRIFT;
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
        uSize: { value: 0.18 },
        uIntensity: { value: 0.35 },
      },
    });

    this.object = new THREE.Points(this.geometry, this.material);
    scene.add(this.object);
  }

  public setTargets(positions: Float32Array): void {
    if (positions.length !== this.targets.length) {
      throw new Error(`setTargets expected ${this.targets.length} floats, got ${positions.length}`);
    }
    this.targets.set(positions);
    this.ambientMode = false;
    this.material.uniforms.uIntensity.value = 1.0;
  }

  public show(): void {
    this.object.visible = true;
  }

  public hide(): void {
    this.object.visible = false;
  }

  public setIntensity(value: number): void {
    this.material.uniforms.uIntensity.value = value;
  }

  public update(dt: number, easing?: (t: number) => number): void {
    const k = DEFAULT_K;
    for (let i = 0; i < this.count; i++) {
      const particleK = k * this.kScales[i];
      const blend = easing ? easing(Math.min(1, dt * particleK)) : 1 - Math.exp(-particleK * dt);
      const i3 = i * 3;
      if (this.ambientMode) {
        this.positions[i3] += this.driftVelocities[i3] * dt;
        this.positions[i3 + 1] += this.driftVelocities[i3 + 1] * dt;
        this.positions[i3 + 2] += this.driftVelocities[i3 + 2] * dt;
      } else {
        this.positions[i3] += (this.targets[i3] - this.positions[i3]) * blend;
        this.positions[i3 + 1] += (this.targets[i3 + 1] - this.positions[i3 + 1]) * blend;
        this.positions[i3 + 2] += (this.targets[i3 + 2] - this.positions[i3 + 2]) * blend;
      }
    }
    this.positionAttr.needsUpdate = true;
  }

  public dispose(): void {
    this.object.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
