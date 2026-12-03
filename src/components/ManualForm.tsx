import { useState, type FormEvent } from 'react'
import { useStore } from '../store'
import { cancelPendingLoads } from '../actions'
import type { Track } from '../types'

interface Props {
  /** 'new' starts a blank album; 'edit' changes the current one. */
  mode: 'new' | 'edit'
  onDone: () => void
}

export default function ManualForm({ mode, onDone }: Props) {
  const current = mode === 'edit' ? useStore.getState().album : null
  const [title, setTitle] = useState(current?.title ?? '')
  const [artist, setArtist] = useState(current?.artist ?? '')
  const [year, setYear] = useState(current?.year ?? '')
  const [tracks, setTracks] = useState(current?.tracks.map((t) => t.title).join('\n') ?? '')
  const [error, setError] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim() || !artist.trim()) return setError('Title and artist are needed.')
    if (year && !/^\d{4}$/.test(year.trim())) return setError('Year should be four digits, like 1997.')

    const lines = tracks
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
    const album = {
      deezerId: current?.deezerId ?? null,
      title: title.trim(),
      artist: artist.trim(),
      year: year.trim(),
      tracks: mergeTracks(current?.tracks ?? [], lines),
    }
    const s = useStore.getState()
    if (mode === 'edit') {
      s.editAlbum(album)
    } else {
      cancelPendingLoads()
      s.setAlbum(album)
      s.setAlbumLoad({ status: 'idle' })
      s.setCover({ status: 'none', src: null, origin: null })
    }
    onDone()
  }

  return (
    <form className="stack" onSubmit={submit}>
      <strong>{mode === 'edit' ? 'Edit album details' : 'Enter an album manually'}</strong>
      <label className="field">
        Title
        <input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus={mode === 'new'} />
      </label>
      <label className="field">
        Artist
        <input value={artist} onChange={(e) => setArtist(e.target.value)} />
      </label>
      <label className="field">
        Year <span className="hint">(optional)</span>
        <input value={year} onChange={(e) => setYear(e.target.value)} inputMode="numeric" maxLength={4} />
      </label>
      <label className="field">
        Tracks <span className="hint">(one per line, in order)</span>
        <textarea value={tracks} onChange={(e) => setTracks(e.target.value)} rows={8} />
      </label>
      {mode === 'new' && <p className="hint">After saving, use “Pick cover image” to add the cover.</p>}
      {error && <p className="hint hint-error">{error}</p>}
      <div className="button-row">
        <button type="submit" className="primary">
          {mode === 'edit' ? 'Save changes' : 'Use this album'}
        </button>
        <button type="button" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  )
}

/**
 * Turns edited lines back into tracks. Lines keep the disc and number of the
 * track that was in the same position, so multi-disc albums and chosen
 * favourites survive a rename. Extra lines continue the numbering.
 */
function mergeTracks(old: Track[], lines: string[]): Track[] {
  const last = old[old.length - 1]
  return lines.map((title, i) => {
    if (old[i]) return { ...old[i], title }
    const disc = last?.disc ?? 1
    const number = (last?.number ?? 0) + (i - old.length) + 1
    return { key: `${disc}-${number}`, disc, number, title }
  })
}
