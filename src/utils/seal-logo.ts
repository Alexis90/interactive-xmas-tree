import * as THREE from 'three';

const TEXTURE_SIZE = 512;
/** Fraction of the texture the logo may occupy — a square inscribed in the seal's circle. */
const LOGO_FIT = 0.7;

/**
 * Turns the `sealLogo` option into something an <img> can load:
 * raw `<svg …>` markup becomes a data URL; anything else (absolute URL,
 * relative path, data/blob URL) is used as-is.
 */
export function resolveLogoSource(source: string): string {
  const trimmed = source.trim();
  if (/^(<\?xml[\s\S]*?\?>\s*)?<svg[\s>]/i.test(trimmed)) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(trimmed)}`;
  }
  return trimmed;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`seal logo failed to load: ${url}`));
    img.src = url;
  });
}

/**
 * Loads the logo and rasterises it, centred and aspect-fitted, into a square
 * transparent canvas texture sized for the round wax seal.
 * Cross-origin URLs must be served with CORS headers, or WebGL refuses the texture.
 */
export async function loadSealLogoTexture(source: string): Promise<THREE.Texture> {
  const img = await loadImage(resolveLogoSource(source));
  // SVGs without width/height attributes can report 0×0 natural size (Firefox).
  const w = img.naturalWidth || TEXTURE_SIZE;
  const h = img.naturalHeight || TEXTURE_SIZE;

  const canvas = document.createElement('canvas');
  canvas.width = TEXTURE_SIZE;
  canvas.height = TEXTURE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable for seal logo');

  const box = TEXTURE_SIZE * LOGO_FIT;
  const scale = Math.min(box / w, box / h);
  const dw = w * scale;
  const dh = h * scale;
  ctx.drawImage(img, (TEXTURE_SIZE - dw) / 2, (TEXTURE_SIZE - dh) / 2, dw, dh);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
