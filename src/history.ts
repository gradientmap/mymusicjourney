// Undo / redo for design changes (background, palette, text, rating,
// favourites). Quick bursts of changes, like dragging a slider, count as one step.
import { create } from 'zustand'
import { useStore } from './store'

const LIMIT = 20
const BURST_MS = 700

type S = ReturnType<typeof useStore.getState>
const KEYS = [
  'background',
  'palette',
  'font',
  'textTone',
  'barMode',
  'barColour',
  'coverRadius',
  'glass',
  'glassStrength',
  'rating',
  'showRating',
  'favourites',
  'showFavourites',
  'showFavouritesLabel',
] as const
type Snapshot = Pick<S, (typeof KEYS)[number]>

const snap = (s: S): Snapshot => Object.fromEntries(KEYS.map((k) => [k, s[k]])) as Snapshot
const same = (a: S, b: S) => KEYS.every((k) => a[k] === b[k])

const undoStack: Snapshot[] = []
const redoStack: Snapshot[] = []
let lastChange = 0
let paused = 0

/** Reactive counts for the Undo / Redo buttons. */
export const useHistory = create<{ canUndo: boolean; canRedo: boolean }>(() => ({ canUndo: false, canRedo: false }))
const publish = () => useHistory.setState({ canUndo: undoStack.length > 0, canRedo: redoStack.length > 0 })

/** Run a change that should not become an undo step (e.g. colours from a new cover). */
export function withoutHistory(fn: () => void) {
  paused++
  try {
    fn()
  } finally {
    paused--
  }
}

export function clearHistory() {
  undoStack.length = 0
  redoStack.length = 0
  publish()
}

useStore.subscribe((s, prev) => {
  if (s.album !== prev.album && s.album?.deezerId !== prev.album?.deezerId) {
    // A different album: old steps would refer to its tracks and colours.
    clearHistory()
    return
  }
  if (paused || same(s, prev)) return
  const now = Date.now()
  if (now - lastChange > BURST_MS) {
    undoStack.push(snap(prev))
    if (undoStack.length > LIMIT) undoStack.shift()
    redoStack.length = 0
    publish()
  }
  lastChange = now
})

function restore(from: Snapshot[], to: Snapshot[]) {
  const target = from.pop()
  if (!target) return
  to.push(snap(useStore.getState()))
  withoutHistory(() => useStore.setState(target))
  lastChange = 0 // the next edit starts a fresh step
  publish()
}

export const undo = () => restore(undoStack, redoStack)
export const redo = () => restore(redoStack, undoStack)
