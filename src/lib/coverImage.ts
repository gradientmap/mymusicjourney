// Loading cover images so they can be drawn on the export canvas.
//
// A remote image without CORS permission "taints" a canvas: the picture still
// shows, but toBlob() then fails, so the PNG can't be saved. Every remote cover
// must pass through loadExportSafeImage() before it touches the export canvas.

export type SafeImageResult =
  | { ok: true; img: HTMLImageElement }
  | {
      ok: false
      /**
       * load-failed: the image couldn't be loaded at all.
       * tainted: it loaded, but the canvas still refused to read it.
       * timeout: it took too long.
       */
      reason: 'load-failed' | 'tainted' | 'timeout'
    }

function loadImage(url: string, timeoutMs: number): Promise<HTMLImageElement | 'error' | 'timeout'> {
  return new Promise((resolve) => {
    const img = new Image()
    const timer = window.setTimeout(() => {
      img.onload = img.onerror = null
      img.src = ''
      resolve('timeout')
    }, timeoutMs)
    img.onload = () => {
      window.clearTimeout(timer)
      resolve(img)
    }
    img.onerror = () => {
      window.clearTimeout(timer)
      resolve('error')
    }
    // crossOrigin must be set before src, or the browser fetches without CORS.
    img.crossOrigin = 'anonymous'
    img.decoding = 'async'
    img.src = url
  })
}

let probe: CanvasRenderingContext2D | null = null

/** True if drawing this image leaves a canvas readable (so it can be exported). */
export function isCanvasSafe(img: CanvasImageSource): boolean {
  if (!probe) {
    const c = document.createElement('canvas')
    c.width = c.height = 1
    probe = c.getContext('2d', { willReadFrequently: true })
  }
  if (!probe) return false
  try {
    probe.clearRect(0, 0, 1, 1)
    probe.drawImage(img, 0, 0, 1, 1)
    probe.getImageData(0, 0, 1, 1)
    return true
  } catch {
    return false
  }
}

export async function loadExportSafeImage(
  url: string,
  { timeoutMs = 15000 }: { timeoutMs?: number } = {},
): Promise<SafeImageResult> {
  const res = await loadImage(url, timeoutMs)
  if (res === 'timeout') return { ok: false, reason: 'timeout' }
  if (res === 'error') return { ok: false, reason: 'load-failed' }
  if (!isCanvasSafe(res)) return { ok: false, reason: 'tainted' }
  return { ok: true, img: res }
}
