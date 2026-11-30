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
const BURST_DAMPING = 0.991;

// Scatter ("dissolve into the sky"): particles peel off the sentence gradually,
// drift up and outward, slow down and keep floating (never vanishing) until
// the tree pulls them back together.
const SCATTER_STAGGER_MS = 1600;
const SCATTER_RAMP_MS = 1400;
const SCATTER_SLOWDOWN_S = 2.6;
const SCATTER_CRUISE = 0.3;

type Mode = 'ambient' | 'burst' | 'target' | 'scatter';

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
  private scatterVel: Float32Array;
  private scatterDelay: Float32Array;
  private scatterPhase: Float32Array;
  private scatterElapsed = 0;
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
    this.scatterVel = new Float32Array(count * 3);
    this.scatterDelay = new Float32Array(count);
    this.scatterPhase = new Float32Array(count);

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

  /**
   * Gently dissolve the current shape (the greeting) into the sky. Particles
   * leave gradually (staggered left-to-right with jitter), then drift upward
   * and outward, easing to a slow float so they stay visible for the next gather.
   */
  public startScatter(): void {
    this.mode = 'scatter';
    this.kOverride = null;
    this.scatterElapsed = 0;
    this.material.uniforms.uIntensity.value = 1.0;
    let minX = Infinity;
    let maxX = -Infinity;
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < this.count; i++) {
      const x = this.positions[i * 3];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      cx += x;
      cy += this.positions[i * 3 + 1];
    }
    cx /= this.count;
    cy /= this.count;
    const spanX = Math.max(1e-3, maxX - minX);
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      const dx = this.positions[i3] - cx;
      const dy = this.positions[i3 + 1] - cy;
      // Reading-order stagger plus jitter so the sentence crumbles like drifting snow.
      const xNorm = (this.positions[i3] - minX) / spanX;
      this.scatterDelay[i] = (xNorm * 0.55 + Math.random() * 0.45) * SCATTER_STAGGER_MS;
      const speed = 0.7 + Math.random() * 1.3;
      const vx = dx * 0.18 + (Math.random() - 0.5) * 1.2;
      const vy = 0.9 + Math.random() * 1.1 + dy * 0.2;
      const vz = (Math.random() - 0.5) * 1.6;
      const len = Math.hypot(vx, vy, vz) || 1;
      this.scatterVel[i3] = (vx / len) * speed;
      this.scatterVel[i3 + 1] = (vy / len) * speed;
      this.scatterVel[i3 + 2] = (vz / len) * speed;
      this.scatterPhase[i] = Math.random() * Math.PI * 2;
      this.velocities[i3] = 0;
      this.velocities[i3 + 1] = 0;
      this.velocities[i3 + 2] = 0;
    }
  }

  public setTargets(
    positions: Float32Array,
    opts: { kOverride?: number; smoothMorphMs?: number } = {},
  ): void {
    if (positions.length !== this.targets.length) {
      throw new Error(`setTargets expected ${this.targets.length} floats, got ${positions.length}`);
    }
    const wasScatter = this.mode === 'scatter';
    this.targets.set(positions);
    this.mode = 'target';
    this.material.uniforms.uIntensity.value = 1.0;
    this.kOverride = typeof opts.kOverride === 'number' ? opts.kOverride : null;
    this.targetElapsed = 0;
    this.targetRampMs = opts.smoothMorphMs ?? 0;
    this.targetEased = (opts.smoothMorphMs ?? 0) > 0;
    const preserveDrift = wasScatter && this.targetEased;
    for (let i = 0; i < this.count; i++) {
      if (preserveDrift) {
        // velocities already hold the current drift from scatter mode; keep them
        // so particles glide on, then curve into the new shape as the pull ramps.
        continue;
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
    } else if (this.mode === 'scatter') {
      this.scatterElapsed += dt * 1000;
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
      } else if (this.mode === 'scatter') {
        const localMs = this.scatterElapsed - this.scatterDelay[i];
        if (localMs <= 0) continue;
        const ramp = easeInOutCubic(Math.min(1, localMs / SCATTER_RAMP_MS));
        const age = localMs / 1000;
        const slow = SCATTER_CRUISE + (1 - SCATTER_CRUISE) * Math.exp(-age / SCATTER_SLOWDOWN_S);
        const f = ramp * slow;
        // Soft lateral sway, like embers on warm air.
        const ph = this.scatterPhase[i] + age * 1.3;
        const vx = this.scatterVel[i3] * f + Math.sin(ph) * 0.18 * ramp;
        const vy = this.scatterVel[i3 + 1] * f;
        const vz = this.scatterVel[i3 + 2] * f + Math.cos(ph * 0.8) * 0.12 * ramp;
        this.velocities[i3] = vx;
        this.velocities[i3 + 1] = vy;
        this.velocities[i3 + 2] = vz;
        this.positions[i3] += vx * dt;
        this.positions[i3 + 1] += vy * dt;
        this.positions[i3 + 2] += vz * dt;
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
        // While the pull is ramping up, the preserved drift velocity carries motion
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
