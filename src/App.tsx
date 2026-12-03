import { useEffect } from 'react'
import AlbumPanel from './components/AlbumPanel'
import StoryPreview from './components/StoryPreview'
import Section from './components/Section'
import TracksPanel from './components/TracksPanel'
import RatingPanel from './components/RatingPanel'
import TextPanel from './components/TextPanel'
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

  return (
    <div className="app">
      <div className="preview-pane">
        <StoryPreview />
        <Toolbar />
      </div>
      <div className="controls">
        <header className="app-header">
          <h1>Album Story Maker</h1>
          <span className="muted">Build {__BUILD_TIME__}</span>
        </header>
        <Section title="Album">
          <AlbumPanel />
        </Section>
        <Section title="Rating">
          <RatingPanel />
        </Section>
        <Section title="Tracks">
          <TracksPanel />
        </Section>
        <Section title="Background">
          <BackgroundPanel />
        </Section>
        <Section title="Textures">
          <TexturesPanel />
        </Section>
        <Section title="Text">
          <TextPanel />
        </Section>
        <Section title="Export">
          <ExportPanel />
        </Section>
        <Section title="History">
          <HistoryPanel />
        </Section>
      </div>
    </div>
  )
}
