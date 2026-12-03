// Draws the story background: WebGL2 when available, otherwise a simpler
// Canvas 2D approximation.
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

let grainCanvas: HTMLCanvasElement | null = null

/**
 * "Grain over the whole story": called after the text is drawn. Blends a grain
 * layer over everything with the overlay mode (same maths as the shader uses
 * for background-only grain). No-op unless grain is on with that scope.
 */
export function applyStoryGrain(ctx: CanvasRenderingContext2D, w: number, h: number, scene: BackgroundScene) {
  const g = scene.settings.textures.grain
  if (!g.on || g.scope !== 'story') return
  const gl = getGL()
  if (!gl) return // the simple fallback has no grain
  grainCanvas ??= document.createElement('canvas')
  if (grainCanvas.width !== w) grainCanvas.width = w
  if (grainCanvas.height !== h) grainCanvas.height = h
  if (!gl.draw(grainCanvas.getContext('2d')!, w, h, scene, true)) return
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalCompositeOperation = 'overlay'
  ctx.drawImage(grainCanvas, 0, 0)
  ctx.restore()
}

function drawFallback(ctx: CanvasRenderingContext2D, w: number, h: number, scene: BackgroundScene) {
  const s = scene.settings
  const unit = w / STORY_ASPECT // pixels per story height
  const css = (i: number, a = 1) => rgbCss(labToRgb(scene.pal[i % scene.pal.length]), a)
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.fillStyle = rgbCss(labToRgb(scene.base))
  ctx.fillRect(0, 0, w, h)

  const stops = (g: CanvasGradient, cyclic = false) => {
    const n = scene.pal.length
    const last = cyclic ? n : n - 1
    for (let i = 0; i <= last; i++) g.addColorStop(last ? i / last : 0, css(i))
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  }

  if (s.style === 'linear') {
    const a = (s.angle * Math.PI) / 180
    const dx = Math.cos(a)
    const dy = Math.sin(a)
    const ext = (Math.abs(dx) * w + Math.abs(dy) * h) / 2
    stops(ctx.createLinearGradient(w / 2 - dx * ext, h / 2 - dy * ext, w / 2 + dx * ext, h / 2 + dy * ext))
  } else if (s.style === 'radial') {
    const cx = s.centreX * w
    const cy = s.centreY * h
    stops(ctx.createRadialGradient(cx, cy, 0, cx, cy, 0.8 * unit))
  } else if (s.style === 'conic') {
    stops(ctx.createConicGradient((s.angle * Math.PI) / 180, s.centreX * w, s.centreY * h), true)
  } else {
    // Blob styles (and Flow, approximated as blobs).
    for (const b of scene.blobs.length ? scene.blobs : []) {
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
    if (s.style === 'flow') {
      const g = ctx.createLinearGradient(0, 0, w * 0.3, h)
      scene.pal.forEach((_, i) => g.addColorStop(i / Math.max(1, scene.pal.length - 1), css(i, 0.75)))
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
    }
  }

  const v = s.textures.vignette
  if (v.on) {
    const r = Math.hypot(w, h) / 2
    const g = ctx.createRadialGradient(w / 2, h / 2, r * (0.95 - 0.8 * v.size), w / 2, h / 2, r * 1.2)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(1, `rgba(0,0,0,${v.strength})`)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  }
  ctx.restore()
}
