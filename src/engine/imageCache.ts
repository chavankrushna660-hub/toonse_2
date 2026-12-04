/**
 * Fast HTMLImageElement cache keyed by cel dataUrl so canvas redraws
 * and playback run smoothly without decoding PNGs on every frame.
 */
const cache = new Map<string, HTMLImageElement>();
const MAX_CACHE = 400;

export function getCachedImage(dataUrl: string, onLoad?: () => void): HTMLImageElement | null {
  if (!dataUrl) return null;
  const existing = cache.get(dataUrl);
  if (existing) {
    if (existing.complete && existing.naturalWidth > 0) {
      return existing;
    }
    if (onLoad) {
      existing.addEventListener('load', onLoad, { once: true });
    }
    return null;
  }

  if (cache.size >= MAX_CACHE) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }

  const img = new Image();
  img.decoding = 'async';
  if (onLoad) {
    img.addEventListener('load', onLoad, { once: true });
  }
  img.src = dataUrl;
  cache.set(dataUrl, img);

  if (img.complete && img.naturalWidth > 0) {
    return img;
  }
  return null;
}

export function loadImageAsync(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const existing = cache.get(dataUrl);
    if (existing && existing.complete && existing.naturalWidth > 0) {
      resolve(existing);
      return;
    }
    const img = existing ?? new Image();
    img.onload = () => {
      cache.set(dataUrl, img);
      resolve(img);
    };
    img.onerror = (err) => reject(err);
    if (!existing) {
      img.src = dataUrl;
    }
  });
}

export function primeImageCache(dataUrl: string, img: HTMLImageElement) {
  if (cache.size >= MAX_CACHE) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(dataUrl, img);
}
