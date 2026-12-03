import { useState } from 'react'
import { useStore } from '../store'
import AlbumSearch from './AlbumSearch'
import ManualForm from './ManualForm'
import { ReplaceCoverButton } from './CoverPicker'
import { retryOnlineCover } from '../actions'

const originText = {
  deezer: 'Cover from Deezer',
  itunes: 'Cover from iTunes (Deezer cover was unavailable)',
  file: 'Cover from your device',
}

export default function AlbumPanel() {
  const album = useStore((s) => s.album)
  const albumLoad = useStore((s) => s.albumLoad)
  const cover = useStore((s) => s.cover)
  const [manual, setManual] = useState<'closed' | 'new' | 'edit'>('closed')

  if (manual !== 'closed') {
    return <ManualForm mode={manual} onDone={() => setManual('closed')} />
  }

  return (
    <div className="stack">
      <AlbumSearch />

      {albumLoad.status === 'loading' && <p className="hint">Loading album…</p>}
      {albumLoad.status === 'error' && <p className="hint hint-error">{albumLoad.message}</p>}

      {album && (
        <div className="album-card">
          <div className="album-card-cover">
            {cover.status === 'ready' && cover.src && (
              <img src={cover.src} crossOrigin={cover.origin === 'file' ? undefined : 'anonymous'} alt="" />
            )}
            {cover.status === 'loading' && <span className="hint">…</span>}
          </div>
          <div className="album-card-text">
            <strong>{album.title}</strong>
            <span>
              {album.artist}
              {album.year ? ` · ${album.year}` : ''}
            </span>
            <span className="hint">
              {cover.status === 'ready' && cover.origin ? originText[cover.origin] : ''}
              {cover.status === 'loading' ? 'Loading cover…' : ''}
              {cover.status === 'none' ? 'No cover yet' : ''}
            </span>
          </div>
        </div>
      )}

      {cover.message && <p className="hint hint-error">{cover.message}</p>}

      <div className="button-row">
        {album && <ReplaceCoverButton label={cover.status === 'ready' ? 'Replace cover' : 'Pick cover image'} />}
        {album && <button onClick={() => setManual('edit')}>Edit details</button>}
        {album && (cover.origin === 'file' || cover.status === 'failed') && (
          <button onClick={() => void retryOnlineCover()}>Use online cover</button>
        )}
        <button onClick={() => setManual('new')}>Enter album manually</button>
      </div>
    </div>
  )
}
