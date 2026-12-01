import { describe, it, expect, afterEach, vi } from 'vitest';
import {
  fitWithin,
  centerCropRect,
  photoTextureSize,
  preparePhotoSource,
  MAX_PHOTO_TEXTURE_PX,
} from './image-loader';

describe('fitWithin', () => {
  it('scales a landscape size so its width equals max', () => {
    expect(fitWithin(1600, 900, 800)).toEqual({ width: 800, height: 450 });
  });
  it('scales a portrait size so its height equals max', () => {
    expect(fitWithin(1920, 2560, 768)).toEqual({ width: 576, height: 768 });
  });
  it('scales a square size to max × max', () => {
    expect(fitWithin(2000, 2000, 768)).toEqual({ width: 768, height: 768 });
  });
  it('never upscales a size already within max', () => {
    expect(fitWithin(500, 300, 768)).toEqual({ width: 500, height: 300 });
    expect(fitWithin(768, 768, 768)).toEqual({ width: 768, height: 768 });
  });
  it('rounds and clamps to at least 1 px', () => {
    expect(fitWithin(10000, 1, 768)).toEqual({ width: 768, height: 1 });
    expect(fitWithin(0, 0, 768)).toEqual({ width: 1, height: 1 });
  });
});

describe('photoTextureSize (crop + cap)', () => {
  const POLAROID_ASPECT = 0.364 / 0.384; // matches polaroids.ts PHOTO_ASPECT
  it('caps a 1920×2560 crop at MAX_PHOTO_TEXTURE_PX on the long side', () => {
    expect(MAX_PHOTO_TEXTURE_PX).toBe(768);
    const crop = centerCropRect({ width: 1920, height: 2560 }, POLAROID_ASPECT);
    expect(Math.round(crop.sw)).toBe(1920);
    expect(Math.round(crop.sh)).toBe(2025);
    expect(photoTextureSize({ width: 1920, height: 2560 }, POLAROID_ASPECT)).toEqual({
      width: 728,
      height: 768,
    });
  });
  it('caps a 1536×2048 crop', () => {
    expect(photoTextureSize({ width: 1536, height: 2048 }, POLAROID_ASPECT)).toEqual({
      width: 728,
      height: 768,
    });
  });
  it('keeps an 800×800 crop near native size (crop only, no upscale)', () => {
    const crop = centerCropRect({ width: 800, height: 800 }, POLAROID_ASPECT);
    expect(photoTextureSize({ width: 800, height: 800 }, POLAROID_ASPECT)).toEqual({
      width: Math.round(crop.sw * (768 / crop.sh)),
      height: 768,
    });
  });
  it('does not upscale a small photo', () => {
    const crop = centerCropRect({ width: 300, height: 400 }, POLAROID_ASPECT);
    expect(photoTextureSize({ width: 300, height: 400 }, POLAROID_ASPECT)).toEqual({
      width: Math.round(crop.sw),
      height: Math.round(crop.sh),
    });
  });
});

describe('preparePhotoSource', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('crops and downscales with createImageBitmap in one call when available', async () => {
    const bitmap = { width: 728, height: 768, close: vi.fn() };
    const cib = vi.fn().mockResolvedValue(bitmap);
    vi.stubGlobal('createImageBitmap', cib);
    const img = { width: 1920, height: 2560, decode: vi.fn().mockResolvedValue(undefined) };
    const prepared = (await preparePhotoSource(img as unknown as HTMLImageElement, 0.364 / 0.384))!;
    expect(cib).toHaveBeenCalledTimes(1);
    const [, sx, sy, sw, sh, opts] = cib.mock.calls[0];
    expect([sx, sw]).toEqual([0, 1920]);
    expect(sy).toBe(267);
    expect(sh).toBe(2025);
    expect(opts).toMatchObject({ resizeWidth: 728, resizeHeight: 768, resizeQuality: 'high' });
    expect(prepared.kind).toBe('bitmap');
    expect(prepared.source).toBe(bitmap);
    prepared.release();
    expect(bitmap.close).toHaveBeenCalledTimes(1);
  });

  it('falls back when the browser ignores the resize options', async () => {
    const bitmap = { width: 1920, height: 2025, close: vi.fn() };
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue(bitmap));
    const img = { width: 1920, height: 2560, decode: vi.fn().mockResolvedValue(undefined) };
    const prepared = (await preparePhotoSource(img as unknown as HTMLImageElement, 0.364 / 0.384))!;
    expect(bitmap.close).toHaveBeenCalledTimes(1);
    expect(prepared.kind).not.toBe('bitmap');
  });

  it('returns null without creating anything when cancelled during decode', async () => {
    const cib = vi.fn();
    vi.stubGlobal('createImageBitmap', cib);
    let cancelled = false;
    const img = {
      width: 1920,
      height: 2560,
      decode: vi.fn().mockImplementation(async () => {
        cancelled = true;
      }),
    };
    const prepared = await preparePhotoSource(img as unknown as HTMLImageElement, 1, {
      isCancelled: () => cancelled,
    });
    expect(prepared).toBeNull();
    expect(cib).not.toHaveBeenCalled();
  });

  it('closes a bitmap that resolves after cancellation', async () => {
    let cancelled = false;
    const bitmap = { width: 728, height: 768, close: vi.fn() };
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn().mockImplementation(async () => {
        cancelled = true;
        return bitmap;
      }),
    );
    const img = { width: 1920, height: 2560, decode: vi.fn().mockResolvedValue(undefined) };
    const prepared = await preparePhotoSource(img as unknown as HTMLImageElement, 0.364 / 0.384, {
      isCancelled: () => cancelled,
    });
    expect(prepared).toBeNull();
    expect(bitmap.close).toHaveBeenCalledTimes(1);
  });
});
