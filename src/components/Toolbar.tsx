// Under the preview: undo, redo, reset, shuffle, safe zone.
import { useStore } from '../store'
import { redo, undo, useHistory } from '../history'
import { shuffleLook } from '../shuffle'
import { DiceIcon, ResetIcon } from './Icons'

export default function Toolbar() {
  const { canUndo, canRedo } = useHistory()
  const showSafeZone = useStore((s) => s.showSafeZone)
  const setShowSafeZone = useStore((s) => s.setShowSafeZone)

  const shuffle = () => {
    const s = useStore.getState()
    s.setBackground(shuffleLook(s.background, s.locks))
  }

  return (
    <div className="toolbar">
      <button onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo (Ctrl+Z)">
        ↶
      </button>
      <button onClick={redo} disabled={!canRedo} aria-label="Redo" title="Redo (Ctrl+Shift+Z)">
        ↷
      </button>
      <button
        onClick={() => useStore.getState().resetDesign()}
        className="toolbar-icon"
        aria-label="Reset all settings to default"
        title="Reset all settings to default (keeps the album, rating, tracks, saved looks and history; Undo brings them back)"
      >
        <ResetIcon />
      </button>
      <button onClick={shuffle} className="icon-text-btn" aria-label="Shuffle look" title="Random look; locked settings and the palette stay">
        <DiceIcon /> Shuffle<span className="wide-only"> look</span>
      </button>
      <label className="toggle toggle-small">
        <input type="checkbox" checked={showSafeZone} onChange={(e) => setShowSafeZone(e.target.checked)} />
        Safe zone
      </label>
    </div>
  )
}
