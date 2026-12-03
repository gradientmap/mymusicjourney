// Shared control pieces: slider rows, lock buttons, segmented choices.
import type { ReactNode } from 'react'
import { useStore } from '../store'
import type { LockKey } from '../render/settings'
import { LockIcon, ResetIcon } from './Icons'

export function LockButton({ lock, label }: { lock: LockKey; label: string }) {
  const on = useStore((s) => !!s.locks[lock])
  const toggleLock = useStore((s) => s.toggleLock)
  return (
    <button
      type="button"
      className={`lock-btn${on ? ' locked' : ''}`}
      aria-pressed={on}
      aria-label={on ? `Unlock ${label} (Shuffle will change it)` : `Lock ${label} (Shuffle will keep it)`}
      title={on ? 'Locked: Shuffle keeps this' : 'Lock so Shuffle keeps this'}
      onClick={() => toggleLock(lock)}
    >
      <LockIcon open={!on} />
    </button>
  )
}

interface SliderProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (v: number) => void
  lock?: LockKey
  format?: (v: number) => string
  hint?: string
  /** The default value (in slider units). Adds a reset button. */
  reset?: number
}

export function Slider({ label, value, min, max, step = 1, onChange, lock, format, hint, reset }: SliderProps) {
  const show = (v: number) => (format ? format(v) : String(v))
  const atDefault = reset === undefined || Math.abs(value - reset) < step / 2
  return (
    <div className="slider-row">
      <div className="slider-head">
        <span>{label}</span>
        <span className="slider-value">{show(value)}</span>
        {reset !== undefined && (
          <button
            type="button"
            className="lock-btn reset-btn"
            disabled={atDefault}
            aria-label={`Reset ${label} to ${show(reset)}`}
            title={atDefault ? 'At default' : `Reset to default (${show(reset)})`}
            onClick={() => onChange(reset)}
          >
            <ResetIcon />
          </button>
        )}
        {lock && <LockButton lock={lock} label={label} />}
      </div>
      <input
        type="range"
        className="slider"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
      />
      {hint && <span className="hint">{hint}</span>}
    </div>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { id: T; label: string }[]
  value: T
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div className="segmented" role="group" aria-label={label} style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      {options.map((o) => (
        <button key={o.id} type="button" className={value === o.id ? 'seg-on' : ''} aria-pressed={value === o.id} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function SubHead({ children }: { children: ReactNode }) {
  return <div className="sub-head">{children}</div>
}

export const pct = (v: number) => `${Math.round(v * 100)}`
export const signedPct = (v: number) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}`
