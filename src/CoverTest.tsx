// Build step 2: checks whether Deezer and iTunes cover images can be exported
// as a PNG in this browser. Temporary page; replaced by the editor later.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { getAlbum, searchAlbums } from './lib/deezer'
import { findItunesCover } from './lib/itunes'
import { failureText, loadExportSafeImage } from './lib/coverImage'

type Status =
  | { state: 'waiting' }
  | { state: 'running' }
  | { state: 'ok'; detail: string; src?: string }
  | { state: 'fail'; detail: string }

interface Row {
  query: string
  album: string
  search: Status
  deezer: Status
  itunes: Status
}

const SAMPLES = ['Daft Punk Discovery', 'Frank Ocean Blonde', 'Charli xcx brat']

const waiting: Status = { state: 'waiting' }
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e))

// One reused canvas for the export test, like the real app will do.
let exportCanvas: HTMLCanvasElement | null = null

/** Draws the image the way the export will and tries to make a PNG from it. */
async function exportTest(img: CanvasImageSource, w: number, h: number): Promise<Status> {
  exportCanvas ??= document.createElement('canvas')
  exportCanvas.width = 1080
  exportCanvas.height = 1080
  const ctx = exportCanvas.getContext('2d')
  if (!ctx) return { state: 'fail', detail: 'Canvas is not available' }
  ctx.clearRect(0, 0, 1080, 1080)
  ctx.drawImage(img, 0, 0, 1080, 1080)
  try {
    const blob = await new Promise<Blob | null>((res) => exportCanvas!.toBlob(res, 'image/png'))
    if (!blob) return { state: 'fail', detail: 'PNG export returned nothing' }
    return { state: 'ok', detail: `PNG export works (${w}×${h} source, ${Math.round(blob.size / 1024)} KB PNG)` }
  } catch (e) {
    return { state: 'fail', detail: `PNG export failed: ${errText(e)}` }
  }
}

async function testRemote(url: string): Promise<Status> {
  const t0 = performance.now()
  const res = await loadExportSafeImage(url, { diagnose: true })
  if (!res.ok) return { state: 'fail', detail: failureText[res.reason] }
  const out = await exportTest(res.img, res.img.naturalWidth, res.img.naturalHeight)
  const ms = Math.round(performance.now() - t0)
  return out.state === 'ok' ? { ...out, detail: `${out.detail}, ${ms} ms`, src: url } : out
}

function deviceName(): string {
  const ua = navigator.userAgent
  const os = /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : 'Other OS'
  const chrome = ua.match(/Chrome\/(\d+)/)
  const browser = /Edg\//.test(ua) ? 'Edge' : chrome ? `Chrome ${chrome[1]}` : 'Other browser'
  return `${browser} on ${os}`
}

function Mark({ s }: { s: Status }) {
  const icon = { waiting: '·', running: '…', ok: '✓', fail: '✗' }[s.state]
  return <span className={`mark mark-${s.state}`}>{icon}</span>
}

function Line({ label, s }: { label: string; s: Status }) {
  return (
    <div className="test-line">
      <Mark s={s} />
      <div>
        <div className="test-label">{label}</div>
        {'detail' in s && <div className="test-detail">{s.detail}</div>}
      </div>
      {s.state === 'ok' && s.src && <img className="test-thumb" src={s.src} crossOrigin="anonymous" alt="" />}
    </div>
  )
}

export default function CoverTest() {
  const [rows, setRows] = useState<Row[]>([])
  const [running, setRunning] = useState(false)
  const [custom, setCustom] = useState('')
  const [local, setLocal] = useState<Status>(waiting)
  const [copied, setCopied] = useState(false)
  const started = useRef(false)

  const update = (i: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)))

  async function runOne(i: number, query: string) {
    update(i, { search: { state: 'running' } })
    let artist: string, title: string, coverXl: string
    try {
      const hits = await searchAlbums(query, 5)
      if (!hits.length) {
        update(i, { search: { state: 'fail', detail: 'No albums found' } })
        return
      }
      const album = await getAlbum(hits[0].id)
      artist = album.artist.name
      title = album.title
      coverXl = album.cover_xl
      update(i, {
        album: `${artist} – ${title}`,
        search: { state: 'ok', detail: `Found, ${album.tracks.data.length} tracks` },
        deezer: { state: 'running' },
      })
    } catch (e) {
      update(i, { search: { state: 'fail', detail: errText(e) } })
      return
    }

    update(i, { deezer: await testRemote(coverXl) })

    update(i, { itunes: { state: 'running' } })
    try {
      const url = await findItunesCover(artist, title)
      update(i, { itunes: url ? await testRemote(url) : { state: 'fail', detail: 'Not found on iTunes' } })
    } catch (e) {
      update(i, { itunes: { state: 'fail', detail: `iTunes search failed: ${errText(e)}` } })
    }
  }

  async function run(queries: string[], append = false) {
    setRunning(true)
    setCopied(false)
    const base = append ? rows.length : 0
    const fresh = queries.map((q) => ({ query: q, album: q, search: waiting, deezer: waiting, itunes: waiting }))
    setRows((rs) => (append ? [...rs, ...fresh] : fresh))
    for (let k = 0; k < queries.length; k++) await runOne(base + k, queries[k])
    setRunning(false)
  }

  useEffect(() => {
    if (started.current) return
    started.current = true
    void run(SAMPLES)
  }, [])

  function onCustom(e: FormEvent) {
    e.preventDefault()
    const q = custom.trim()
    if (q && !running) void run([q], true)
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    setLocal({ state: 'running' })
    try {
      const bmp = await createImageBitmap(file)
      const out = await exportTest(bmp, bmp.width, bmp.height)
      bmp.close()
      setLocal(out)
    } catch (e) {
      setLocal({ state: 'fail', detail: `Could not read that file: ${errText(e)}` })
    }
  }

  const count = (key: 'deezer' | 'itunes') => {
    const done = rows.filter((r) => r[key].state === 'ok' || r[key].state === 'fail')
    return `${done.filter((r) => r[key].state === 'ok').length}/${done.length}`
  }

  const summary = [
    `Cover test, ${deviceName()}, ${__BUILD_TIME__}`,
    `Deezer export OK: ${count('deezer')}`,
    `iTunes export OK: ${count('itunes')}`,
    ...rows.map((r) => {
      const d = (s: Status) => (s.state === 'ok' ? 'OK' : 'detail' in s ? s.detail : s.state)
      return `- ${r.album}: search ${d(r.search)} | Deezer ${d(r.deezer)} | iTunes ${d(r.itunes)}`
    }),
    `Local file: ${local.state === 'ok' ? 'OK' : 'detail' in local ? local.detail : 'not tried'}`,
  ].join('\n')

  async function copy() {
    try {
      await navigator.clipboard.writeText(summary)
      setCopied(true)
    } catch {
      setCopied(false)
      window.prompt('Copy these results:', summary)
    }
  }

  return (
    <section className="cover-test">
      <header>
        <h2>Cover image test</h2>
        <p className="muted">{deviceName()}</p>
      </header>

      <div className="test-summary">
        <div>
          <strong>Deezer covers</strong> export OK: {count('deezer')}
        </div>
        <div>
          <strong>iTunes covers</strong> export OK: {count('itunes')}
        </div>
      </div>

      {rows.map((r, i) => (
        <article className="test-card" key={i}>
          <h3>{r.album}</h3>
          <Line label="Deezer search and album details" s={r.search} />
          <Line label="Deezer cover (cover_xl)" s={r.deezer} />
          <Line label="iTunes cover (backup)" s={r.itunes} />
        </article>
      ))}

      <form className="test-row" onSubmit={onCustom}>
        <input
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          placeholder="Try another album, e.g. Radiohead OK Computer"
          aria-label="Album to test"
        />
        <button type="submit" disabled={running || !custom.trim()}>
          Test
        </button>
      </form>

      <article className="test-card">
        <h3>Local image file (last fallback)</h3>
        <label className="file-btn">
          Pick an image…
          <input type="file" accept="image/*" onChange={(e) => onFile(e.target.files?.[0])} hidden />
        </label>
        {local.state !== 'waiting' && <Line label="Export from a picked file" s={local} />}
      </article>

      <div className="test-row">
        <button onClick={copy} disabled={running}>
          {copied ? 'Copied ✓' : 'Copy results'}
        </button>
        <button onClick={() => run(SAMPLES)} disabled={running}>
          Run again
        </button>
      </div>
      <p className="muted">Paste the copied results into the chat with Claude.</p>
    </section>
  )
}
