import AlbumPanel from './components/AlbumPanel'
import DraftPreview from './components/DraftPreview'
import Section from './components/Section'
import TracksPanel from './components/TracksPanel'

export default function App() {
  return (
    <div className="app">
      <div className="preview-pane">
        <DraftPreview />
      </div>
      <div className="controls">
        <header className="app-header">
          <h1>Album Story Maker</h1>
          <span className="muted">Build {__BUILD_TIME__}</span>
        </header>
        <Section title="Album">
          <AlbumPanel />
        </Section>
        <Section title="Tracks">
          <TracksPanel />
        </Section>
      </div>
    </div>
  )
}
