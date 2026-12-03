// Rating history, kept on this device (IndexedDB). One entry per album: saving
// the same album again updates it. Cover images are never stored, only their
// web address (Deezer's terms don't allow keeping the images).
import { get, set } from 'idb-keyval'
import { create } from 'zustand'
import { DEFAULT_LOOK, MAX_COVER_RADIUS, useStore, type BarMode, type GlassStyle, type Swatch, type TextTone } from './store'
import { cancelPendingLoads, loadSavedCover } from './actions'
import { clearHistory, withoutHistory } from './history'
import { mergePresets, upgradeBackground, usePresets, type Preset } from './presets'
import type { AlbumInfo, CoverOrigin } from './types'
import type { BackgroundSettings } from './render/settings'
import { FONTS, type FontId } from './render/fonts'

export interface RatingEntry {
  /** "dz<deezer id>" for Deezer albums, "m:<artist>|<title>" for ones typed in by hand. */
  id: string
  savedAt: string
  album: AlbumInfo
  cover: { url: string | null; origin: CoverOrigin | null }
  rating: number
  /** Whether the bar and score are drawn on the story. */
  showRating: boolean
  favourites: string[]
  showFavourites: boolean
  showFavouritesLabel: boolean
  design: {
    background: BackgroundSettings
    palette: Swatch[]
    font: FontId
    textTone: TextTone
    barMode: BarMode
    barColour: string
    coverRadius: number
    glass: GlassStyle
    glassStrength: number
  }
}

const KEY = 'ratings'

export const useRatings = create<{ entries: RatingEntry[]; loaded: boolean }>(() => ({ entries: [], loaded: false }))

export function entryId(album: Pick<AlbumInfo, 'deezerId' | 'artist' | 'title'>): string {
  if (album.deezerId) return `dz${album.deezerId}`
  const norm = (t: string) => t.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ')
  return `m:${norm(album.artist)}|${norm(album.title)}`
}

export async function loadRatings() {
  try {
    const list = ((await get<RatingEntry[]>(KEY)) ?? []).map(clean).filter((e): e is RatingEntry => e !== null)
    useRatings.setState({ entries: list, loaded: true })
  } catch {
    useRatings.setState({ loaded: true }) // storage blocked (e.g. private window)
  }
}

async function save(entries: RatingEntry[]) {
  useRatings.setState({ entries })
  await set(KEY, entries)
}

let askedToPersist = false

/** Saves (or updates) the album that is open in the editor. */
export async function saveCurrent(): Promise<RatingEntry> {
  const s = useStore.getState()
  if (!s.album) throw new Error('Pick an album first.')
  // Ask once for storage the browser won't clear on its own.
  if (!askedToPersist) {
    askedToPersist = true
    void navigator.storage?.persist?.().catch(() => false)
  }
  const remote = s.cover.status === 'ready' && s.cover.origin !== 'file'
  const entry: RatingEntry = structuredClone({
    id: entryId(s.album),
    savedAt: new Date().toISOString(),
    album: s.album,
    cover: { url: remote ? s.cover.src : null, origin: s.cover.status === 'ready' ? s.cover.origin : null },
    rating: s.rating,
    showRating: s.showRating,
    favourites: s.favourites,
    showFavourites: s.showFavourites,
    showFavouritesLabel: s.showFavouritesLabel,
    design: {
      background: s.background,
      palette: s.palette,
      font: s.font,
      textTone: s.textTone,
      barMode: s.barMode,
      barColour: s.barColour,
      coverRadius: s.coverRadius,
      glass: s.glass,
      glassStrength: s.glassStrength,
    },
  })
  const rest = useRatings.getState().entries.filter((e) => e.id !== entry.id)
  try {
    await save([entry, ...rest])
  } catch {
    throw new Error('Couldn’t save on this device. Is the browser in private mode?')
  }
  return entry
}

export async function deleteRating(id: string) {
  await save(useRatings.getState().entries.filter((e) => e.id !== id)).catch(() => undefined)
}

/** Opens a saved rating in the editor, exactly as it was saved. */
export function reopenRating(e: RatingEntry) {
  cancelPendingLoads()
  const stamp = Date.now().toString(36)
  const palette = e.design.palette.map((sw, i) => ({ ...sw, id: `h${stamp}-${i}` }))
  const prevCover = useStore.getState().cover.status
  withoutHistory(() => {
    const s = useStore.getState()
    s.setAlbum(structuredClone(e.album))
    s.setAlbumLoad({ status: 'idle' })
    useStore.setState({
      favourites: [...e.favourites],
      showFavourites: e.showFavourites,
      showFavouritesLabel: e.showFavouritesLabel,
      rating: e.rating,
      showRating: e.showRating,
      font: e.design.font,
      textTone: e.design.textTone,
      barMode: e.design.barMode,
      barColour: e.design.barColour,
      coverRadius: e.design.coverRadius,
      glass: e.design.glass,
      glassStrength: e.design.glassStrength,
    })
    s.setBackground(structuredClone(e.design.background))
    if (palette.length) {
      useStore.setState({
        palette,
        // Keep these colours when the cover loads, unless there's no cover change to wait for.
        keepPaletteOnce: e.cover.url !== null || e.cover.origin === 'file' || prevCover !== 'none',
      })
    }
    if (e.cover.url && (e.cover.origin === 'deezer' || e.cover.origin === 'itunes')) {
      void loadSavedCover(e.cover.url, e.cover.origin, e.album)
    } else if (e.cover.origin === 'file') {
      s.setCover({
        status: 'failed',
        src: null,
        origin: null,
        message: 'This story used an image file from your device, which isn’t saved. Pick or drop it again.',
      })
    } else {
      s.setCover({ status: 'none', src: null, origin: null })
    }
  })
  clearHistory()
}

// ---------- Backup ----------

const APP = 'album-story-maker'

export function backupBlob(): { blob: Blob; name: string } {
  const data = {
    app: APP,
    version: 1,
    exportedAt: new Date().toISOString(),
    ratings: useRatings.getState().entries,
    presets: usePresets.getState().presets,
  }
  const day = new Date().toISOString().slice(0, 10)
  return { blob: new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }), name: `album-story-backup-${day}.json` }
}

export interface ImportResult {
  added: number
  updated: number
  kept: number
  presets: number
}

/** Merges a backup file into this device's history, matching on album. The newer save wins. */
export async function importBackup(file: File): Promise<ImportResult> {
  let data: { app?: string; ratings?: unknown[]; presets?: Preset[] }
  try {
    data = JSON.parse(await file.text())
  } catch {
    throw new Error('That file isn’t a backup from this app.')
  }
  if (data?.app !== APP || !Array.isArray(data.ratings)) throw new Error('That file isn’t a backup from this app.')

  const byId = new Map(useRatings.getState().entries.map((e) => [e.id, e]))
  const result: ImportResult = { added: 0, updated: 0, kept: 0, presets: 0 }
  for (const raw of data.ratings) {
    const e = clean(raw)
    if (!e) continue
    const have = byId.get(e.id)
    if (!have) result.added++
    else if (e.savedAt > have.savedAt) result.updated++
    else {
      result.kept++
      continue
    }
    byId.set(e.id, e)
  }
  const merged = [...byId.values()].sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1))
  try {
    await save(merged)
  } catch {
    throw new Error('Couldn’t save on this device. Is the browser in private mode?')
  }
  if (Array.isArray(data.presets)) result.presets = await mergePresets(data.presets)
  return result
}

const num = (v: unknown, fallback: number, lo: number, hi: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback

/** Checks one saved entry (from storage or a backup file) and fills in anything missing. */
function clean(raw: unknown): RatingEntry | null {
  const e = raw as Partial<RatingEntry> | null
  const a = e?.album
  if (!e || typeof e.id !== 'string' || !a || typeof a.title !== 'string' || typeof a.artist !== 'string') return null
  const d = (e.design ?? {}) as Partial<RatingEntry['design']>
  const palette = Array.isArray(d.palette)
    ? d.palette.filter((s) => s && typeof s.hex === 'string' && /^#[0-9a-f]{6}$/i.test(s.hex))
    : []
  return {
    id: e.id,
    savedAt: typeof e.savedAt === 'string' ? e.savedAt : new Date(0).toISOString(),
    album: {
      deezerId: typeof a.deezerId === 'number' ? a.deezerId : null,
      title: a.title,
      artist: a.artist,
      year: typeof a.year === 'string' ? a.year : '',
      tracks: Array.isArray(a.tracks) ? a.tracks.filter((t) => t && typeof t.key === 'string' && typeof t.title === 'string') : [],
    },
    cover: {
      url: typeof e.cover?.url === 'string' && /^https:\/\//.test(e.cover.url) ? e.cover.url : null,
      origin: e.cover?.origin === 'deezer' || e.cover?.origin === 'itunes' || e.cover?.origin === 'file' ? e.cover.origin : null,
    },
    rating: typeof e.rating === 'number' ? Math.round(Math.min(100, Math.max(0, e.rating))) : 0,
    showRating: e.showRating !== false,
    favourites: Array.isArray(e.favourites) ? e.favourites.filter((k) => typeof k === 'string').slice(0, 3) : [],
    showFavourites: e.showFavourites !== false,
    showFavouritesLabel: e.showFavouritesLabel !== false,
    design: {
      background: upgradeBackground(d.background ?? {}),
      palette: palette.map((s) => ({
        id: String(s.id ?? ''),
        hex: s.hex,
        extracted: typeof s.extracted === 'string' ? s.extracted : s.hex,
        coverage: typeof s.coverage === 'number' ? s.coverage : 0,
        enabled: s.enabled !== false,
        locked: !!s.locked,
      })),
      font: d.font && d.font in FONTS ? d.font : 'rubik',
      textTone: d.textTone === 'light' || d.textTone === 'dark' ? d.textTone : 'auto',
      // Saves from before the bar colour setting had an album-coloured bar.
      barMode: d.barMode === 'text' || d.barMode === 'album' || d.barMode === 'custom' ? d.barMode : 'album',
      barColour: typeof d.barColour === 'string' && /^#[0-9a-f]{6}$/i.test(d.barColour) ? d.barColour : DEFAULT_LOOK.barColour,
      // Saves from before the corner setting had 24 px corners.
      coverRadius: num(d.coverRadius, 24, 0, MAX_COVER_RADIUS),
      glass: d.glass === 'sheen' || d.glass === 'frame' ? d.glass : 'off',
      glassStrength: num(d.glassStrength, DEFAULT_LOOK.glassStrength, 0, 1),
    },
  }
}
