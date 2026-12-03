// Draws the story background: WebGL2 when available, otherwise a simpler
// Canvas 2D approximation of the mesh blobs.
import { labToRgb } from '../lib/color'
import { rgbCss } from './contrast'
import { STORY_ASPECT, type BackgroundScene } from './scene'
import { getGL } from './webgl'

export type BackgroundMode = 'webgl' | '2d'

export function backgroundMode(): BackgroundMode {
  return getGL() ? 'webgl' : '2d'
}

/** Fills `target` (w×h pixels) with the background. */
export function renderBackground(target: CanvasRenderingContext2D, w: number, h: number, scene: BackgroundScene): BackgroundMode {
  const gl = getGL()
  if (gl && gl.draw(target, w, h, scene)) return 'webgl'
  drawFallback(target, w, h, scene)
  return '2d'
}

function drawFallback(ctx: CanvasRenderingContext2D, w: number, h: number, scene: BackgroundScene) {
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.fillStyle = rgbCss(labToRgb(scene.base))
  ctx.fillRect(0, 0, w, h)
  const unit = w / STORY_ASPECT // pixels per story height
  for (const b of scene.blobs) {
    const cx = b.x * unit
    const cy = b.y * unit
    const rad = b.r * unit * 2.6
    const c = labToRgb(b.lab)
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad)
    g.addColorStop(0, rgbCss(c, 0.9))
    g.addColorStop(0.45, rgbCss(c, 0.5))
    g.addColorStop(1, rgbCss(c, 0))
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  }
  ctx.restore()
}
