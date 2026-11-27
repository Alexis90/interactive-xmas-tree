import * as THREE from 'three';
import vertexShader from '../shaders/light.vert.glsl?raw';
import fragmentShader from '../shaders/light.frag.glsl?raw';

const BULB_COLORS = [
  { color: '#d4af37', weight: 0.28 },
  { color: '#f5e6c8', weight: 0.22 },
  { color: '#c7634d', weight: 0.2 },
  { color: '#107040', weight: 0.18 },
  { color: '#fff9ec', weight: 0.12 },
];

function pickColor(rand: number): THREE.Color {
  let acc = 0;
  for (const c of BULB_COLORS) {
    acc += c.weight;
    if (rand <= acc) return new THREE.Color(c.color);
  }
  return new THREE.Color(BULB_COLORS[0].color);
}

export class BackgroundLights {
  public readonly object: THREE.Points;
  private geometry: THREE.BufferGeometry;
  private material: THREE.ShaderMaterial;
  private brightnessFrom = 1;
  private brightnessTo = 1;
  private brightnessStartedAt = 0;
  private brightnessDurationMs = 0;

  constructor(scene: THREE.Scene, count: number = 220) {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const freqs = new Float32Array(count);
    const sizes = new Float32Array(count);

    const centerY = 3.6;
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const u = Math.random() * 2 - 1;
      const phi = Math.acos(u);
      const r = 22 + Math.random() * 14;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = centerY + r * Math.cos(phi) * 0.55;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const c = pickColor(Math.random());
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;

      phases[i] = Math.random() * Math.PI * 2;
      freqs[i] = 0.9 + Math.random() * 2.2;
      sizes[i] = 0.55 + Math.random() * 0.95;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.geometry.setAttribute('phase', new THREE.BufferAttribute(phases, 1));
    this.geometry.setAttribute('freq', new THREE.BufferAttribute(freqs, 1));
    this.geometry.setAttribute('baseSize', new THREE.BufferAttribute(sizes, 1));

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio, 2) : 1 },
        uTime: { value: 0 },
        uBrightnessMul: { value: 1 },
      },
    });

    this.object = new THREE.Points(this.geometry, this.material);
    scene.add(this.object);
  }

  public update(time: number): void {
    this.material.uniforms.uTime.value = time;
    if (this.brightnessDurationMs > 0) {
      const elapsed = Date.now() - this.brightnessStartedAt;
      const t = Math.min(1, elapsed / this.brightnessDurationMs);
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const mul = this.brightnessFrom + (this.brightnessTo - this.brightnessFrom) * eased;
      this.material.uniforms.uBrightnessMul.value = mul;
      if (t >= 1) this.brightnessDurationMs = 0;
    }
  }

  public setBrightness(target: number, durationMs: number): void {
    this.brightnessFrom = this.material.uniforms.uBrightnessMul.value as number;
    this.brightnessTo = target;
    this.brightnessStartedAt = Date.now();
    this.brightnessDurationMs = Math.max(1, durationMs);
  }

  public dispose(): void {
    this.object.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
