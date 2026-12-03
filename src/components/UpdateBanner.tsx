// Registers the offline helper (service worker) and offers a reload when a
// new version of the site has been published. Nothing reloads on its own, so
// a story being edited is never thrown away.
import { useEffect, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'

let updateSW: ((reload?: boolean) => Promise<void>) | null = null

export default function UpdateBanner() {
  const [needsRefresh, setNeedsRefresh] = useState(false)
  const [offlineReady, setOfflineReady] = useState(false)

  useEffect(() => {
    if (!('serviceWorker' in navigator) || updateSW) return
    updateSW = registerSW({
      onNeedRefresh: () => setNeedsRefresh(true),
      onOfflineReady: () => {
        setOfflineReady(true)
        setTimeout(() => setOfflineReady(false), 5000)
      },
      // Check for a new version every hour while the app stays open.
      onRegisteredSW: (_url, reg) => {
        if (reg) setInterval(() => void reg.update().catch(() => undefined), 60 * 60 * 1000)
      },
    })
  }, [])

  if (needsRefresh) {
    return (
      <div className="update-banner" role="status">
        <span>A new version is ready.</span>
        <button className="small-btn primary" onClick={() => void updateSW?.(true)}>
          Reload
        </button>
        <button className="small-btn" onClick={() => setNeedsRefresh(false)}>
          Later
        </button>
      </div>
    )
  }
  if (offlineReady) {
    return (
      <div className="update-banner" role="status">
        <span>The app now also opens without internet.</span>
      </div>
    )
  }
  return null
}
