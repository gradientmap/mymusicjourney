// How the album cover looks on the story: corner rounding and a glass effect.
import { DEFAULT_LOOK, MAX_COVER_RADIUS, useStore, type GlassStyle } from '../store'
import { Segmented, Slider, pct } from './Controls'

const glassOptions: { id: GlassStyle; label: string }[] = [
  { id: 'off', label: 'Off' },
  { id: 'sheen', label: 'Sheen' },
  { id: 'frame', label: 'Frosted' },
]

const glassHints: Record<GlassStyle, string> = {
  off: 'A plain cover with a soft shadow.',
  sheen: 'A glossy highlight and bright rim, like light on a CD case.',
  frame: 'The cover sits on a pane of frosted glass that blurs the background behind it.',
}

export default function CoverPanel() {
  const radius = useStore((s) => s.coverRadius)
  const glass = useStore((s) => s.glass)
  const strength = useStore((s) => s.glassStrength)
  const { setCoverLook } = useStore.getState()

  return (
    <div className="stack">
      <Slider
        label="Corner rounding"
        value={radius}
        min={0}
        max={MAX_COVER_RADIUS}
        step={2}
        onChange={(v) => setCoverLook({ coverRadius: v })}
        format={(v) => (v >= MAX_COVER_RADIUS ? 'Circle' : v === 0 ? 'Square' : String(v))}
        reset={DEFAULT_LOOK.coverRadius}
      />

      <div className="field-label">Glass effect</div>
      <Segmented label="Glass effect" options={glassOptions} value={glass} onChange={(g) => setCoverLook({ glass: g })} />
      {glass !== 'off' && (
        <Slider
          label="Glass strength"
          value={strength}
          min={0}
          max={1}
          step={0.01}
          onChange={(v) => setCoverLook({ glassStrength: v })}
          format={pct}
          reset={DEFAULT_LOOK.glassStrength}
        />
      )}
      <p className="hint">{glassHints[glass]}</p>
    </div>
  )
}
