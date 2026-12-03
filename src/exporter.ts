// Full-size export: draws the story at exactly 1080×1920 with the same code
// as the preview, then shares, downloads or copies the PNG.
import { useStore } from './store'
import { loadImage } from './lib/imageCache'
import { ensureFonts } from './render/fonts'
import { applyStoryGrain, renderBackground } from './render/background'
import { buildScene, sceneRgb } from './render/scene'
import { renderStory, SAMPLE_FACTOR, STORY_H, STORY_W } from './render/story'
import { buildStoryInput, storyText } from './render/storyInput'

// One of each, reused for every export, to save memory on the phone.
let storyCanvas: HTMLCanvasElement | null = null
let bgCanvas: HTMLCanvasElement | null = null
let sampleCtx: CanvasRenderingContext2D | null = null

function canvas(c: HTMLCanvasElement | null, w: number, h: number): HTMLCanvasElement {
  c ??= document.createElement('canvas')
  if (c.width !== w) c.width = w
  if (c.height !== h) c.height = h
  return c
}

export interface ExportResult {
  blob: Blob
  name: string
}

/** Renders the current design to a 1080×1920 PNG. */
export async function renderExport(): Promise<ExportResult> {
  const s = useStore.getState()
  if (!s.album) throw new Error('Pick an album first.')

  // Only a cover that passed the export-safety test is ever 'ready'.
  const cover = s.cover.status === 'ready' && s.cover.src ? await loadImage(s.cover.src) : null
  const scene = buildScene(s.palette, s.background)
  const input = buildStoryInput(s, cover, sceneRgb(s.palette, s.background))!
  await ensureFonts(input.font, storyText(input))

  // Same small sample as the preview uses, so text colours come out the same.
  const sw = STORY_W / SAMPLE_FACTOR
  const sh = STORY_H / SAMPLE_FACTOR
  sampleCtx ??= canvas(null, sw, sh).getContext('2d', { willReadFrequently: true })!
  renderBackground(sampleCtx, sw, sh, scene)
  const sample = sampleCtx.getImageData(0, 0, sw, sh)

  bgCanvas = canvas(bgCanvas, STORY_W, STORY_H)
  renderBackground(bgCanvas.getContext('2d')!, STORY_W, STORY_H, scene)

  storyCanvas = canvas(storyCanvas, STORY_W, STORY_H)
  const ctx = storyCanvas.getContext('2d')!
  renderStory(ctx, 1, input, bgCanvas, sample)
  applyStoryGrain(ctx, STORY_W, STORY_H, scene)

  const blob = await new Promise<Blob>((resolve, reject) => {
    try {
      storyCanvas!.toBlob((b) => (b ? resolve(b) : reject(new Error('The image could not be created.'))), 'image/png')
    } catch {
      // A cover without permission to be read back "taints" the canvas.
      reject(new Error('This cover can’t be exported. Use “Replace cover” to pick an image file instead.'))
    }
  })
  return { blob, name: fileName(s.album.artist, s.album.title, s.showRating ? s.rating : null) }
}

/** "artist-album-score.png" ("artist-album.png" with the rating hidden): lowercase, accents dropped, anything else unsafe → hyphens. */
export function fileName(artist: string, album: string, score: number | null): string {
  const slug = (t: string) =>
    t
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '')
  const parts = [slug(artist), slug(album), score === null ? '' : String(score)].filter(Boolean)
  return `${parts.join('-').slice(0, 120)}.png`
}

// ---------- Device abilities ----------

const probe = () => new File([new Uint8Array(1)], 'x.png', { type: 'image/png' })

/** Can this browser share image files (Android share sheet)? */
export function canShareFiles(): boolean {
  try {
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [probe()] })
  } catch {
    return false
  }
}

/** A touch phone or tablet (as opposed to a PC with a mouse). */
export const isTouchDevice = matchMedia('(hover: none) and (pointer: coarse)').matches

export const canCopyImage = typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write

// ---------- Actions ----------

export type ShareOutcome = 'shared' | 'cancelled' | 'needs-tap'

/** Opens the share sheet. 'needs-tap' means the browser wants a fresh tap first. */
export async function shareFile({ blob, name }: ExportResult): Promise<ShareOutcome> {
  const file = new File([blob], name, { type: 'image/png' })
  try {
    await navigator.share({ files: [file] })
    return 'shared'
  } catch (e) {
    const err = e as DOMException
    if (err.name === 'AbortError') return 'cancelled'
    // Rendering took long enough that the tap "expired".
    if (err.name === 'NotAllowedError') return 'needs-tap'
    throw new Error('Sharing didn’t work. Try “Download” instead.')
  }
}

export function downloadFile({ blob, name }: ExportResult) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

/** Copies the PNG to the clipboard. Takes the promise so the click still counts. */
export async function copyImage(pending: Promise<ExportResult>) {
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': pending.then((r) => r.blob) })])
}
