// One card per texture. Any combination works with any style.
import type { ReactNode } from 'react'
import { useStore } from '../store'
import { DEFAULT_TEXTURES as DT, type TextureName } from '../render/settings'
import { LockButton, Segmented, Slider } from './Controls'

function Card({ name, title, children }: { name: TextureName; title: string; children: ReactNode }) {
  const on = useStore((s) => s.background.textures[name].on)
  const setTexture = useStore((s) => s.setTexture)
  return (
    <div className={`texture-card${on ? ' texture-on' : ''}`}>
      <div className="texture-head">
        <label className="toggle">
          <input type="checkbox" checked={on} onChange={(e) => setTexture(name, { on: e.target.checked })} />
          <strong>{title}</strong>
        </label>
        <LockButton lock={name} label={title} />
      </div>
      {on && <div className="stack">{children}</div>}
    </div>
  )
}

export default function TexturesPanel() {
  const t = useStore((s) => s.background.textures)
  const setTexture = useStore((s) => s.setTexture)

  return (
    <div className="stack">
      <Card name="grain" title="Grain">
        <Slider label="Amount" value={Math.round(t.grain.amount * 100)} min={0} max={100} onChange={(v) => setTexture('grain', { amount: v / 100 })} reset={DT.grain.amount * 100} />
        <Slider label="Size" value={t.grain.size} min={0.5} max={4} step={0.1} format={(v) => v.toFixed(1)} onChange={(v) => setTexture('grain', { size: v })} reset={DT.grain.size} />
        <Segmented
          label="Grain colour"
          value={t.grain.mono ? 'mono' : 'colour'}
          options={[
            { id: 'mono', label: 'Mono' },
            { id: 'colour', label: 'Colour' },
          ]}
          onChange={(v) => setTexture('grain', { mono: v === 'mono' })}
        />
        <Segmented
          label="Grain covers"
          value={t.grain.scope}
          options={[
            { id: 'background', label: 'Background only' },
            { id: 'story', label: 'Whole story' },
          ]}
          onChange={(v) => setTexture('grain', { scope: v })}
        />
      </Card>

      <Card name="halftone" title="Halftone">
        <Slider label="Dot size" value={t.halftone.cell} min={4} max={40} onChange={(v) => setTexture('halftone', { cell: v })} reset={DT.halftone.cell} />
        <Slider label="Angle" value={t.halftone.angle} min={0} max={90} format={(v) => `${v}°`} onChange={(v) => setTexture('halftone', { angle: v })} reset={DT.halftone.angle} />
        <Segmented
          label="Dot shape"
          value={t.halftone.shape}
          options={[
            { id: 'round', label: 'Round' },
            { id: 'square', label: 'Square' },
            { id: 'line', label: 'Lines' },
          ]}
          onChange={(v) => setTexture('halftone', { shape: v })}
        />
        <Segmented
          label="Halftone colours"
          value={t.halftone.mode}
          options={[
            { id: 'dark', label: 'Dark base' },
            { id: 'light', label: 'Light base' },
            { id: 'cmy', label: 'CMY dots' },
          ]}
          onChange={(v) => setTexture('halftone', { mode: v })}
        />
      </Card>

      <Card name="iridescence" title="Iridescence">
        <Slider
          label="Strength"
          value={Math.round(t.iridescence.strength * 100)}
          min={0}
          max={100}
          onChange={(v) => setTexture('iridescence', { strength: v / 100 })}
          reset={DT.iridescence.strength * 100}
          hint="Adds rainbow bands along colour edges. 0 keeps only the album colours."
        />
        <Slider
          label="Band frequency"
          value={t.iridescence.frequency}
          min={0.5}
          max={6}
          step={0.1}
          format={(v) => v.toFixed(1)}
          onChange={(v) => setTexture('iridescence', { frequency: v })}
          reset={DT.iridescence.frequency}
        />
        <Slider label="Hue shift" value={Math.round(t.iridescence.hueShift * 100)} min={0} max={100} onChange={(v) => setTexture('iridescence', { hueShift: v / 100 })} reset={DT.iridescence.hueShift * 100} />
      </Card>

      <Card name="blur" title="Blur">
        <Slider label="Amount" value={Math.round(t.blur.amount * 100)} min={0} max={100} onChange={(v) => setTexture('blur', { amount: v / 100 })} reset={DT.blur.amount * 100} />
      </Card>

      <Card name="vignette" title="Vignette">
        <Slider label="Strength" value={Math.round(t.vignette.strength * 100)} min={0} max={100} onChange={(v) => setTexture('vignette', { strength: v / 100 })} reset={DT.vignette.strength * 100} />
        <Slider label="Size" value={Math.round(t.vignette.size * 100)} min={0} max={100} onChange={(v) => setTexture('vignette', { size: v / 100 })} reset={DT.vignette.size * 100} />
      </Card>
    </div>
  )
}
