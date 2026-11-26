export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export function centerCropRect(src: { width: number; height: number }, aspect: number): CropRect {
  const srcAspect = src.width / src.height;
  if (srcAspect > aspect) {
    const sw = src.height * aspect;
    return { sx: (src.width - sw) / 2, sy: 0, sw, sh: src.height };
  }
  const sh = src.width / aspect;
  return { sx: 0, sy: (src.height - sh) / 2, sw: src.width, sh };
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
