import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { loadImages, centerCropRect } from './image-loader';

describe('centerCropRect', () => {
  it('crops horizontally for a landscape source into a square', () => {
    expect(centerCropRect({ width: 1600, height: 900 }, 1)).toEqual({ sx: 350, sy: 0, sw: 900, sh: 900 });
  });
  it('crops vertically for a portrait source into a Polaroid (4:5)', () => {
    expect(centerCropRect({ width: 1000, height: 2000 }, 4 / 5)).toEqual({ sx: 0, sy: 375, sw: 1000, sh: 1250 });
  });
});

describe('loadImages', () => {
  let OriginalImage: typeof Image;

  beforeEach(() => {
    OriginalImage = globalThis.Image;
    class StubImage {
      crossOrigin: string = '';
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      private _src = '';
      set src(url: string) {
        this._src = url;
        queueMicrotask(() => {
          if (url.startsWith('ok://')) this.onload?.();
          else this.onerror?.();
        });
      }
      get src(): string {
        return this._src;
      }
    }
    // @ts-expect-error — test stub
    globalThis.Image = StubImage;
  });

  afterEach(() => {
    globalThis.Image = OriginalImage;
    vi.restoreAllMocks();
  });

  it('drops failed loads silently', async () => {
    const result = await loadImages(['ok://a', 'bad://b', 'ok://c']);
    expect(result.length).toBe(2);
  });

  it('sets crossOrigin to anonymous (CORS requirement)', async () => {
    let seenCrossOrigin: string | undefined;
    class Spy {
      crossOrigin = '';
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_url: string) {
        seenCrossOrigin = this.crossOrigin;
        queueMicrotask(() => this.onload?.());
      }
    }
    // @ts-expect-error — test stub
    globalThis.Image = Spy;
    await loadImages(['x']);
    expect(seenCrossOrigin).toBe('anonymous');
  });
});
