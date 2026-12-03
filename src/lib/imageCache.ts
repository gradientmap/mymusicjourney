// Keeps decoded cover images so re-renders don't reload them.
const cache = new Map<string, Promise<HTMLImageElement>>()

/**
 * Loads an image for drawing. Remote covers are loaded with CORS (they have
 * already passed the export test in coverImage.ts); blob: URLs are local files.
 */
export function loadImage(src: string): Promise<HTMLImageElement> {
  let p = cache.get(src)
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image()
      if (!src.startsWith('blob:')) img.crossOrigin = 'anonymous'
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('Image failed to load'))
      img.src = src
    })
    p.catch(() => cache.delete(src))
    cache.set(src, p)
    // Keep the cache small on phones.
    if (cache.size > 8) cache.delete(cache.keys().next().value!)
  }
  return p
}
