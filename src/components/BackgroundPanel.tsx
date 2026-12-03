import { useEffect, useState } from 'react'
import { useStore } from '../store'
import { MAX_SEED } from '../lib/random'
import { backgroundMode } from '../render/background'
import { DiceIcon, EyeIcon, LockIcon } from './Icons'

export default function BackgroundPanel() {
  const palette = useStore((s) => s.palette)
  const bg = useStore((s) => s.background)
  const { updateSwatch, moveSwatch, resetPalette, setBackground, newSeed } = useStore.getState()
  const [seedText, setSeedText] = useState(String(bg.seed))
  useEffect(() => setSeedText(String(bg.seed)), [bg.seed])

  const changed = palette.some((s, i) => s.hex !== s.extracted || !s.enabled || (i > 0 && palette[i - 1].coverage < s.coverage))

  return (
    <div className="stack">
      {backgroundMode() === '2d' && (
        <p className="hint hint-error">
          This browser can't run the full background engine (WebGL2), so a simpler version is shown. It still exports.
        </p>
      )}

      <div className="field-label">Style</div>
      <div className="choice-row">
        <button className="choice choice-on" aria-pressed>
          Mesh blobs
        </button>
      </div>
      <p className="hint">More styles arrive in the next step.</p>

      <div className="fav-head">
        <span className="field-label">Palette</span>
        <button className="small-btn" onClick={resetPalette} disabled={!changed}>
          Reset to cover
        </button>
      </div>
      <ul className="swatches">
        {palette.map((s, i) => (
          <li key={s.id} className={s.enabled ? '' : 'swatch-off'}>
            <label className="swatch" style={{ background: s.hex }} title="Change colour">
              <input type="color" value={s.hex} onChange={(e) => updateSwatch(s.id, { hex: e.target.value })} aria-label={`Colour ${i + 1}`} />
            </label>
            <span className="swatch-info">
              <span className="swatch-hex">{s.hex.toUpperCase()}</span>
              <span className="hint">{s.coverage ? `${Math.round(s.coverage * 100)}% of cover` : 'Added'}</span>
            </span>
            <button aria-label={`Move colour ${i + 1} up`} disabled={i === 0} onClick={() => moveSwatch(s.id, -1)}>
              ↑
            </button>
            <button aria-label={`Move colour ${i + 1} down`} disabled={i === palette.length - 1} onClick={() => moveSwatch(s.id, 1)}>
              ↓
            </button>
            <button
              aria-label={s.enabled ? `Turn off colour ${i + 1}` : `Turn on colour ${i + 1}`}
              aria-pressed={!s.enabled}
              onClick={() => updateSwatch(s.id, { enabled: !s.enabled })}
            >
              <EyeIcon off={!s.enabled} />
            </button>
            <button
              aria-label={s.locked ? `Unlock colour ${i + 1}` : `Lock colour ${i + 1}`}
              aria-pressed={s.locked}
              className={s.locked ? 'locked' : ''}
              onClick={() => updateSwatch(s.id, { locked: !s.locked })}
            >
              <LockIcon open={!s.locked} />
            </button>
          </li>
        ))}
      </ul>
      <p className="hint">The first colour is the base. Locked colours stay when you change album.</p>

      <label className="field">
        <span className="slider-head">
          Lift <span className="hint">{Math.round(bg.lift * 100)}</span>
        </span>
        <input
          type="range"
          className="slider"
          min={0}
          max={100}
          value={Math.round(bg.lift * 100)}
          onChange={(e) => setBackground({ lift: Number(e.target.value) / 100 })}
        />
        <span className="hint">Lightens the colours toward pastel.</span>
      </label>

      <div className="field-label">Seed</div>
      <div className="rating-row">
        <input
          type="number"
          className="seed-input"
          min={0}
          max={MAX_SEED}
          inputMode="numeric"
          value={seedText}
          onChange={(e) => {
            setSeedText(e.target.value)
            if (e.target.value !== '') setBackground({ seed: Number(e.target.value) })
          }}
          onBlur={() => setSeedText(String(bg.seed))}
          aria-label="Seed"
        />
        <button onClick={newSeed} className="icon-text-btn">
          <DiceIcon /> New seed
        </button>
      </div>
      <p className="hint">The seed decides where the shapes go. The same seed and settings always give the same background.</p>
    </div>
  )
}
