import { MAX_FAVOURITES, useStore } from '../store'
import type { Track } from '../types'

export default function TracksPanel() {
  const album = useStore((s) => s.album)
  const favourites = useStore((s) => s.favourites)
  const showFavourites = useStore((s) => s.showFavourites)
  const showLabel = useStore((s) => s.showFavouritesLabel)
  const { toggleFavourite, moveFavourite, setShowFavourites, setShowFavouritesLabel } = useStore.getState()

  if (!album) return <p className="hint">Pick an album first.</p>

  const byKey = new Map(album.tracks.map((t) => [t.key, t]))
  const multiDisc = album.tracks.some((t) => t.disc !== album.tracks[0]?.disc)
  const full = favourites.length >= MAX_FAVOURITES

  // Group by disc for display.
  const discs: [number, Track[]][] = []
  for (const t of album.tracks) {
    const last = discs[discs.length - 1]
    if (last && last[0] === t.disc) last[1].push(t)
    else discs.push([t.disc, [t]])
  }

  return (
    <div className="stack">
      <label className="toggle">
        <input type="checkbox" checked={showFavourites} onChange={(e) => setShowFavourites(e.target.checked)} />
        Show favourite tracks on the story
      </label>

      {showFavourites && (
        <>
          <label className="toggle">
            <input type="checkbox" checked={showLabel} onChange={(e) => setShowFavouritesLabel(e.target.checked)} />
            Show the “Favourites” label
          </label>

          <div className="fav-head">
            <strong>Favourites</strong>
            <span className={`counter${full ? ' counter-full' : ''}`}>
              {favourites.length}/{MAX_FAVOURITES}
            </span>
          </div>

          {favourites.length > 0 ? (
            <ol className="fav-list">
              {favourites.map((key, i) => {
                const t = byKey.get(key)
                if (!t) return null
                return (
                  <li key={key}>
                    <span className="track-no">{trackLabel(t, multiDisc)}</span>
                    <span className="track-title">{t.title}</span>
                    <button aria-label={`Move ${t.title} up`} disabled={i === 0} onClick={() => moveFavourite(key, -1)}>
                      ↑
                    </button>
                    <button
                      aria-label={`Move ${t.title} down`}
                      disabled={i === favourites.length - 1}
                      onClick={() => moveFavourite(key, 1)}
                    >
                      ↓
                    </button>
                    <button aria-label={`Remove ${t.title}`} onClick={() => toggleFavourite(key)}>
                      ✕
                    </button>
                  </li>
                )
              })}
            </ol>
          ) : (
            <p className="hint">Tick up to {MAX_FAVOURITES} tracks below.</p>
          )}

          {album.tracks.length === 0 && <p className="hint">This album has no tracklist. Add tracks with Edit details.</p>}

          {discs.map(([disc, tracks]) => (
            <div key={disc} className="tracklist">
              {multiDisc && <div className="disc-head">Disc {disc}</div>}
              {tracks.map((t) => {
                const on = favourites.includes(t.key)
                return (
                  <label key={t.key} className={`track${!on && full ? ' track-disabled' : ''}`}>
                    <input type="checkbox" checked={on} disabled={!on && full} onChange={() => toggleFavourite(t.key)} />
                    <span className="track-no">{t.number}</span>
                    <span className="track-title">{t.title}</span>
                  </label>
                )
              })}
            </div>
          ))}
        </>
      )}
    </div>
  )
}

/** "7", or "2·7" for disc 2 track 7 on multi-disc albums. */
export function trackLabel(t: Track, multiDisc: boolean) {
  return multiDisc ? `${t.disc}·${t.number}` : String(t.number)
}
