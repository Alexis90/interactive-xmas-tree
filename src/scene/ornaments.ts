import * as THREE from 'three';
import { getTreeDimensions } from './tree-formation';

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

const ORNAMENT_COLORS = [
  0xc7343a, // deep red
  0x8b1e2b, // crimson
  0xd4af37, // gold
  0xe6c870, // champagne gold
  0xfff2d4, // ivory
  0x2b6b3a, // emerald (rare)
];

function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface OrnamentState {
  mesh: THREE.Mesh;
  targetScale: number;
  delayMs: number;
  spin: number;
}

export class Ornaments {
  public readonly object: THREE.Group = new THREE.Group();
  private geometry: THREE.SphereGeometry;
  private materials: THREE.MeshStandardMaterial[];
  private items: OrnamentState[] = [];
  private fadeInStartedAt: number | null = null;
  private disposed = false;

  constructor(scene: THREE.Scene, count: number = 60, phaseOffset: number = Math.PI / 7) {
    const { height, radius } = getTreeDimensions();
    this.geometry = new THREE.SphereGeometry(1, 14, 12);
    this.materials = ORNAMENT_COLORS.map(
      (c) =>
        new THREE.MeshStandardMaterial({
          color: c,
          roughness: 0.32,
          metalness: 0.55,
          emissive: new THREE.Color(c).multiplyScalar(0.08),
        }),
    );

    const rand = mulberry32(0x7a3e9b);

    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const y = 0.9 + t * (height - 1.6);
      const rMax = radius * (1 - y / height);
      // Phase-offset golden angle so ornaments weave BETWEEN polaroid anchors.
      const theta = i * GOLDEN_ANGLE + phaseOffset;
      // Slight inward offset so baubles hang just inside the particle cone.
      const rSurface = rMax * (0.78 + rand() * 0.14);
      const yJitter = (rand() - 0.5) * 0.25;
      const size = 0.085 + rand() * 0.055;

      const mat = this.materials[Math.floor(rand() * this.materials.length)];
      const mesh = new THREE.Mesh(this.geometry, mat);
      mesh.position.set(Math.cos(theta) * rSurface, y + yJitter, Math.sin(theta) * rSurface);
      mesh.scale.setScalar(0.0001);
      this.object.add(mesh);

      this.items.push({
        mesh,
        targetScale: size,
        delayMs: t * 1800,
        spin: (rand() - 0.5) * 0.4,
      });
    }

    scene.add(this.object);
  }

  public startFadeIn(): void {
    if (this.disposed || this.fadeInStartedAt !== null) return;
    this.fadeInStartedAt = Date.now();
  }

  public update(dt: number): void {
    if (this.disposed) return;
    const now = Date.now();
    const ease = (t: number): number => 1 - Math.pow(1 - t, 3);
    for (const item of this.items) {
      item.mesh.rotation.y += item.spin * dt;
      if (this.fadeInStartedAt === null) continue;
      const elapsed = now - this.fadeInStartedAt - item.delayMs;
      const local = Math.min(1, Math.max(0, elapsed / 700));
      const e = ease(local);
      const s = item.targetScale * e;
      item.mesh.scale.set(s, s, s);
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.object.removeFromParent();
    this.geometry.dispose();
    for (const m of this.materials) m.dispose();
    this.items = [];
  }
}
