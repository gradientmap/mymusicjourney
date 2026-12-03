// Under the preview: undo, redo, shuffle, safe zone.
import { useStore } from '../store'
import { redo, undo, useHistory } from '../history'
import { shuffleLook } from '../shuffle'
import { DiceIcon } from './Icons'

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
      <button onClick={shuffle} className="icon-text-btn" title="Random look; locked settings and the palette stay">
        <DiceIcon /> Shuffle look
      </button>
      <label className="toggle toggle-small">
        <input type="checkbox" checked={showSafeZone} onChange={(e) => setShowSafeZone(e.target.checked)} />
        Safe zone
      </label>
    </div>
  )
}
