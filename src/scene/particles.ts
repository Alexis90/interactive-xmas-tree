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

const DEFAULT_K = 1.6;
const AMBIENT_RADIUS = 14;
const AMBIENT_DRIFT = 0.08;
const SWIRL_MAX_Y = 7.6;
const BURST_DAMPING = 0.991;

type Mode = 'ambient' | 'burst' | 'target' | 'swirl';

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export class ParticleField {
  public readonly count: number;
  public readonly object: THREE.Points;
  private geometry: THREE.BufferGeometry;
  private material: THREE.ShaderMaterial;
  private positions: Float32Array;
  private targets: Float32Array;
  private kScales: Float32Array;
  private velocities: Float32Array;
  private sparkleAmp: Float32Array;
  private orbitRadius: Float32Array;
  private orbitAngle: Float32Array;
  private orbitSpeed: Float32Array;
  private orbitY: Float32Array;
  private orbitRise: Float32Array;
  private positionAttr: THREE.BufferAttribute;
  private mode: Mode = 'ambient';
  private kOverride: number | null = null;
  private targetElapsed = 0;
  private targetRampMs = 0;
  private targetEased = false;

  constructor(scene: THREE.Scene, count: number) {
    this.count = count;
    this.positions = new Float32Array(count * 3);
    this.targets = new Float32Array(count * 3);
    this.kScales = new Float32Array(count);
    this.velocities = new Float32Array(count * 3);
    this.sparkleAmp = new Float32Array(count);
    this.orbitRadius = new Float32Array(count);
    this.orbitAngle = new Float32Array(count);
    this.orbitSpeed = new Float32Array(count);
    this.orbitY = new Float32Array(count);
    this.orbitRise = new Float32Array(count);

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

      this.kScales[i] = 0.5 + Math.random() * 1.2;
      this.velocities[i * 3] = (Math.random() - 0.5) * AMBIENT_DRIFT;
      this.velocities[i * 3 + 1] = (Math.random() - 0.5) * AMBIENT_DRIFT;
      this.velocities[i * 3 + 2] = (Math.random() - 0.5) * AMBIENT_DRIFT;

      this.sparkleAmp[i] = 0.15 + Math.random() * 0.4;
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
        uSize: { value: 0.2 },
        uIntensity: { value: 0.35 },
      },
    });

    this.object = new THREE.Points(this.geometry, this.material);
    scene.add(this.object);
  }

  public startBurst(origin: THREE.Vector3 = new THREE.Vector3(0, 0, 0)): void {
    this.mode = 'burst';
    this.material.uniforms.uIntensity.value = 1.0;
    for (let i = 0; i < this.count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 2.5 + Math.random() * 5.5;
      this.velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
      this.velocities[i * 3 + 1] = Math.sin(phi) * Math.sin(theta) * speed;
      this.velocities[i * 3 + 2] = Math.cos(phi) * speed;
      this.positions[i * 3] = origin.x + (Math.random() - 0.5) * 0.35;
      this.positions[i * 3 + 1] = origin.y + (Math.random() - 0.5) * 0.35;
      this.positions[i * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.35;
    }
  }

  public startSwirl(): void {
    this.mode = 'swirl';
    this.material.uniforms.uIntensity.value = 1.0;
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      const x = this.positions[i3];
      const z = this.positions[i3 + 2];
      const y = this.positions[i3 + 1];
      const r = Math.hypot(x, z);
      this.orbitRadius[i] = Math.max(0.3, r);
      this.orbitAngle[i] = Math.atan2(z, x);
      this.orbitSpeed[i] = 0.9 + Math.random() * 1.4;
      this.orbitY[i] = y;
      this.orbitRise[i] = 0.55 + Math.random() * 0.6;
    }
  }

  public setTargets(
    positions: Float32Array,
    opts: { kOverride?: number; smoothMorphMs?: number } = {},
  ): void {
    if (positions.length !== this.targets.length) {
      throw new Error(`setTargets expected ${this.targets.length} floats, got ${positions.length}`);
    }
    const wasSwirl = this.mode === 'swirl';
    this.targets.set(positions);
    this.mode = 'target';
    this.material.uniforms.uIntensity.value = 1.0;
    this.kOverride = typeof opts.kOverride === 'number' ? opts.kOverride : null;
    this.targetElapsed = 0;
    this.targetRampMs = opts.smoothMorphMs ?? 0;
    this.targetEased = (opts.smoothMorphMs ?? 0) > 0;
    const preserveSwirl = wasSwirl && this.targetEased;
    for (let i = 0; i < this.count; i++) {
      if (preserveSwirl) {
        // Tangential velocity from swirl + residual rise.
        const angle = this.orbitAngle[i];
        const r = this.orbitRadius[i];
        const w = this.orbitSpeed[i];
        this.velocities[i * 3] = -Math.sin(angle) * r * w;
        this.velocities[i * 3 + 1] = this.orbitRise[i] * 0.5;
        this.velocities[i * 3 + 2] = Math.cos(angle) * r * w;
      } else {
        this.velocities[i * 3] = (Math.random() - 0.5) * 0.4;
        this.velocities[i * 3 + 1] = (Math.random() - 0.5) * 0.4;
        this.velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.4;
      }
    }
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
    const k = this.kOverride ?? DEFAULT_K;
    if (this.mode === 'target' && this.targetEased) {
      this.targetElapsed += dt * 1000;
    }
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      if (this.mode === 'ambient') {
        this.positions[i3] += this.velocities[i3] * dt;
        this.positions[i3 + 1] += this.velocities[i3 + 1] * dt;
        this.positions[i3 + 2] += this.velocities[i3 + 2] * dt;
      } else if (this.mode === 'burst') {
        this.positions[i3] += this.velocities[i3] * dt;
        this.positions[i3 + 1] += this.velocities[i3 + 1] * dt;
        this.positions[i3 + 2] += this.velocities[i3 + 2] * dt;
        this.velocities[i3] *= BURST_DAMPING;
        this.velocities[i3 + 1] *= BURST_DAMPING;
        this.velocities[i3 + 2] *= BURST_DAMPING;
      } else if (this.mode === 'swirl') {
        this.orbitAngle[i] += this.orbitSpeed[i] * dt;
        this.orbitY[i] = Math.min(SWIRL_MAX_Y, this.orbitY[i] + this.orbitRise[i] * dt);
        const yNorm = Math.max(0, this.orbitY[i]) / SWIRL_MAX_Y;
        const r = this.orbitRadius[i] * (1 - yNorm * 0.4) + yNorm * 1.8;
        this.positions[i3] = Math.cos(this.orbitAngle[i]) * r;
        this.positions[i3 + 1] = this.orbitY[i];
        this.positions[i3 + 2] = Math.sin(this.orbitAngle[i]) * r;
      } else {
        const particleK = k * this.kScales[i];
        let ramp = 1;
        if (this.targetEased && this.targetRampMs > 0) {
          const localDelay = this.kScales[i] * 150;
          const tRaw = (this.targetElapsed - localDelay) / this.targetRampMs;
          const t = Math.max(0, Math.min(1, tRaw));
          ramp = easeInOutCubic(t);
        }
        const blend = easing
          ? easing(Math.min(1, dt * particleK)) * ramp
          : (1 - Math.exp(-particleK * dt)) * ramp;
        // While the pull is ramping up, the preserved swirl velocity carries motion
        // (full inertia at ramp=0, fading to ambient sparkle by ramp=1).
        const inertia = this.targetEased ? 1 - ramp : 0;
        const sparkleStrength = this.sparkleAmp[i] * 0.08;
        const velScale = inertia + sparkleStrength;
        this.positions[i3] += this.velocities[i3] * dt * velScale;
        this.positions[i3 + 1] += this.velocities[i3 + 1] * dt * velScale;
        this.positions[i3 + 2] += this.velocities[i3 + 2] * dt * velScale;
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
