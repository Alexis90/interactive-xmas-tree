export interface Bounds {
  width: number;
  height: number;
}

const FONT_FAMILY = `'Cormorant Garamond', 'Playfair Display', Georgia, 'Times New Roman', serif`;

function canvasSample(text: string, pointCount: number, bounds: Bounds): Float32Array | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  if (typeof canvas.getContext !== 'function') return null;
  const canvasW = 1024;
  const canvasH = Math.max(32, Math.round(canvasW * (bounds.height / bounds.width)));
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  let fontPx = Math.floor(canvasH * 0.75);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.font = `${fontPx}px ${FONT_FAMILY}`;
  const padding = canvasW * 0.04;
  let metrics = ctx.measureText(text);
  while (metrics.width > canvasW - padding * 2 && fontPx > 8) {
    fontPx = Math.floor(fontPx * 0.92);
    ctx.font = `${fontPx}px ${FONT_FAMILY}`;
    metrics = ctx.measureText(text);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, canvasW / 2, canvasH / 2);

  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(0, 0, canvasW, canvasH).data;
  } catch {
    return null;
  }

  const brightPixels: number[] = [];
  for (let y = 0; y < canvasH; y++) {
    for (let x = 0; x < canvasW; x++) {
      const idx = (y * canvasW + x) * 4;
      if (data[idx + 3] > 64) {
        brightPixels.push(x, y);
      }
    }
  }
  if (brightPixels.length === 0) return null;

  const out = new Float32Array(pointCount * 3);
  const scaleX = bounds.width / canvasW;
  const scaleY = bounds.height / canvasH;
  const pairCount = brightPixels.length / 2;
  for (let i = 0; i < pointCount; i++) {
    const pick = Math.floor(Math.random() * pairCount) * 2;
    const px = brightPixels[pick];
    const py = brightPixels[pick + 1];
    out[i * 3] = (px - canvasW / 2) * scaleX;
    out[i * 3 + 1] = (canvasH / 2 - py) * scaleY;
    out[i * 3 + 2] = 0;
  }
  return out;
}

function geometricFallback(text: string, pointCount: number, bounds: Bounds): Float32Array {
  const out = new Float32Array(pointCount * 3);
  const avgCharAspect = 0.55;
  const estWidth = text.length * avgCharAspect;
  const scale = Math.min(bounds.width / Math.max(1, estWidth), bounds.height / 1.0);
  const halfW = Math.min(bounds.width / 2, (estWidth * scale) / 2);
  const halfH = Math.min(bounds.height / 2, scale * 0.5);
  for (let i = 0; i < pointCount; i++) {
    out[i * 3] = (Math.random() * 2 - 1) * halfW;
    out[i * 3 + 1] = (Math.random() * 2 - 1) * halfH;
    out[i * 3 + 2] = 0;
  }
  return out;
}

export function sampleTextPoints(text: string, pointCount: number, bounds: Bounds): Float32Array {
  if (!text || text.trim().length === 0) return new Float32Array(pointCount * 3);
  const sampled = canvasSample(text, pointCount, bounds);
  if (sampled) return sampled;
  return geometricFallback(text, pointCount, bounds);
}
