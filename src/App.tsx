import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import UpdateBanner from './components/UpdateBanner'
import AlbumPanel from './components/AlbumPanel'
import StoryPreview from './components/StoryPreview'
import Section from './components/Section'
import TracksPanel from './components/TracksPanel'
import RatingPanel from './components/RatingPanel'
import TextPanel from './components/TextPanel'
import CoverPanel from './components/CoverPanel'
import BackgroundPanel from './components/BackgroundPanel'
import TexturesPanel from './components/TexturesPanel'
import Toolbar from './components/Toolbar'
import ExportPanel from './components/ExportPanel'
import HistoryPanel from './components/HistoryPanel'
import { loadRatings } from './ratings'
import { useStore } from './store'
import { usePaletteFromCover } from './usePaletteFromCover'
import { redo, undo } from './history'
import { loadPresets } from './presets'

/** Track slider drags (so the preview can draw at lower resolution) and undo shortcuts. */
function useGlobalInput() {
  useEffect(() => {
    const { setInteracting } = useStore.getState()
    const down = (e: PointerEvent) => {
      if (e.target instanceof HTMLInputElement && e.target.type === 'range') setInteracting(true)
    }
    const up = () => setInteracting(false)
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      const typing = el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !['range', 'checkbox', 'color'].includes(el.type))
      if (typing || !(e.ctrlKey || e.metaKey)) return
      const k = e.key.toLowerCase()
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault()
        undo()
      } else if ((k === 'z' && e.shiftKey) || k === 'y') {
        e.preventDefault()
        redo()
      }
    }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('pointerup', up, true)
    window.addEventListener('pointercancel', up, true)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('pointerup', up, true)
      window.removeEventListener('pointercancel', up, true)
      window.removeEventListener('keydown', key)
    }
  }, [])
}

export default function App() {
  usePaletteFromCover()
  useGlobalInput()
  useEffect(() => {
    void loadPresets()
    void loadRatings()
  }, [])

  const wide = useMediaQuery('(min-width: 900px)')

  return (
    <div className="app">
      <div className="preview-pane">
        <StoryPreview />
        <Toolbar />
      </div>
      {wide ? (
        <div className="controls">
          <Header />
          {GROUPS.map((g) => (
            <Section key={g.id} title={g.title}>
              <g.Panel />
            </Section>
          ))}
        </div>
      ) : (
        <TabbedControls />
      )}
      <UpdateBanner />
    </div>
  )
}

const GROUPS = [
  { id: 'album', title: 'Album', Panel: AlbumPanel },
  { id: 'rating', title: 'Rating', Panel: RatingPanel },
  { id: 'tracks', title: 'Tracks', Panel: TracksPanel },
  { id: 'cover', title: 'Cover', Panel: CoverPanel },
  { id: 'background', title: 'Background', Panel: BackgroundPanel },
  { id: 'textures', title: 'Textures', Panel: TexturesPanel },
  { id: 'text', title: 'Text', Panel: TextPanel },
  { id: 'export', title: 'Export', Panel: ExportPanel },
  { id: 'history', title: 'History', Panel: HistoryPanel },
] as const

type GroupId = (typeof GROUPS)[number]['id']

function Header() {
  return (
    <header className="app-header">
      <h1>Album Story Maker</h1>
      <span className="muted">Build {__BUILD_TIME__}</span>
    </header>
  )
}

const TAB_KEY = 'tab'
const savedTab = (): GroupId => {
  try {
    const t = localStorage.getItem(TAB_KEY)
    if (GROUPS.some((g) => g.id === t)) return t as GroupId
  } catch {
    // storage blocked: start on Album
  }
  return 'album'
}

/** Phones: one tab per group under the preview; only the open group is shown. */
function TabbedControls() {
  const [tab, setTab] = useState<GroupId>(savedTab)
  const bodyRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const group = GROUPS.find((g) => g.id === tab) ?? GROUPS[0]

  useEffect(() => {
    try {
      localStorage.setItem(TAB_KEY, tab)
    } catch {
      // not important
    }
    bodyRef.current?.scrollTo({ top: 0 })
    barRef.current?.querySelector('.tab-on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [tab])

  return (
    <div className="controls controls-tabs">
      <div className="tab-bar" role="tablist" aria-label="Controls" ref={barRef}>
        {GROUPS.map((g) => (
          <button
            key={g.id}
            role="tab"
            id={`tab-${g.id}`}
            aria-selected={g.id === tab}
            aria-controls="tab-panel"
            className={g.id === tab ? 'tab-on' : ''}
            onClick={() => setTab(g.id)}
          >
            {g.title}
          </button>
        ))}
      </div>
      <div className="tab-body" id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} ref={bodyRef}>
        {tab === 'album' && <Header />}
        <group.Panel />
      </div>
    </div>
  )
}

/** True while the media query matches; follows window resizes. */
function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = matchMedia(query)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => matchMedia(query).matches,
  )
}
