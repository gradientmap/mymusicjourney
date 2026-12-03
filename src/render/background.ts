// TEMPORARY background for build step 4: a blurred, enlarged copy of the
// cover. Replaced by the WebGL background engine in step 5.
//
// Sizes are proportional to the target width, so the full-size export, the
// preview and the small contrast sample all come out as the same picture.

export function drawTempBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cover: CanvasImageSource | null,
  coverSize: { w: number; h: number } | null,
) {
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.fillStyle = '#1d1a24'
  ctx.fillRect(0, 0, w, h)
  if (cover && coverSize) {
    const s = Math.min(coverSize.w, coverSize.h)
    const size = h * 1.25
    ctx.filter = `blur(${(w * 0.07).toFixed(2)}px) saturate(1.15)`
    ctx.drawImage(cover, (coverSize.w - s) / 2, (coverSize.h - s) / 2, s, s, (w - size) / 2, (h - size) / 2, size, size)
    ctx.filter = 'none'
  } else {
    const g = ctx.createLinearGradient(0, 0, w, h)
    g.addColorStop(0, '#3b2a55')
    g.addColorStop(1, '#4a2440')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  }
  ctx.restore()
}
