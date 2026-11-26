import * as THREE from 'three';

const TREE_HEIGHT = 6.5;
const BASE_RADIUS = 3.2;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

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

function coneRadius(y: number): number {
  return BASE_RADIUS * (1 - y / TREE_HEIGHT);
}

export function getTreeDimensions(): { height: number; radius: number } {
  return { height: TREE_HEIGHT, radius: BASE_RADIUS };
}

export function sampleTreePoints(pointCount: number): Float32Array {
  const rand = mulberry32(0x1a2b3c4d);
  const out = new Float32Array(pointCount * 3);
  for (let i = 0; i < pointCount; i++) {
    const u = rand();
    const y = TREE_HEIGHT * (1 - Math.pow(1 - u, 1.5));
    const rMax = coneRadius(y);
    const r = Math.sqrt(rand()) * rMax;
    const theta = rand() * Math.PI * 2;
    out[i * 3] = Math.cos(theta) * r;
    out[i * 3 + 1] = y;
    out[i * 3 + 2] = Math.sin(theta) * r;
  }
  return out;
}

export function generateBranchAnchors(count: number): THREE.Vector3[] {
  const anchors: THREE.Vector3[] = [];
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const y = 0.5 + t * (TREE_HEIGHT - 1.2);
    const rSurface = coneRadius(y) * 0.95;
    const theta = i * GOLDEN_ANGLE;
    anchors.push(new THREE.Vector3(Math.cos(theta) * rSurface, y, Math.sin(theta) * rSurface));
  }
  return anchors;
}
