// Style buttons with small live previews in the current colours.
import { useEffect, useRef } from 'react'
import { useStore } from '../store'
import { buildScene } from '../render/scene'
import { renderBackground } from '../render/background'
import { DEFAULT_TEXTURES, STYLES, type BackgroundStyle } from '../render/settings'
import { LockButton } from './Controls'

const TW = 54
const TH = 96

function Thumb({ style }: { style: BackgroundStyle }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const palette = useStore((s) => s.palette)
  const bg = useStore((s) => s.background)
  const interacting = useStore((s) => s.interacting)

  useEffect(() => {
    if (interacting) return // catch up when the slider is released
    const t = window.setTimeout(() => {
      const c = ref.current
      if (!c) return
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const w = Math.round(TW * dpr)
      const h = Math.round(TH * dpr)
      if (c.width !== w) c.width = w
      if (c.height !== h) c.height = h
      // Textures off, so the shapes of each style are easy to compare.
      renderBackground(c.getContext('2d')!, w, h, buildScene(palette, { ...bg, style, textures: DEFAULT_TEXTURES }))
    }, 120)
    return () => window.clearTimeout(t)
  }, [palette, bg, style, interacting])

  return <canvas ref={ref} className="style-thumb" style={{ width: TW, height: TH }} aria-hidden />
}

export default function StylePicker() {
  const current = useStore((s) => s.background.style)
  const setBackground = useStore((s) => s.setBackground)
  return (
    <div className="stack">
      <div className="fav-head">
        <span className="field-label">Style</span>
        <LockButton lock="style" label="style" />
      </div>
      <div className="style-grid">
        {STYLES.map((s) => (
          <button
            key={s.id}
            className={`style-btn${current === s.id ? ' style-on' : ''}`}
            aria-pressed={current === s.id}
            onClick={() => setBackground({ style: s.id })}
          >
            <Thumb style={s.id} />
            <span>{s.name}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
