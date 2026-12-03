import { useEffect, useState } from 'react'
import { MAX_SWATCHES, useStore } from '../store'
import { MAX_SEED } from '../lib/random'
import { backgroundMode } from '../render/background'
import { DEFAULT_BACKGROUND, usesAngle, usesCentre } from '../render/settings'
import { addPreset, deletePreset, usePresets } from '../presets'
import { DiceIcon, EyeIcon, GripIcon, LockIcon, ResetIcon } from './Icons'
import { useDragReorder } from './useDragReorder'
import { LockButton, Slider, SubHead, pct, signedPct } from './Controls'
import StylePicker from './StylePicker'

function PaletteEditor() {
  const palette = useStore((s) => s.palette)
  const bg = useStore((s) => s.background)
  const { updateSwatch, moveSwatch, moveSwatchTo, resetPalette, setBackground } = useStore.getState()
  const { listRef, rowProps, dragging } = useDragReorder<HTMLUListElement>(moveSwatchTo)
  const changed = palette.some((s, i) => s.hex !== s.extracted || !s.enabled || (i > 0 && palette[i - 1].coverage < s.coverage))
  const enabledCount = palette.filter((s) => s.enabled).length

  return (
    <div className="stack">
      <div className="fav-head">
        <span className="field-label">Palette</span>
        <button className="small-btn" onClick={resetPalette} disabled={!changed}>
          Reset to cover
        </button>
      </div>
      <ul className={`swatches${dragging ? ' swatches-dragging' : ''}`} ref={listRef}>
        {palette.map((s, i) => {
          const used = s.enabled && palette.slice(0, i + 1).filter((x) => x.enabled).length <= bg.colourCount
          const row = rowProps(s.id, i)
          return (
            <li key={s.id} {...row} className={[used ? '' : 'swatch-off', row.className].join(' ').trim()}>
              <span className="swatch-grip" aria-hidden="true">
                <GripIcon />
              </span>
              <label className="swatch" style={{ background: s.hex }} title="Change colour">
                <input type="color" value={s.hex} onChange={(e) => updateSwatch(s.id, { hex: e.target.value })} aria-label={`Colour ${i + 1}`} />
              </label>
              <span className="swatch-info">
                <span className="swatch-hex">{s.hex.toUpperCase()}</span>
                <span className="hint">{s.coverage ? `${Math.round(s.coverage * 100)}% of cover` : 'Kept'}</span>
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
          )
        })}
      </ul>
      <p className="hint">
        Drag a colour to reorder it (on a phone, hold it first), or use the arrows. The first colour is the base. Locked colours
        stay when you change album.
      </p>
      <Slider
        label="Colours used"
        value={Math.min(bg.colourCount, Math.max(1, enabledCount))}
        min={1}
        max={Math.max(1, Math.min(MAX_SWATCHES, enabledCount))}
        onChange={(v) => setBackground({ colourCount: v === enabledCount ? MAX_SWATCHES : v })}
        lock="colourCount"
        reset={Math.max(1, Math.min(MAX_SWATCHES, enabledCount))}
        hint="Uses only the first colours in the list."
      />
      <Slider
        label="Lift"
        value={Math.round(bg.lift * 100)}
        min={0}
        max={100}
        onChange={(v) => setBackground({ lift: v / 100 })}
        lock="lift"
        reset={D.lift * 100}
        hint="Lightens the colours toward pastel."
      />
    </div>
  )
}

const D = DEFAULT_BACKGROUND
const ADJUST_KEYS = ['scale', 'rotation', 'warp', 'softness', 'contrast', 'saturation', 'brightness', 'angle', 'centreX', 'centreY'] as const

function Adjustments() {
  const bg = useStore((s) => s.background)
  const setBackground = useStore((s) => s.setBackground)
  // Count only the sliders this style shows.
  const shown = ADJUST_KEYS.filter((k) => (k === 'angle' ? usesAngle(bg.style) : k.startsWith('centre') ? usesCentre(bg.style) : true))
  const edited = shown.filter((k) => bg[k] !== D[k]).length
  const resetAll = () => setBackground(Object.fromEntries(ADJUST_KEYS.map((k) => [k, D[k]])))

  // Folded away by default: it's a long list.
  return (
    <details className="fold">
      <summary className="sub-head fold-head">
        <span>Adjust</span>
        {edited > 0 && <span className="fold-badge">{edited} changed</span>}
        <button
          type="button"
          className="lock-btn reset-btn fold-head-reset"
          disabled={ADJUST_KEYS.every((k) => bg[k] === D[k])}
          aria-label="Reset all adjustments"
          title="Reset all adjustments"
          onClick={(e) => {
            // Don't open or close the group.
            e.preventDefault()
            e.stopPropagation()
            resetAll()
          }}
        >
          <ResetIcon />
        </button>
      </summary>
      <div className="stack fold-body">
        <Slider label="Zoom" value={bg.scale} min={0.5} max={2} step={0.01} format={(v) => `${v.toFixed(2)}×`} onChange={(v) => setBackground({ scale: v })} lock="scale" reset={D.scale} />
        <Slider label="Rotation" value={bg.rotation} min={-180} max={180} format={(v) => `${v}°`} onChange={(v) => setBackground({ rotation: v })} lock="rotation" reset={D.rotation} />
        <Slider label="Warp" value={Math.round(bg.warp * 100)} min={0} max={100} onChange={(v) => setBackground({ warp: v / 100 })} lock="warp" reset={D.warp * 100} />
        <Slider label="Softness" value={Math.round(bg.softness * 100)} min={0} max={100} onChange={(v) => setBackground({ softness: v / 100 })} lock="softness" reset={D.softness * 100} />
        <Slider label="Contrast" value={Math.round(bg.contrast * 100)} min={-100} max={100} format={(v) => signedPct(v / 100)} onChange={(v) => setBackground({ contrast: v / 100 })} lock="contrast" reset={D.contrast * 100} />
        <Slider label="Saturation" value={Math.round(bg.saturation * 100)} min={-100} max={100} format={(v) => signedPct(v / 100)} onChange={(v) => setBackground({ saturation: v / 100 })} lock="saturation" reset={D.saturation * 100} />
        <Slider label="Brightness" value={Math.round(bg.brightness * 100)} min={-100} max={100} format={(v) => signedPct(v / 100)} onChange={(v) => setBackground({ brightness: v / 100 })} lock="brightness" reset={D.brightness * 100} />
        {usesAngle(bg.style) && (
          <Slider label="Angle" value={bg.angle} min={0} max={360} format={(v) => `${v}°`} onChange={(v) => setBackground({ angle: v })} lock="angle" reset={D.angle} />
        )}
        {usesCentre(bg.style) && (
          <>
            <Slider label="Centre across" value={Math.round(bg.centreX * 100)} min={0} max={100} format={(v) => pct(v / 100)} onChange={(v) => setBackground({ centreX: v / 100 })} lock="centre" reset={D.centreX * 100} />
            <Slider label="Centre down" value={Math.round(bg.centreY * 100)} min={0} max={100} format={(v) => pct(v / 100)} onChange={(v) => setBackground({ centreY: v / 100 })} reset={D.centreY * 100} />
          </>
        )}
        <button className="small-btn fold-reset" onClick={resetAll} disabled={ADJUST_KEYS.every((k) => bg[k] === D[k])}>
          Reset all adjustments
        </button>
      </div>
    </details>
  )
}

function SeedRow() {
  const seed = useStore((s) => s.background.seed)
  const { setBackground, newSeed } = useStore.getState()
  const [text, setText] = useState(String(seed))
  useEffect(() => setText(String(seed)), [seed])
  return (
    <div className="stack">
      <div className="fav-head">
        <span className="field-label">Seed</span>
        <LockButton lock="seed" label="seed" />
      </div>
      <div className="rating-row">
        <input
          type="number"
          className="seed-input"
          min={0}
          max={MAX_SEED}
          inputMode="numeric"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            if (e.target.value !== '') setBackground({ seed: Number(e.target.value) })
          }}
          onBlur={() => setText(String(seed))}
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

function Presets() {
  const presets = usePresets((s) => s.presets)
  const setBackground = useStore((s) => s.setBackground)
  const [name, setName] = useState('')
  return (
    <div className="stack">
      <p className="hint">Saves the style, seed, adjustments and textures (not the colours), so a preset works with any album.</p>
      <form
        className="rating-row"
        onSubmit={(e) => {
          e.preventDefault()
          void addPreset(name || `Preset ${presets.length + 1}`, useStore.getState().background)
          setName('')
        }}
      >
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name this look" aria-label="Preset name" maxLength={40} />
        <button type="submit" className="icon-text-btn">
          Save
        </button>
      </form>
      {presets.length > 0 && (
        <ul className="preset-list">
          {presets.map((p) => (
            <li key={p.id}>
              <span className="track-title">{p.name}</span>
              <button className="small-btn" onClick={() => setBackground(p.background)}>
                Apply
              </button>
              <button
                className="small-btn"
                aria-label={`Delete preset ${p.name}`}
                onClick={() => window.confirm(`Delete the preset “${p.name}”?`) && void deletePreset(p.id)}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function BackgroundPanel() {
  return (
    <div className="stack">
      {backgroundMode() === '2d' && (
        <p className="hint hint-error">
          This browser can't run the full background engine (WebGL2), so a simpler version is shown without grain, halftone,
          iridescence or blur. It still exports.
        </p>
      )}
      <StylePicker />
      <SubHead>Colours</SubHead>
      <PaletteEditor />
      <Adjustments />
      <SubHead>Seed</SubHead>
      <SeedRow />
      <SubHead>Saved looks</SubHead>
      <Presets />
    </div>
  )
}
