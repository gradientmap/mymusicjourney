import { useStore, type TextTone } from '../store'
import { FONTS, type FontId } from '../render/fonts'

const tones: { id: TextTone; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
]

export default function TextPanel() {
  const font = useStore((s) => s.font)
  const tone = useStore((s) => s.textTone)
  const { setFont, setTextTone } = useStore.getState()

  return (
    <div className="stack">
      <div className="field-label">Font</div>
      <div className="choice-row">
        {(Object.keys(FONTS) as FontId[]).map((id) => {
          const spec = FONTS[id]
          return (
            <button
              key={id}
              className={`choice${font === id ? ' choice-on' : ''}`}
              aria-pressed={font === id}
              onClick={() => setFont(id)}
              style={{ fontFamily: `"${spec.title.family}"`, fontWeight: spec.title.weight }}
            >
              {spec.name}
            </button>
          )
        })}
      </div>

      <div className="field-label">Text colour</div>
      <div className="segmented" role="group" aria-label="Text colour">
        {tones.map((t) => (
          <button key={t.id} className={tone === t.id ? 'seg-on' : ''} aria-pressed={tone === t.id} onClick={() => setTextTone(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      <p className="hint">Auto picks white or black for each line, whichever is easier to read on the background.</p>
    </div>
  )
}
