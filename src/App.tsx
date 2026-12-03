// Placeholder screen for build step 1. It only proves the site deploys.
// The real editor replaces this in later steps.
export default function App() {
  return (
    <main className="placeholder">
      <div className="placeholder-story" aria-hidden="true" />
      <h1>Album Story Maker</h1>
      <p>Step 1 of 9: the site is live. The editor is coming next.</p>
      <p className="muted">Build {__BUILD_TIME__}</p>
    </main>
  )
}
