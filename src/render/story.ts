// Draws the whole story. Everything is laid out in story units (1080×1920);
// `scale` maps those to the canvas, so the small preview and the full-size
// export use exactly the same code and come out the same.
import { FONTS, cssFont, type FontId, type FontSpec } from './fonts'
import { DARK, LIGHT, pickBarColour, pickTone, rgbCss, type RGB, type Rect } from './contrast'

export const STORY_W = 1080
export const STORY_H = 1920
/** Instagram's top and bottom overlays. Verify on a real story and adjust. */
export const SAFE_TOP = 250
export const SAFE_BOTTOM = 250
/** The background sample used for contrast is the story ÷ this factor. */
export const SAMPLE_FACTOR = 10

const MAX_TEXT_W = 900
const BAR_W = 900
const BAR_H = 12
const KNOB_D = 30

export type Tone = 'light' | 'dark'

export interface StoryInput {
  title: string
  /** "Artist · Year" */
  meta: string
  cover: CanvasImageSource | null
  coverSize: { w: number; h: number } | null
  rating: number
  /** False hides the rating bar and score. */
  showRating: boolean
  /** Favourites to draw, already in order. Empty hides the section. */
  favourites: { no: string; title: string }[]
  showLabel: boolean
  font: FontId
  tone: 'auto' | Tone
  /** Album colours, best first. Empty until palette extraction exists. */
  palette: RGB[]
  /** Rating bar colour: as the text (white/black), from the album colours, or a chosen colour. */
  bar: { mode: 'text' | 'album' | 'custom'; custom: RGB }
  /** Corner radius (story px at a 720 px cover; half the size = circle) and glass effect. */
  coverLook: { radius: number; glass: 'off' | 'sheen' | 'frame'; strength: number }
}

// ---------- Text measuring ----------

let measurer: CanvasRenderingContext2D | null = null
function m(): CanvasRenderingContext2D {
  measurer ??= document.createElement('canvas').getContext('2d')!
  return measurer
}

const width = (text: string) => m().measureText(text).width

function ellipsize(text: string, maxW: number): string {
  if (width(text) <= maxW) return text
  let lo = 0
  let hi = text.length
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    if (width(text.slice(0, mid).trimEnd() + '…') <= maxW) lo = mid
    else hi = mid - 1
  }
  return text.slice(0, lo).trimEnd() + '…'
}

function wrap(text: string, maxW: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const next = line ? `${line} ${w}` : w
    if (line && width(next) > maxW) {
      lines.push(line)
      line = w
    } else line = next
  }
  if (line) lines.push(line)
  return lines
}

interface Fitted {
  size: number
  lines: string[]
}

/** Largest size (stepping down) at which the text fits; ellipsis at the smallest. */
function fitText(text: string, setFont: (px: number) => void, max: number, min: number, maxW: number, maxLines: number): Fitted {
  for (let size = max; size >= min; size -= 2) {
    setFont(size)
    const lines = wrap(text, maxW)
    if (lines.length <= maxLines && lines.every((l) => width(l) <= maxW)) return { size, lines }
  }
  setFont(min)
  const lines = wrap(text, maxW)
  const kept = lines.slice(0, maxLines)
  if (lines.length > maxLines) kept[maxLines - 1] = lines.slice(maxLines - 1).join(' ')
  return { size: min, lines: kept.map((l) => ellipsize(l, maxW)) }
}

// ---------- Layout ----------

interface Layout {
  cover: Rect
  title: { size: number; lines: string[]; top: number; lineH: number }
  meta: { size: number; text: string; top: number }
  /** Null when the rating is hidden. */
  bar: Rect | null
  score: null | { size: number; top: number; capH: number }
  favs: null | {
    labelTop: number | null
    rowsTop: number
    size: number
    rowH: number
    numW: number
    left: number
    blockW: number
    rows: { no: string; title: string }[]
  }
}

function computeLayout(input: StoryInput, spec: FontSpec): Layout {
  const ctx = m()
  const hasFavs = input.favourites.length > 0
  const hasRating = input.showRating

  // Title: up to 2 lines, shrink to fit, then ellipsis.
  const titleMax = Math.round(64 * spec.titleScale)
  const title = fitText(input.title, (px) => (ctx.font = cssFont(spec.title, px)), titleMax, Math.round(titleMax * 0.72), MAX_TEXT_W, 2)
  const titleLineH = title.size * 1.12

  const meta = fitText(input.meta, (px) => (ctx.font = cssFont(spec.meta, px)), 36, 28, MAX_TEXT_W, 1)

  const scoreSize = Math.round(160 * spec.scoreScale)
  ctx.font = cssFont(spec.score, scoreSize)
  const capH = ctx.measureText('0123456789').actualBoundingBoxAscent

  // Favourites: one shared size for all rows so they look like a list.
  let favs: Layout['favs'] = null
  const LABEL_H = 34
  const NUM_GAP = 22
  if (hasFavs) {
    ctx.font = cssFont(spec.track, 40)
    const numW = Math.max(...input.favourites.map((f) => width(f.no)))
    let size = 40
    for (; size > 32; size -= 2) {
      ctx.font = cssFont(spec.track, size)
      const w = Math.max(...input.favourites.map((f) => width(f.title)))
      if (w <= MAX_TEXT_W - numW * (size / 40) - NUM_GAP) break
    }
    ctx.font = cssFont(spec.track, size)
    const nw = Math.max(...input.favourites.map((f) => width(f.no)))
    const maxTitleW = MAX_TEXT_W - nw - NUM_GAP
    const rows = input.favourites.map((f) => ({ no: f.no, title: ellipsize(f.title, maxTitleW) }))
    const blockW = nw + NUM_GAP + Math.max(...rows.map((r) => width(r.title)))
    favs = {
      labelTop: input.showLabel ? 0 : null,
      rowsTop: 0,
      size,
      rowH: size * 1.45,
      numW: nw,
      left: (STORY_W - blockW) / 2,
      blockW,
      rows,
    }
  }

  // Vertical stack: [cover, title, meta, (bar, score), favs], centred in the safe area.
  const available = STORY_H - SAFE_TOP - SAFE_BOTTOM
  const base = {
    coverTitle: 60,
    titleMeta: 14,
    metaBar: 56,
    barScore: 44,
    scoreFavs: 64,
    labelRows: 14,
  }
  const titleH = title.lines.length * titleLineH
  const metaH = meta.size * 1.25
  const favH = favs ? (favs.labelTop !== null ? LABEL_H + base.labelRows : 0) + favs.rows.length * favs.rowH : 0
  const fixed = titleH + metaH + (hasRating ? KNOB_D + capH : 0) + favH
  const gapsBase = base.coverTitle + base.titleMeta + (hasRating ? base.metaBar + base.barScore : 0) + (favs ? base.scoreFavs : 0)

  // The cover gets bigger when there's less below it.
  let cover = hasFavs && hasRating ? 720 : 800
  let gapScale = 1
  let total = cover + fixed + gapsBase
  if (total > available) {
    // First make the cover smaller, then tighten the gaps.
    cover = Math.max(540, cover - (total - available))
    total = cover + fixed + gapsBase
    if (total > available) gapScale = Math.max(0.55, 1 - (total - available) / gapsBase)
  } else {
    // Spread out a little when there's room, so short stacks don't look cramped.
    gapScale = Math.min(1.3, 1 + (available - total) / gapsBase / 3)
  }
  const g = (n: number) => n * gapScale
  total = cover + fixed + gapsBase * gapScale

  let y = SAFE_TOP + Math.max(0, (available - total) / 2)
  const coverRect = { x: (STORY_W - cover) / 2, y, w: cover, h: cover }
  y += cover + g(base.coverTitle)
  const titleTop = y
  y += titleH + g(base.titleMeta)
  const metaTop = y
  y += metaH
  let bar: Layout['bar'] = null
  let score: Layout['score'] = null
  if (hasRating) {
    y += g(base.metaBar)
    bar = { x: (STORY_W - BAR_W) / 2, y: y + (KNOB_D - BAR_H) / 2, w: BAR_W, h: BAR_H }
    y += KNOB_D + g(base.barScore)
    score = { size: scoreSize, top: y, capH }
    y += capH
  }
  if (favs) {
    y += g(base.scoreFavs)
    if (favs.labelTop !== null) {
      favs.labelTop = y
      y += LABEL_H + base.labelRows
    }
    favs.rowsTop = y
  }

  return {
    cover: coverRect,
    title: { size: title.size, lines: title.lines, top: titleTop, lineH: titleLineH },
    meta: { size: meta.size, text: meta.lines[0] ?? '', top: metaTop },
    bar,
    score,
    favs,
  }
}

// ---------- Drawing ----------

function setShadow(ctx: CanvasRenderingContext2D, tone: Tone, scale: number) {
  // Shadow sizes aren't affected by the canvas transform, so scale them by hand.
  ctx.shadowColor = tone === 'light' ? 'rgba(0, 0, 0, 0.35)' : 'rgba(255, 255, 255, 0.28)'
  ctx.shadowBlur = 14 * scale
  ctx.shadowOffsetY = 2 * scale
}

function clearShadow(ctx: CanvasRenderingContext2D) {
  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0
  ctx.shadowOffsetY = 0
}

function dropShadow(ctx: CanvasRenderingContext2D, scale: number, size: number) {
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)'
  ctx.shadowBlur = 70 * scale * (size / 720)
  ctx.shadowOffsetY = 28 * scale * (size / 720)
}

function drawCover(ctx: CanvasRenderingContext2D, outer: Rect, input: StoryInput, scale: number, background: CanvasImageSource) {
  const look = input.coverLook
  const k = look.strength
  const radiusFor = (w: number) => Math.min(w / 2, look.radius * (w / 720))

  // Frosted glass frame: a pane of blurred background around the cover, which
  // sits inside it. The frame takes the cover's place in the layout.
  let r = outer
  if (look.glass === 'frame') {
    const pad = Math.round(outer.w * 0.045)
    const fr = radiusFor(outer.w) + (look.radius > 0 ? pad * 0.6 : 0)
    r = { x: outer.x + pad, y: outer.y + pad, w: outer.w - pad * 2, h: outer.h - pad * 2 }
    ctx.save()
    dropShadow(ctx, scale, outer.w)
    ctx.shadowColor = `rgba(0, 0, 0, ${0.3 * k + 0.1})`
    ctx.fillStyle = 'rgba(255, 255, 255, 0.01)'
    ctx.beginPath()
    ctx.roundRect(outer.x, outer.y, outer.w, outer.h, fr)
    ctx.fill()
    ctx.restore()
    // Blurred copy of the background behind the pane (filters ignore the transform, so scale by hand).
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(outer.x, outer.y, outer.w, outer.h, fr)
    ctx.clip()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.filter = `blur(${Math.max(1, 26 * scale)}px) saturate(1.3)`
    ctx.drawImage(background, 0, 0, ctx.canvas.width, ctx.canvas.height)
    ctx.filter = 'none'
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    // Milky tint, brighter at the top like light on glass.
    const tint = ctx.createLinearGradient(0, outer.y, 0, outer.y + outer.h)
    tint.addColorStop(0, `rgba(255, 255, 255, ${0.1 + 0.22 * k})`)
    tint.addColorStop(1, `rgba(255, 255, 255, ${0.04 + 0.1 * k})`)
    ctx.fillStyle = tint
    ctx.fillRect(outer.x, outer.y, outer.w, outer.h)
    ctx.restore()
    // Bright edge.
    ctx.save()
    const edge = ctx.createLinearGradient(outer.x, outer.y, outer.x + outer.w, outer.y + outer.h)
    edge.addColorStop(0, `rgba(255, 255, 255, ${0.35 + 0.45 * k})`)
    edge.addColorStop(1, `rgba(255, 255, 255, ${0.1 + 0.15 * k})`)
    ctx.strokeStyle = edge
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.roundRect(outer.x + 1.25, outer.y + 1.25, outer.w - 2.5, outer.h - 2.5, Math.max(0, fr - 1.25))
    ctx.stroke()
    ctx.restore()
  }

  const radius = radiusFor(r.w)
  ctx.save()
  if (look.glass === 'frame') {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.3)'
    ctx.shadowBlur = 24 * scale
    ctx.shadowOffsetY = 8 * scale
  } else dropShadow(ctx, scale, r.w)
  ctx.fillStyle = input.cover ? '#000' : 'rgba(255, 255, 255, 0.12)'
  ctx.beginPath()
  ctx.roundRect(r.x, r.y, r.w, r.h, radius)
  ctx.fill()
  ctx.restore()

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(r.x, r.y, r.w, r.h, radius)
  ctx.clip()
  if (input.cover && input.coverSize) {
    // Crop non-square images to the centre square.
    const { w, h } = input.coverSize
    const s = Math.min(w, h)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(input.cover, (w - s) / 2, (h - s) / 2, s, s, r.x, r.y, r.w, r.h)
  }

  // Glass sheen: a glossy highlight across the cover, like light on a jewel case.
  if (look.glass === 'sheen') {
    const g = ctx.createLinearGradient(r.x, r.y, r.x + r.w * 0.85, r.y + r.h)
    g.addColorStop(0, `rgba(255, 255, 255, ${0.42 * k})`)
    g.addColorStop(0.32, `rgba(255, 255, 255, ${0.12 * k})`)
    g.addColorStop(0.33, `rgba(255, 255, 255, ${0.02 * k})`)
    g.addColorStop(0.62, 'rgba(255, 255, 255, 0)')
    g.addColorStop(0.64, `rgba(255, 255, 255, ${0.08 * k})`)
    g.addColorStop(0.7, 'rgba(255, 255, 255, 0)')
    g.addColorStop(1, `rgba(0, 0, 0, ${0.22 * k})`)
    ctx.fillStyle = g
    ctx.fillRect(r.x, r.y, r.w, r.h)
  }
  ctx.restore()

  if (look.glass === 'sheen') {
    // Thin bright rim, strongest at the top left where the light hits.
    const rim = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h)
    rim.addColorStop(0, `rgba(255, 255, 255, ${0.75 * k})`)
    rim.addColorStop(0.5, `rgba(255, 255, 255, ${0.15 * k})`)
    rim.addColorStop(1, `rgba(255, 255, 255, ${0.35 * k})`)
    ctx.save()
    ctx.strokeStyle = rim
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.roundRect(r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3, Math.max(0, radius - 1.5))
    ctx.stroke()
    ctx.restore()
  }
}

/**
 * Draws the story onto `ctx`, whose canvas is STORY_W × STORY_H × `scale`.
 * `background` must already be rendered at the canvas size; `sample` is the
 * same background at story size ÷ SAMPLE_FACTOR, used for contrast.
 */
export function renderStory(
  ctx: CanvasRenderingContext2D,
  scale: number,
  input: StoryInput,
  background: CanvasImageSource,
  sample: ImageData,
) {
  const spec = FONTS[input.font]
  const L = computeLayout(input, spec)

  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  ctx.drawImage(background, 0, 0, ctx.canvas.width, ctx.canvas.height)
  ctx.setTransform(scale, 0, 0, scale, 0, 0)

  drawCover(ctx, L.cover, input, scale, background)

  const tone = (rect: Rect): Tone => (input.tone === 'auto' ? pickTone(sample, rect, SAMPLE_FACTOR) : input.tone)
  const colour = (t: Tone, a = 1) => rgbCss(t === 'light' ? LIGHT : DARK, a)
  const textRect = (top: number, h: number): Rect => ({ x: (STORY_W - MAX_TEXT_W) / 2, y: top, w: MAX_TEXT_W, h })

  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'

  // Title
  const titleTone = tone(textRect(L.title.top, L.title.lines.length * L.title.lineH))
  setShadow(ctx, titleTone, scale)
  ctx.fillStyle = colour(titleTone)
  ctx.font = cssFont(spec.title, L.title.size)
  L.title.lines.forEach((line, i) => {
    ctx.fillText(line, STORY_W / 2, L.title.top + L.title.lineH * i + L.title.size * 0.92)
  })

  // Artist · Year
  const metaTone = tone(textRect(L.meta.top, L.meta.size * 1.25))
  setShadow(ctx, metaTone, scale)
  ctx.fillStyle = colour(metaTone, 0.8)
  ctx.font = cssFont(spec.meta, L.meta.size)
  ctx.fillText(L.meta.text, STORY_W / 2, L.meta.top + L.meta.size * 0.95)

  // Rating bar and score (left out when the rating is hidden)
  const bar = L.bar
  const score = L.score
  if (bar && score) {
    const barArea = { x: bar.x, y: bar.y - KNOB_D / 2, w: bar.w, h: KNOB_D + bar.h }
    const barTone = tone(barArea)
    const toneColour = barTone === 'light' ? LIGHT : DARK
    const barColour =
      input.bar.mode === 'album'
        ? pickBarColour(input.palette, sample, barArea, SAMPLE_FACTOR, toneColour)
        : input.bar.mode === 'custom'
          ? input.bar.custom
          : toneColour
    const fillW = (bar.w * input.rating) / 100
    clearShadow(ctx)
    ctx.fillStyle = colour(barTone, 0.28)
    ctx.beginPath()
    ctx.roundRect(bar.x, bar.y, bar.w, bar.h, bar.h / 2)
    ctx.fill()
    if (fillW > 0) {
      ctx.fillStyle = rgbCss(barColour)
      ctx.beginPath()
      ctx.roundRect(bar.x, bar.y, Math.max(fillW, bar.h), bar.h, bar.h / 2)
      ctx.fill()
    }
    ctx.save()
    ctx.shadowColor = 'rgba(0, 0, 0, 0.3)'
    ctx.shadowBlur = 10 * scale
    ctx.shadowOffsetY = 2 * scale
    ctx.fillStyle = rgbCss(barColour)
    ctx.beginPath()
    ctx.arc(bar.x + fillW, bar.y + bar.h / 2, KNOB_D / 2, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    const scoreTone = tone(textRect(score.top, score.capH))
    setShadow(ctx, scoreTone, scale)
    ctx.fillStyle = colour(scoreTone)
    ctx.font = cssFont(spec.score, score.size)
    ctx.fillText(String(input.rating), STORY_W / 2, score.top + score.capH)
  }

  // Favourites
  const F = L.favs
  if (F) {
    const favTop = F.labelTop ?? F.rowsTop
    const favTone = tone(textRect(favTop, F.rowsTop - favTop + F.rows.length * F.rowH))
    setShadow(ctx, favTone, scale)

    if (F.labelTop !== null) {
      const spacing = 6
      ctx.font = cssFont(spec.label, 28)
      ctx.letterSpacing = `${spacing}px`
      ctx.fillStyle = colour(favTone, 0.7)
      // letterSpacing adds space after the last letter too; shift to re-centre.
      ctx.fillText('FAVOURITES', STORY_W / 2 + spacing / 2, F.labelTop + 28 * 0.85)
      ctx.letterSpacing = '0px'
    }

    ctx.font = cssFont(spec.track, F.size)
    F.rows.forEach((row, i) => {
      const baseline = F.rowsTop + F.rowH * i + F.size * 1.05
      ctx.textAlign = 'right'
      ctx.fillStyle = colour(favTone, 0.55)
      ctx.fillText(row.no, F.left + F.numW, baseline)
      ctx.textAlign = 'left'
      ctx.fillStyle = colour(favTone)
      ctx.fillText(row.title, F.left + F.numW + 22, baseline)
    })
    ctx.textAlign = 'center'
  }

  clearShadow(ctx)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
}
