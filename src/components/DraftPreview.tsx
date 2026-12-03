// Simple HTML stand-in for the story while the real canvas renderer is built
// (step 4). Shows what has been picked so far.
import { useStore } from '../store'
import { coverDropProps } from './CoverPicker'
import { trackLabel } from './TracksPanel'

export default function DraftPreview() {
  const album = useStore((s) => s.album)
  const cover = useStore((s) => s.cover)
  const favourites = useStore((s) => s.favourites)
  const showFavourites = useStore((s) => s.showFavourites)
  const showLabel = useStore((s) => s.showFavouritesLabel)

  const byKey = new Map(album?.tracks.map((t) => [t.key, t]) ?? [])
  const multiDisc = !!album?.tracks.some((t) => t.disc !== album.tracks[0]?.disc)
  const favTracks = showFavourites ? favourites.map((k) => byKey.get(k)).filter((t) => !!t) : []

  return (
    <div className="draft" {...coverDropProps()}>
      {!album ? (
        <p className="draft-empty">Search for an album to start.</p>
      ) : (
        <div className="draft-inner">
          <div className="draft-cover">
            {cover.status === 'ready' && cover.src ? (
              <img src={cover.src} crossOrigin={cover.origin === 'file' ? undefined : 'anonymous'} alt="" />
            ) : (
              <span>{cover.status === 'loading' ? 'Loading cover…' : 'Drop an image here'}</span>
            )}
          </div>
          <div className="draft-title">{album.title}</div>
          <div className="draft-meta">
            {album.artist}
            {album.year ? ` · ${album.year}` : ''}
          </div>
          {favTracks.length > 0 && (
            <div className="draft-favs">
              {showLabel && <div className="draft-fav-label">Favourites</div>}
              {favTracks.map((t) => (
                <div key={t.key} className="draft-fav">
                  <span className="track-no">{trackLabel(t, multiDisc)}</span> {t.title}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="draft-note">Draft preview · the real story design arrives in step 4</div>
    </div>
  )
}
