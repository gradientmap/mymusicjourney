import { useEffect, useMemo, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useStore } from '../store'
import { loadImage } from '../lib/imageCache'
import { ensureFonts } from '../render/fonts'
import { applyStoryGrain, renderBackground } from '../render/background'
import { buildScene, sceneRgb } from '../render/scene'
import { renderStory, SAFE_BOTTOM, SAFE_TOP, SAMPLE_FACTOR, STORY_H, STORY_W } from '../render/story'
import { buildStoryInput, storyText, type StoryState } from '../render/storyInput'
import { coverDropProps } from './CoverPicker'

const SAMPLE_W = STORY_W / SAMPLE_FACTOR
const SAMPLE_H = STORY_H / SAMPLE_FACTOR

export default function StoryPreview() {
  const story = useStore(
    useShallow(
      (s): StoryState => ({
        album: s.album,
        favourites: s.favourites,
        showFavourites: s.showFavourites,
        showFavouritesLabel: s.showFavouritesLabel,
        rating: s.rating,
        showRating: s.showRating,
        font: s.font,
        textTone: s.textTone,
        barMode: s.barMode,
        barColour: s.barColour,
        coverRadius: s.coverRadius,
        glass: s.glass,
        glassStrength: s.glassStrength,
      }),
    ),
  )
  const { album, font } = story
  const cover = useStore((s) => s.cover)
  const showSafeZone = useStore((s) => s.showSafeZone)
  const palette = useStore((s) => s.palette)
  const background = useStore((s) => s.background)
  const interacting = useStore((s) => s.interacting)

  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // Reused canvases (one each), so slider changes don't allocate new ones.
  const bgCanvas = useRef<HTMLCanvasElement>(null)
  const sampleCtx = useRef<CanvasRenderingContext2D>(null)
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

  const scene = useMemo(() => buildScene(palette, background), [palette, background])
  const paletteRgb = useMemo(() => sceneRgb(palette, background), [palette, background])

  const input = useMemo(() => buildStoryInput(story, img, paletteRgb), [story, img, paletteRgb])

  // Wait for the font files (and the character subsets this text needs).
  const allText = storyText(input)
  useEffect(() => {
    let live = true
    ensureFonts(font, allText).then(() => live && setFontsLoaded((n) => n + 1))
    return () => {
      live = false
    }
  }, [font, allText])

  // Canvas pixel size: frame size × screen density (at most 2×, which looks the
  // same on a small preview and halves the work on 3× phone screens), never
  // above export size. Half that while a slider is dragged, so changes stay smooth.
  const dpr = Math.min(2, window.devicePixelRatio || 1) * (interacting ? 0.5 : 1)
  const pxW = Math.min(STORY_W, Math.round(frame.w * dpr))
  const pxH = Math.round((pxW * STORY_H) / STORY_W)

  // The small background copy used to choose text colours. Always the same
  // size, so the preview and the export make the same choices.
  const sample = useMemo(() => {
    if (!sampleCtx.current) {
      const c = document.createElement('canvas')
      c.width = SAMPLE_W
      c.height = SAMPLE_H
      sampleCtx.current = c.getContext('2d', { willReadFrequently: true })!
    }
    renderBackground(sampleCtx.current, SAMPLE_W, SAMPLE_H, scene)
    return sampleCtx.current.getImageData(0, 0, SAMPLE_W, SAMPLE_H)
  }, [scene])

  // The background at preview size; only redrawn when the background changes.
  const bg = useMemo(() => {
    if (!pxW) return null
    bgCanvas.current ??= document.createElement('canvas')
    const c = bgCanvas.current
    if (c.width !== pxW) c.width = pxW
    if (c.height !== pxH) c.height = pxH
    renderBackground(c.getContext('2d')!, pxW, pxH, scene)
    return { canvas: c, scene } // new object each time, so the draw step reruns
  }, [scene, pxW, pxH])

  // Draw (at most once per frame).
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !bg) return
    const id = requestAnimationFrame(() => {
      if (canvas.width !== pxW) canvas.width = pxW
      if (canvas.height !== pxH) canvas.height = pxH
      const ctx = canvas.getContext('2d')!
      if (input) renderStory(ctx, pxW / STORY_W, input, bg.canvas, sample)
      else {
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.drawImage(bg.canvas, 0, 0)
      }
      applyStoryGrain(ctx, pxW, pxH, scene)
    })
    return () => cancelAnimationFrame(id)
  }, [input, bg, sample, pxW, pxH, fontsLoaded, scene])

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
