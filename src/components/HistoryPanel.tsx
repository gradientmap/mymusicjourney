// Saved ratings on this device: reopen, delete, and backup to move between devices.
import { useRef, useState } from 'react'
import { useStore } from '../store'
import { backupBlob, deleteRating, entryId, importBackup, reopenRating, useRatings, type RatingEntry } from '../ratings'
import { downloadFile } from '../exporter'
import { Segmented } from './Controls'

type Sort = 'newest' | 'score'

/** A small version of the cover for the list (Deezer and iTunes both put the size in the address). */
function thumb(url: string): string {
  return url.replace(/\/(\d{3,4})x\1(bb|-)/, '/120x120$2')
}

const dateText = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

export default function HistoryPanel() {
  const entries = useRatings((s) => s.entries)
  const loaded = useRatings((s) => s.loaded)
  const album = useStore((s) => s.album)
  const currentId = album ? entryId(album) : null
  const [sort, setSort] = useState<Sort>('newest')
  const [status, setStatus] = useState<{ error: boolean; text: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const list = [...entries].sort((a, b) =>
    sort === 'score' ? b.rating - a.rating || (a.savedAt < b.savedAt ? 1 : -1) : a.savedAt < b.savedAt ? 1 : -1,
  )

  const remove = (e: RatingEntry) => {
    if (window.confirm(`Delete your rating of “${e.album.title}” from this device?`)) void deleteRating(e.id)
  }

  const onImport = async (file: File | undefined) => {
    if (!file) return
    try {
      const r = await importBackup(file)
      const parts = [
        `${r.added} added`,
        r.updated ? `${r.updated} updated` : '',
        r.kept ? `${r.kept} already up to date` : '',
        r.presets ? `${r.presets} saved look${r.presets === 1 ? '' : 's'} added` : '',
      ].filter(Boolean)
      setStatus({ error: false, text: `Backup imported: ${parts.join(', ')}.` })
    } catch (e) {
      setStatus({ error: true, text: e instanceof Error ? e.message : 'That backup couldn’t be read.' })
    }
  }

  return (
    <div className="stack">
      {entries.length > 1 && (
        <Segmented
          label="Sort history"
          value={sort}
          options={[
            { id: 'newest', label: 'Newest' },
            { id: 'score', label: 'Highest score' },
          ]}
          onChange={setSort}
        />
      )}

      {loaded && entries.length === 0 && (
        <p className="hint">Nothing saved yet. A story is saved here automatically when you export it, or with “Save to history”.</p>
      )}

      {list.length > 0 && (
        <ul className="history-list">
          {list.map((e) => (
            <li key={e.id} className={e.id === currentId ? 'history-current' : ''}>
              <button className="history-open" onClick={() => reopenRating(e)} aria-label={`Open ${e.album.title} by ${e.album.artist}`}>
                {e.cover.url ? (
                  <img
                    className="history-thumb"
                    src={thumb(e.cover.url)}
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    // Offline (or a moved image): show the empty square instead of a broken icon.
                    onError={(ev) => (ev.currentTarget.style.visibility = 'hidden')}
                  />
                ) : (
                  <span className="history-thumb history-thumb-empty" aria-hidden="true" />
                )}
                <span className="history-text">
                  <span className="history-title">{e.album.title}</span>
                  <span className="hint">
                    {e.album.artist} · {dateText(e.savedAt)}
                  </span>
                </span>
                <span className="history-score">{e.rating}</span>
              </button>
              <button className="small-btn history-delete" onClick={() => remove(e)} aria-label={`Delete ${e.album.title}`}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="sub-head">Backup</div>
      <p className="hint">
        Your PC and your phone each keep their own history. To move ratings and saved looks across, export a backup on one device
        and import it on the other. Importing adds to what’s there; it never deletes anything.
      </p>
      <div className="export-row">
        <button
          className="small-btn"
          disabled={entries.length === 0}
          onClick={() => {
            downloadFile(backupBlob())
            setStatus({ error: false, text: 'Backup saved to your downloads.' })
          }}
        >
          Export backup
        </button>
        <button className="small-btn" onClick={() => fileRef.current?.click()}>
          Import backup
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            void onImport(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </div>
      {status && (
        <p className={`hint${status.error ? ' hint-error' : ''}`} role="status">
          {status.text}
        </p>
      )}
    </div>
  )
}
