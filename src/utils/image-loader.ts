export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export interface Size {
  width: number;
  height: number;
}

/**
 * Longest side, in pixels, of a Polaroid photo texture. A Polaroid covers a few
 * hundred screen pixels (and ~85% of the viewport height when opened), so 768 px
 * keeps it sharp while bounding the decode/upload cost regardless of source size.
 */
export const MAX_PHOTO_TEXTURE_PX = 768;

export function centerCropRect(src: { width: number; height: number }, aspect: number): CropRect {
  const srcAspect = src.width / src.height;
  if (srcAspect > aspect) {
    const sw = src.height * aspect;
    return { sx: (src.width - sw) / 2, sy: 0, sw, sh: src.height };
  }
  const sh = src.width / aspect;
  return { sx: 0, sy: (src.height - sh) / 2, sw: src.width, sh };
}

/** Scale (w, h) down so its longest side is at most `max`, keeping aspect. Never upscales. */
export function fitWithin(w: number, h: number, max: number): Size {
  const longest = Math.max(w, h);
  const scale = longest > max ? max / longest : 1;
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  };
}

/** Texture size for a photo: centre-crop to `aspect`, then cap at `max` on the long side. */
export function photoTextureSize(
  src: Size,
  aspect: number,
  max: number = MAX_PHOTO_TEXTURE_PX,
): Size {
  const crop = centerCropRect(src, aspect);
  return fitWithin(crop.sw, crop.sh, max);
}

export type PreparedPhoto =
  | {
      /** Already cropped, downscaled and vertically flipped (use with `texture.flipY = false`). */
      kind: 'bitmap';
      source: ImageBitmap;
      release: () => void;
    }
  | {
      kind: 'canvas';
      source: HTMLCanvasElement;
      release: () => void;
    }
  | {
      /** No canvas support (e.g. test DOMs): the original image, uncropped. */
      kind: 'image';
      source: HTMLImageElement;
      release: () => void;
    };

export interface PrepareOptions {
  max?: number;
  isCancelled?: () => boolean;
}

/**
 * Crop + downscale a loaded image into a texture-ready source, doing the heavy
 * decode off the main thread where the browser allows it:
 *  - `img.decode()` (async decode), then
 *  - `createImageBitmap(img, crop…, { resizeWidth, resizeHeight })` (one-step crop + resize),
 *  - otherwise a canvas capped at `max` px.
 * Resolves to `null` if `isCancelled()` turns true across an await; anything
 * created by then is released.
 */
export async function preparePhotoSource(
  img: HTMLImageElement,
  aspect: number,
  opts: PrepareOptions = {},
): Promise<PreparedPhoto | null> {
  const max = opts.max ?? MAX_PHOTO_TEXTURE_PX;
  const isCancelled = opts.isCancelled ?? ((): boolean => false);
  const srcW = img.naturalWidth || img.width || 1;
  const srcH = img.naturalHeight || img.height || 1;
  const crop = centerCropRect({ width: srcW, height: srcH }, aspect);
  const size = fitWithin(crop.sw, crop.sh, max);

  if (typeof img.decode === 'function') {
    try {
      await img.decode();
    } catch {
      // decode() rejects for some valid images (e.g. detached); drawing still works.
    }
    if (isCancelled()) return null;
  }

  if (typeof createImageBitmap === 'function') {
    let bitmap: ImageBitmap | null = null;
    try {
      const sx = Math.round(crop.sx);
      const sy = Math.round(crop.sy);
      const sw = Math.max(1, Math.min(srcW - sx, Math.round(crop.sw)));
      const sh = Math.max(1, Math.min(srcH - sy, Math.round(crop.sh)));
      bitmap = await createImageBitmap(img, sx, sy, sw, sh, {
        resizeWidth: size.width,
        resizeHeight: size.height,
        resizeQuality: 'high',
        // WebGL ignores UNPACK_FLIP_Y for ImageBitmap, so flip here (three's ImageBitmapLoader does the same).
        imageOrientation: 'flipY',
      });
    } catch {
      bitmap = null;
    }
    if (bitmap) {
      if (isCancelled()) {
        bitmap.close();
        return null;
      }
      if (bitmap.width === size.width && bitmap.height === size.height) {
        const bmp = bitmap;
        return { kind: 'bitmap', source: bmp, release: () => bmp.close() };
      }
      // Resize options unsupported (older engines): don't keep an oversized bitmap.
      bitmap.close();
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = size.width;
      canvas.height = size.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        try {
          ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, size.width, size.height);
        } catch {
          // drawImage may fail in environments without real rendering
        }
        return {
          kind: 'canvas',
          source: canvas,
          release: () => {
            canvas.width = 0;
            canvas.height = 0;
          },
        };
      }
    } catch {
      // getContext may throw in environments without canvas support
    }
  }

  return { kind: 'image', source: img, release: () => {} };
}

function loadOne(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`image load failed: ${url}`));
    img.src = url;
  });
}

export async function loadImages(urls: string[]): Promise<HTMLImageElement[]> {
  const results = await Promise.allSettled(urls.map(loadOne));
  const loaded: HTMLImageElement[] = [];
  for (const r of results) {
    if (r.status === 'fulfilled') loaded.push(r.value);
  }
  return loaded;
}
