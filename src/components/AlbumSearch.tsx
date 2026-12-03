import { useEffect, useRef, useState } from 'react'
import { getAlbum, recordTypeName, searchAlbums, yearOf, type DeezerAlbumSummary } from '../lib/deezer'
import { friendlyError, openDeezerAlbum } from '../actions'

const DEBOUNCE_MS = 300
const YEAR_LOOKUPS_AT_ONCE = 3

type SearchState =
  | { status: 'idle' }
  | { status: 'searching' }
  | { status: 'done'; results: DeezerAlbumSummary[] }
  | { status: 'error'; message: string }

export default function AlbumSearch({ onPicked }: { onPicked?: () => void }) {
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState<SearchState>({ status: 'idle' })
  const [years, setYears] = useState<Record<number, string>>({})
  const [open, setOpen] = useState(false)
  const token = useRef(0)

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      token.current++
      setSearch({ status: 'idle' })
      return
    }
    const timer = window.setTimeout(async () => {
      const mine = ++token.current
      setSearch({ status: 'searching' })
      setOpen(true)
      try {
        const results = await searchAlbums(q)
        if (mine !== token.current) return
        setSearch({ status: 'done', results })
        void lookUpYears(results, mine)
      } catch (e) {
        if (mine !== token.current) return
        setSearch({ status: 'error', message: friendlyError(e) })
      }
    }, DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [query])

  // Search results have no release date, so fetch each album's details in the
  // background, a few at a time to stay well inside Deezer's rate limit.
  async function lookUpYears(results: DeezerAlbumSummary[], mine: number) {
    const queue = results.map((r) => r.id)
    const worker = async () => {
      while (queue.length && mine === token.current) {
        const id = queue.shift()!
        try {
          const album = await getAlbum(id)
          setYears((y) => ({ ...y, [id]: yearOf(album.release_date) }))
        } catch {
          // A missing year isn't worth an error message.
        }
      }
    }
    await Promise.all(Array.from({ length: YEAR_LOOKUPS_AT_ONCE }, worker))
  }

  function pick(r: DeezerAlbumSummary) {
    setOpen(false)
    void openDeezerAlbum(r.id)
    onPicked?.()
  }

  return (
    <div className="album-search">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => search.status !== 'idle' && setOpen(true)}
        placeholder="Search for an album or artist"
        aria-label="Search albums"
        enterKeyHint="search"
        autoComplete="off"
      />

      {open && search.status === 'searching' && <p className="hint">Searching…</p>}
      {open && search.status === 'error' && <p className="hint hint-error">{search.message}</p>}
      {open && search.status === 'done' && search.results.length === 0 && (
        <p className="hint">No albums found. Check the spelling, or enter the album manually.</p>
      )}

      {open && search.status === 'done' && search.results.length > 0 && (
        <ul className="results" aria-label="Search results">
          {search.results.map((r) => (
            <li key={r.id}>
              <button className="result" onClick={() => pick(r)}>
                <img src={r.cover_medium} alt="" loading="lazy" width={48} height={48} />
                <span className="result-text">
                  <span className="result-title">{r.title}</span>
                  <span className="result-meta">
                    {r.artist.name}
                    {years[r.id] ? ` · ${years[r.id]}` : ''}
                  </span>
                </span>
                <span className={`badge badge-${r.record_type}`}>{recordTypeName(r.record_type)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
