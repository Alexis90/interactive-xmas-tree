export interface Bounds {
  width: number;
  height: number;
}

export interface TextLayoutOptions {
  /** Largest glyph size (font size) in world units, so short greetings don't get huge. */
  maxFontSize?: number;
}

const FONT_FAMILY = `'Cormorant Garamond', 'Playfair Display', Georgia, 'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', 'Times New Roman', serif`;
const LINE_HEIGHT = 1.22;
const DEFAULT_MAX_FONT_SIZE = 0.8;

// Scripts written without spaces between words: they may break between any two characters.
const CJK = '\\u2E80-\\u9FFF\\uAC00-\\uD7AF\\uF900-\\uFAFF\\uFF00-\\uFFEF';
const TOKEN_RE = new RegExp(`[${CJK}]|[^\\s${CJK}]+|\\s+`, 'g');
// Punctuation that must not start a line; it stays glued to the previous token.
const NO_LINE_START = /^[,.;:!?%)\]}»”’、。，．；：！？）」』】〉》…—–-]+$/;

/** Splits text into wrap units: words, single CJK characters and whitespace runs. */
export function tokenize(text: string): string[] {
  const raw = text.match(TOKEN_RE) ?? [];
  const out: string[] = [];
  for (const t of raw) {
    if (out.length && NO_LINE_START.test(t) && !/\s$/.test(out[out.length - 1])) out[out.length - 1] += t;
    else out.push(t);
  }
  return out;
}

/** Greedy line breaking: as many tokens per line as fit in `maxWidth`. */
export function wrapTokens(tokens: string[], maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const tok of tokens) {
    if (/^\s+$/.test(tok)) {
      if (line) line += ' ';
      continue;
    }
    const candidate = line + tok;
    if (line.trim() && measure(candidate.trimEnd()) > maxWidth) {
      lines.push(line.trimEnd());
      line = tok;
    } else {
      line = candidate;
    }
  }
  if (line.trim()) lines.push(line.trimEnd());
  return lines;
}

/**
 * Lays the text out in as few, evenly-filled lines as fit, at the largest font size
 * that fits the box. Returns the lines and the font size, both in the box's units.
 */
export function layoutText(
  text: string,
  box: Bounds,
  measure: (s: string, fontSize: number) => number,
  maxFontSize = Infinity,
): { lines: string[]; fontSize: number } {
  const tokens = tokenize(text.trim());
  let fontSize = Math.min(maxFontSize, box.height / LINE_HEIGHT);
  const minFont = box.height / 60;
  let lines: string[] = [];
  for (;;) {
    const m = (s: string): number => measure(s, fontSize);
    lines = wrapTokens(tokens, box.width, m);
    const fits = lines.length * fontSize * LINE_HEIGHT <= box.height && lines.every((l) => m(l) <= box.width);
    if (fits || fontSize * 0.94 < minFont) break;
    fontSize *= 0.94;
  }
  // Balance: narrow the measure as far as possible without adding a line,
  // so "a wonderful year" doesn't end with one word stranded on its own line.
  if (lines.length > 1) {
    const m = (s: string): number => measure(s, fontSize);
    const target = lines.length;
    let lo = 0;
    let hi = box.width;
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2;
      const trial = wrapTokens(tokens, mid, m);
      if (trial.length <= target && trial.every((l) => m(l) <= mid)) hi = mid;
      else lo = mid;
    }
    lines = wrapTokens(tokens, hi, m);
  }
  return { lines, fontSize };
}

function canvasSample(text: string, pointCount: number, bounds: Bounds, maxFontSize: number): Float32Array | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  if (typeof canvas.getContext !== 'function') return null;
  const canvasW = 1024;
  const canvasH = Math.max(32, Math.round(canvasW * (bounds.height / bounds.width)));
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const pxPerUnit = canvasW / bounds.width;
  const padding = canvasW * 0.04;
  const setFont = (px: number): void => {
    ctx.font = `${Math.max(1, Math.round(px))}px ${FONT_FAMILY}`;
  };
  const { lines, fontSize } = layoutText(
    text,
    { width: canvasW - padding * 2, height: canvasH },
    (s, px) => {
      setFont(px);
      return ctx.measureText(s).width;
    },
    maxFontSize * pxPerUnit,
  );
  if (!lines.length) return null;

  setFont(fontSize);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  const lineH = fontSize * LINE_HEIGHT;
  lines.forEach((line, i) => {
    ctx.fillText(line, canvasW / 2, canvasH / 2 + (i - (lines.length - 1) / 2) * lineH);
  });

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

function geometricFallback(text: string, pointCount: number, bounds: Bounds, maxFontSize: number): Float32Array {
  const out = new Float32Array(pointCount * 3);
  // Rough metrics: Latin glyphs ~0.55em wide, CJK ~1em.
  const { lines, fontSize } = layoutText(
    text,
    bounds,
    (s, size) => Array.from(s).reduce((w, ch) => w + (/[⺀-￯]/.test(ch) ? 1 : 0.55), 0) * size,
    maxFontSize,
  );
  const n = Math.max(1, lines.length);
  const lineH = fontSize * LINE_HEIGHT;
  for (let i = 0; i < pointCount; i++) {
    const li = i % n;
    const halfW = Math.min(bounds.width / 2, (Array.from(lines[li] ?? '').length * 0.55 * fontSize) / 2);
    out[i * 3] = (Math.random() * 2 - 1) * halfW;
    out[i * 3 + 1] = ((n - 1) / 2 - li) * lineH + (Math.random() - 0.5) * fontSize;
    out[i * 3 + 2] = 0;
  }
  return out;
}

/**
 * Points spread over the greeting, written centred in `bounds` and wrapped onto
 * as many lines as it needs to stay readable.
 */
export function sampleTextPoints(
  text: string,
  pointCount: number,
  bounds: Bounds,
  opts: TextLayoutOptions = {},
): Float32Array {
  if (!text || text.trim().length === 0) return new Float32Array(pointCount * 3);
  const maxFont = opts.maxFontSize ?? DEFAULT_MAX_FONT_SIZE;
  const sampled = canvasSample(text, pointCount, bounds, maxFont);
  if (sampled) return sampled;
  return geometricFallback(text, pointCount, bounds, maxFont);
}
