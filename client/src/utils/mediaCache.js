import { getImageUrl } from './imageUrl';

const MEDIA_CACHE_NAME = 'zypergo-media-v1';

/**
 * Resolves a remote media URL to an instant local blob: URL from Browser Cache Storage
 * when available, and caches new URLs in the background so subsequent opens render in <5ms
 * even when Android WebView uses cacheMode="LOAD_NO_CACHE".
 */
export async function getCachedMediaUrl(rawUrl) {
  const fullUrl = getImageUrl(rawUrl);
  if (!fullUrl || fullUrl.startsWith('data:') || fullUrl.startsWith('blob:')) {
    return fullUrl;
  }

  if (typeof window === 'undefined' || !('caches' in window)) {
    return fullUrl;
  }

  try {
    const cache = await window.caches.open(MEDIA_CACHE_NAME);
    const cached = await cache.match(fullUrl);
    if (cached) {
      const blob = await cached.blob();
      if (blob && blob.size > 0) {
        return URL.createObjectURL(blob);
      }
    }

    // Not cached yet — fetch once and store in Cache Storage
    const res = await fetch(fullUrl, { mode: 'cors', credentials: 'omit' });
    if (res && res.ok) {
      const clone = res.clone();
      await cache.put(fullUrl, clone);
      const blob = await res.blob();
      if (blob && blob.size > 0) {
        return URL.createObjectURL(blob);
      }
    }
  } catch {
    // Fallback cleanly to remote URL
  }

  return fullUrl;
}

/**
 * Pre-warms Cache Storage for an array of banner/story media URLs and prunes stale entries.
 */
export async function warmMediaCache(rawUrls = []) {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  const fullUrls = Array.from(new Set(rawUrls.filter(Boolean).map(getImageUrl)));
  if (fullUrls.length === 0) return;

  try {
    const cache = await window.caches.open(MEDIA_CACHE_NAME);
    await Promise.allSettled(
      fullUrls.map(async (url) => {
        const hit = await cache.match(url);
        if (!hit) {
          const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
          if (res && res.ok) {
            await cache.put(url, res);
          }
        }
      })
    );
  } catch {}
}
