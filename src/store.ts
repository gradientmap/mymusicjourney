// The app's single store. Everything the story needs lives here so it can later
// be saved to history as one JSON object.
import { create } from 'zustand'
import type { AlbumInfo, CoverState, LoadState } from './types'
import type { FontId } from './render/fonts'
import { DEFAULT_PALETTE, type ExtractedColour } from './lib/palette'
import { MAX_SEED, randomSeed } from './lib/random'

export const MAX_FAVOURITES = 3
export const MAX_SWATCHES = 8

export type TextTone = 'auto' | 'light' | 'dark'

export interface Swatch {
  id: string
  /** The colour in use (may be changed by the user). */
  hex: string
  /** The colour as extracted from the cover, for "reset". */
  extracted: string
  /** Share of the cover, 0–1 (0 for colours the user added). */
  coverage: number
  enabled: boolean
  /** Locked swatches survive a new cover (and, later, shuffles). */
  locked: boolean
}

export type BackgroundStyle = 'mesh'

export interface BackgroundSettings {
  style: BackgroundStyle
  seed: number
  /** 0–1, moves palette colours toward pastel. */
  lift: number
}

let swatchCounter = 0
const toSwatches = (colours: ExtractedColour[]): Swatch[] =>
  colours.map((c) => ({
    id: `sw${++swatchCounter}`,
    hex: c.hex,
    extracted: c.hex,
    coverage: c.coverage,
    enabled: true,
    locked: false,
  }))

const noCover: CoverState = { status: 'none', src: null, origin: null }

interface State {
  album: AlbumInfo | null
  albumLoad: LoadState
  cover: CoverState
  /** Track keys, in the order they appear on the story. */
  favourites: string[]
  showFavourites: boolean
  showFavouritesLabel: boolean
  rating: number
  font: FontId
  textTone: TextTone
  /** Editor only, never exported. */
  showSafeZone: boolean
  palette: Swatch[]
  background: BackgroundSettings

  /** New colours from a cover. Locked swatches keep their place. */
  setExtractedPalette: (colours: ExtractedColour[]) => void
  updateSwatch: (id: string, patch: Partial<Pick<Swatch, 'hex' | 'enabled' | 'locked'>>) => void
  moveSwatch: (id: string, by: -1 | 1) => void
  /** Back to the cover's colours in coverage order. */
  resetPalette: () => void
  setBackground: (patch: Partial<BackgroundSettings>) => void
  newSeed: () => void

  setRating: (rating: number) => void
  setFont: (font: FontId) => void
  setTextTone: (tone: TextTone) => void
  setShowSafeZone: (on: boolean) => void
  /** Replace the album with a different one. Clears favourites. */
  setAlbum: (album: AlbumInfo) => void
  /** Edit the current album's details. Keeps favourites that still exist. */
  editAlbum: (album: AlbumInfo) => void
  setAlbumLoad: (load: LoadState) => void
  setCover: (cover: CoverState) => void
  toggleFavourite: (key: string) => void
  moveFavourite: (key: string, by: -1 | 1) => void
  setShowFavourites: (on: boolean) => void
  setShowFavouritesLabel: (on: boolean) => void
}

export const useStore = create<State>()((set, get) => ({
  album: null,
  albumLoad: { status: 'idle' },
  cover: noCover,
  favourites: [],
  showFavourites: true,
  showFavouritesLabel: true,
  rating: 75,
  font: 'rubik',
  textTone: 'auto',
  showSafeZone: false,
  palette: toSwatches(DEFAULT_PALETTE),
  background: { style: 'mesh', seed: randomSeed(), lift: 0 },

  setExtractedPalette: (colours) => {
    const next = toSwatches(colours)
    get().palette.forEach((s, i) => {
      // A kept colour isn't part of this cover, so it has no coverage here.
      if (s.locked) next.splice(Math.min(i, next.length), 0, { ...s, coverage: 0, extracted: s.hex })
    })
    set({ palette: next.slice(0, MAX_SWATCHES) })
  },

  updateSwatch: (id, patch) => set({ palette: get().palette.map((s) => (s.id === id ? { ...s, ...patch } : s)) }),

  moveSwatch: (id, by) => {
    const p = [...get().palette]
    const i = p.findIndex((s) => s.id === id)
    const j = i + by
    if (i < 0 || j < 0 || j >= p.length) return
    ;[p[i], p[j]] = [p[j], p[i]]
    set({ palette: p })
  },

  resetPalette: () => {
    // The cover's own colours, in coverage order; locked colours stay where they are.
    const old = get().palette
    const next = old
      .filter((s) => !s.locked && s.coverage > 0)
      .sort((a, b) => b.coverage - a.coverage)
      .map((s) => ({ ...s, hex: s.extracted, enabled: true }))
    old.forEach((s, i) => {
      if (s.locked) next.splice(Math.min(i, next.length), 0, s)
    })
    set({ palette: next })
  },

  setBackground: (patch) => {
    const bg = { ...get().background, ...patch }
    bg.seed = Math.min(MAX_SEED, Math.max(0, Math.round(bg.seed)))
    bg.lift = Math.min(1, Math.max(0, bg.lift))
    set({ background: bg })
  },

  newSeed: () => set({ background: { ...get().background, seed: randomSeed() } }),

  setRating: (rating) => set({ rating: Math.round(Math.min(100, Math.max(0, rating))) }),
  setFont: (font) => set({ font }),
  setTextTone: (textTone) => set({ textTone }),
  setShowSafeZone: (showSafeZone) => set({ showSafeZone }),

  setAlbum: (album) => set({ album, favourites: [] }),

  editAlbum: (album) => {
    const keys = new Set(album.tracks.map((t) => t.key))
    set({ album, favourites: get().favourites.filter((k) => keys.has(k)) })
  },

  setAlbumLoad: (albumLoad) => set({ albumLoad }),

  setCover: (cover) => {
    // Free the memory of a previously picked file.
    const old = get().cover
    if (old.origin === 'file' && old.src && old.src !== cover.src) URL.revokeObjectURL(old.src)
    set({ cover })
  },

  toggleFavourite: (key) => {
    const favs = get().favourites
    if (favs.includes(key)) set({ favourites: favs.filter((k) => k !== key) })
    else if (favs.length < MAX_FAVOURITES) set({ favourites: [...favs, key] })
  },

  moveFavourite: (key, by) => {
    const favs = [...get().favourites]
    const i = favs.indexOf(key)
    const j = i + by
    if (i < 0 || j < 0 || j >= favs.length) return
    ;[favs[i], favs[j]] = [favs[j], favs[i]]
    set({ favourites: favs })
  },

  setShowFavourites: (showFavourites) => set({ showFavourites }),
  setShowFavouritesLabel: (showFavouritesLabel) => set({ showFavouritesLabel }),
}))
