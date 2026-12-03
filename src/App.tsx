import AlbumPanel from './components/AlbumPanel'
import StoryPreview from './components/StoryPreview'
import Section from './components/Section'
import TracksPanel from './components/TracksPanel'
import RatingPanel from './components/RatingPanel'
import TextPanel from './components/TextPanel'
import BackgroundPanel from './components/BackgroundPanel'
import { useStore } from './store'
import { usePaletteFromCover } from './usePaletteFromCover'

export default function App() {
  const showSafeZone = useStore((s) => s.showSafeZone)
  const setShowSafeZone = useStore((s) => s.setShowSafeZone)
  usePaletteFromCover()

  return (
    <div className="app">
      <div className="preview-pane">
        <StoryPreview />
        <label className="toggle toggle-small">
          <input type="checkbox" checked={showSafeZone} onChange={(e) => setShowSafeZone(e.target.checked)} />
          Show safe zone
        </label>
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
        <Section title="Text">
          <TextPanel />
        </Section>
      </div>
    </div>
  )
}
