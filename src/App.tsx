// Placeholder shell for the early build steps. The real editor replaces this later.
import CoverTest from './CoverTest'

export default function App() {
  return (
    <main className="placeholder">
      <h1>Album Story Maker</h1>
      <p>Step 2 of 9: checking that album covers can be exported.</p>
      <p className="muted">Build {__BUILD_TIME__}</p>
      <CoverTest />
    </main>
  )
}
