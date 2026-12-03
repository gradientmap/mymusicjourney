import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { loadImage } from '../lib/imageCache'
import { ensureFonts } from '../render/fonts'
import { drawTempBackground } from '../render/background'
import { renderStory, SAFE_BOTTOM, SAFE_TOP, SAMPLE_FACTOR, STORY_H, STORY_W, type StoryInput } from '../render/story'
import { trackLabel } from './TracksPanel'
import { coverDropProps } from './CoverPicker'

const SAMPLE_W = STORY_W / SAMPLE_FACTOR
const SAMPLE_H = STORY_H / SAMPLE_FACTOR

export default function StoryPreview() {
  const album = useStore((s) => s.album)
  const cover = useStore((s) => s.cover)
  const favourites = useStore((s) => s.favourites)
  const showFavourites = useStore((s) => s.showFavourites)
  const showLabel = useStore((s) => s.showFavouritesLabel)
  const rating = useStore((s) => s.rating)
  const font = useStore((s) => s.font)
  const textTone = useStore((s) => s.textTone)
  const showSafeZone = useStore((s) => s.showSafeZone)

  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [frame, setFrame] = useState({ w: 0, h: 0 })
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [fontsLoaded, setFontsLoaded] = useState(0)

  // Fit a 9:16 frame inside the stage.
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      const h = Math.min(height, (width * STORY_H) / STORY_W)
      setFrame({ w: Math.floor((h * STORY_W) / STORY_H), h: Math.floor(h) })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Load the cover image for drawing.
  useEffect(() => {
    if (cover.status !== 'ready' || !cover.src) return setImg(null)
    let live = true
    loadImage(cover.src).then(
      (i) => live && setImg(i),
      () => live && setImg(null),
    )
    return () => {
      live = false
    }
  }, [cover.status, cover.src])

  const input = useMemo<StoryInput | null>(() => {
    if (!album) return null
    const byKey = new Map(album.tracks.map((t) => [t.key, t]))
    const multiDisc = album.tracks.some((t) => t.disc !== album.tracks[0]?.disc)
    const favs = showFavourites
      ? favourites.flatMap((k) => {
          const t = byKey.get(k)
          return t ? [{ no: trackLabel(t, multiDisc), title: t.title }] : []
        })
      : []
    return {
      title: album.title,
      meta: [album.artist, album.year].filter(Boolean).join(' · '),
      cover: img,
      coverSize: img ? { w: img.naturalWidth, h: img.naturalHeight } : null,
      rating,
      favourites: favs,
      showLabel,
      font,
      tone: textTone,
      palette: [],
    }
  }, [album, img, favourites, showFavourites, showLabel, rating, font, textTone])

  // Wait for the font files (and the character subsets this text needs).
  const allText = input ? [input.title, input.meta, ...input.favourites.map((f) => f.no + f.title), 'FAVOURITES0123456789'].join(' ') : ''
  useEffect(() => {
    let live = true
    ensureFonts(font, allText).then(() => live && setFontsLoaded((n) => n + 1))
    return () => {
      live = false
    }
  }, [font, allText])

  // Canvas pixel size: frame size × screen density, never above export size.
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
  const pxW = Math.min(STORY_W, Math.round(frame.w * dpr))
  const pxH = Math.round((pxW * STORY_H) / STORY_W)

  // Background and its small contrast sample only change with the cover or size.
  const bg = useMemo(() => {
    if (!pxW) return null
    const c = document.createElement('canvas')
    c.width = pxW
    c.height = pxH
    drawTempBackground(c.getContext('2d')!, pxW, pxH, img, img ? { w: img.naturalWidth, h: img.naturalHeight } : null)
    return c
  }, [img, pxW, pxH])

  const sample = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = SAMPLE_W
    c.height = SAMPLE_H
    const ctx = c.getContext('2d', { willReadFrequently: true })!
    drawTempBackground(ctx, SAMPLE_W, SAMPLE_H, img, img ? { w: img.naturalWidth, h: img.naturalHeight } : null)
    return ctx.getImageData(0, 0, SAMPLE_W, SAMPLE_H)
  }, [img])

  // Draw (at most once per frame).
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !bg || !pxW) return
    const id = requestAnimationFrame(() => {
      if (canvas.width !== pxW) canvas.width = pxW
      if (canvas.height !== pxH) canvas.height = pxH
      const ctx = canvas.getContext('2d')!
      if (input) renderStory(ctx, pxW / STORY_W, input, bg, sample)
      else {
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.drawImage(bg, 0, 0)
      }
    })
    return () => cancelAnimationFrame(id)
  }, [input, bg, sample, pxW, pxH, fontsLoaded])

  return (
    <div className="story-stage" ref={stageRef} {...coverDropProps()}>
      <div className="story-frame" style={{ width: frame.w, height: frame.h }}>
        <canvas ref={canvasRef} className="story-canvas" aria-label="Story preview" />
        {!album && <p className="story-empty">Search for an album to start.</p>}
        {showSafeZone && (
          <>
            <div className="safe-band safe-top" style={{ height: `${(SAFE_TOP / STORY_H) * 100}%` }}>
              <span>Instagram top bar</span>
            </div>
            <div className="safe-band safe-bottom" style={{ height: `${(SAFE_BOTTOM / STORY_H) * 100}%` }}>
              <span>Reply bar</span>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
