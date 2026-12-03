// Export: share sheet on the phone, download (and copy) on the PC.
import { useState } from 'react'
import { useStore } from '../store'
import {
  canCopyImage,
  canShareFiles,
  copyImage,
  downloadFile,
  isTouchDevice,
  renderExport,
  shareFile,
  type ExportResult,
} from '../exporter'
import { saveCurrent } from '../ratings'

type Status = { kind: 'ok' | 'error' | 'info'; text: string } | null

const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Please try again.')

export default function ExportPanel() {
  const album = useStore((s) => s.album)
  const coverLoading = useStore((s) => s.cover.status === 'loading')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<Status>(null)
  // A finished image waiting for a fresh tap before the share sheet may open.
  const [pending, setPending] = useState<ExportResult | null>(null)

  const useShare = isTouchDevice && canShareFiles()
  const disabled = !album || coverLoading || busy

  // Every export is also saved to history. A failed history save doesn't spoil the export.
  const remember = async () => {
    try {
      await saveCurrent()
      return ' Saved to your history.'
    } catch {
      return ' (It couldn’t be saved to your history on this device.)'
    }
  }

  const run = async (job: () => Promise<void>) => {
    setBusy(true)
    setPending(null)
    setStatus({ kind: 'info', text: 'Making your image…' })
    try {
      await job()
    } catch (e) {
      setStatus({ kind: 'error', text: message(e) })
    } finally {
      setBusy(false)
    }
  }

  const share = (ready?: ExportResult) =>
    run(async () => {
      const r = ready ?? (await renderExport())
      const outcome = await shareFile(r)
      if (outcome === 'shared') setStatus({ kind: 'ok', text: 'Shared.' + (await remember()) })
      else if (outcome === 'cancelled') setStatus({ kind: 'info', text: 'Sharing cancelled.' })
      else {
        setPending(r)
        setStatus({ kind: 'info', text: 'Your image is ready. Tap “Share now” to open the share sheet.' })
      }
    })

  const download = () =>
    run(async () => {
      const r = await renderExport()
      downloadFile(r)
      setStatus({ kind: 'ok', text: `Saved ${r.name} to your downloads.` + (await remember()) })
    })

  const copy = () =>
    run(async () => {
      await copyImage(renderExport())
      setStatus({ kind: 'ok', text: 'Copied. Paste it wherever you like.' + (await remember()) })
    })

  const saveOnly = async () => {
    try {
      await saveCurrent()
      setStatus({ kind: 'ok', text: 'Saved to your history.' })
    } catch (e) {
      setStatus({ kind: 'error', text: message(e) })
    }
  }

  return (
    <div className="stack">
      {pending ? (
        <button className="primary export-main" onClick={() => share(pending)}>
          Share now
        </button>
      ) : useShare ? (
        <button className="primary export-main" onClick={() => share()} disabled={disabled}>
          {busy ? 'Working…' : 'Share or save'}
        </button>
      ) : (
        <button className="primary export-main" onClick={download} disabled={disabled}>
          {busy ? 'Working…' : 'Download PNG'}
        </button>
      )}

      <div className="export-row">
        {useShare && (
          <button className="small-btn" onClick={download} disabled={disabled}>
            Download instead
          </button>
        )}
        {!isTouchDevice && canCopyImage && (
          <button className="small-btn" onClick={copy} disabled={disabled}>
            Copy image
          </button>
        )}
        <button className="small-btn" onClick={saveOnly} disabled={!album || busy}>
          Save to history
        </button>
      </div>

      {status && (
        <p className={`hint${status.kind === 'error' ? ' hint-error' : ''}`} role="status">
          {status.text}
        </p>
      )}
      <p className="hint">
        {!album
          ? 'Pick an album first.'
          : useShare
            ? 'Opens the share sheet: pick Instagram to post it, or Photos or Files to keep it. “Download instead” saves it to your Downloads folder.'
            : 'A 1080 × 1920 PNG, exactly what the preview shows (without the safe-zone guide).'}
      </p>
    </div>
  )
}
