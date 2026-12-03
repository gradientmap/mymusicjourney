import { useEffect, useState } from 'react'
import { useStore, type BarMode } from '../store'
import { Segmented } from './Controls'

const barModes: { id: BarMode; label: string }[] = [
  { id: 'text', label: 'Text colour' },
  { id: 'album', label: 'Album' },
  { id: 'custom', label: 'Custom' },
]

const barHints: Record<BarMode, string> = {
  text: 'White or black, the same as the text (follows the Text colour setting).',
  album: 'The album colour that stands out most against the background.',
  custom: 'Pick any colour, or tap one of the album colours to start from.',
}

export default function RatingPanel() {
  const rating = useStore((s) => s.rating)
  const barMode = useStore((s) => s.barMode)
  const barColour = useStore((s) => s.barColour)
  const palette = useStore((s) => s.palette)
  const showRating = useStore((s) => s.showRating)
  const { setRating, setBarMode, setBarColour, setShowRating } = useStore.getState()
  // The number box keeps its own text while typing, so it can be briefly empty.
  const [text, setText] = useState(String(rating))
  useEffect(() => setText(String(rating)), [rating])

  return (
    <div className="stack">
      <label className="toggle">
        <input type="checkbox" checked={showRating} onChange={(e) => setShowRating(e.target.checked)} />
        Show rating on the story
      </label>
      {!showRating && <p className="hint">The bar and score are hidden. Your rating is still saved in History.</p>}

      <div className="rating-row">
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={rating}
          onChange={(e) => setRating(Number(e.target.value))}
          aria-label="Rating"
          className="slider"
        />
        <input
          type="number"
          min={0}
          max={100}
          inputMode="numeric"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            if (e.target.value !== '') setRating(Number(e.target.value))
          }}
          onBlur={() => setText(String(rating))}
          aria-label="Rating number"
          className="rating-number"
        />
      </div>

      {showRating && (
        <>
          <div className="field-label">Bar colour</div>
          <Segmented label="Bar colour" options={barModes} value={barMode} onChange={setBarMode} />
          {barMode === 'custom' && (
            <div className="bar-custom">
              <label className="swatch" style={{ background: barColour }} title="Choose colour">
                <input type="color" value={barColour} onChange={(e) => setBarColour(e.target.value)} aria-label="Custom bar colour" />
              </label>
              <span className="swatch-hex">{barColour.toUpperCase()}</span>
              <div className="bar-quick" role="group" aria-label="Album colours">
                {palette.map((s, i) => (
                  <button
                    key={s.id}
                    type="button"
                    className="bar-chip"
                    style={{ background: s.hex }}
                    aria-label={`Use album colour ${i + 1} (${s.hex})`}
                    title={s.hex.toUpperCase()}
                    onClick={() => setBarColour(s.hex)}
                  />
                ))}
              </div>
            </div>
          )}
          <p className="hint">{barHints[barMode]}</p>
        </>
      )}
    </div>
  )
}
