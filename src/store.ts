// The app's single store. Everything the story needs lives here so it can later
// be saved to history as one JSON object.
import { create } from 'zustand'
import type { AlbumInfo, CoverState, LoadState } from './types'
import type { FontId } from './render/fonts'
import { DEFAULT_PALETTE, type ExtractedColour } from './lib/palette'
import { MAX_SEED, randomSeed } from './lib/random'
import { DEFAULT_BACKGROUND, type BackgroundSettings, type LockKey, type TextureName, type Textures } from './render/settings'

export const MAX_FAVOURITES = 3
export const MAX_SWATCHES = 8

export type TextTone = 'auto' | 'light' | 'dark'
/** Rating bar colour: same white/black as the text, picked from the album colours, or chosen by hand. */
export type BarMode = 'text' | 'album' | 'custom'
export type GlassStyle = 'off' | 'sheen' | 'frame'

/** Defaults for the look settings outside the background, used by "Reset all". */
export const DEFAULT_LOOK = {
  font: 'rubik' as FontId,
  textTone: 'auto' as TextTone,
  barMode: 'text' as BarMode,
  barColour: '#ffffff',
  /** Cover corner radius in story pixels at the standard 720 px cover; 360 makes a circle. */
  coverRadius: 0,
  glass: 'off' as GlassStyle,
  glassStrength: 0.6,
}
export const MAX_COVER_RADIUS = 360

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

export type { BackgroundSettings } from './render/settings'

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Keeps every number inside its range, whatever produced it (sliders, presets, old backups). */
function sanitise(bg: BackgroundSettings): BackgroundSettings {
  return {
    ...bg,
    seed: clamp(Math.round(bg.seed), 0, MAX_SEED),
    lift: clamp(bg.lift, 0, 1),
    scale: clamp(bg.scale, 0.5, 2),
    rotation: clamp(bg.rotation, -180, 180),
    warp: clamp(bg.warp, 0, 1),
    softness: clamp(bg.softness, 0, 1),
    contrast: clamp(bg.contrast, -1, 1),
    saturation: clamp(bg.saturation, -1, 1),
    brightness: clamp(bg.brightness, -1, 1),
    colourCount: clamp(Math.round(bg.colourCount), 1, MAX_SWATCHES),
    centreX: clamp(bg.centreX, 0, 1),
    centreY: clamp(bg.centreY, 0, 1),
  }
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
  /** Show the rating bar and score on the story. */
  showRating: boolean
  rating: number
  font: FontId
  textTone: TextTone
  barMode: BarMode
  barColour: string
  coverRadius: number
  glass: GlassStyle
  glassStrength: number
  /** Editor only, never exported. */
  showSafeZone: boolean
  palette: Swatch[]
  background: BackgroundSettings
  /**
   * Set when a saved rating is reopened: the next cover that loads keeps the
   * saved palette instead of extracting new colours.
   */
  keepPaletteOnce: boolean

  /** New colours from a cover. Locked swatches keep their place. */
  setExtractedPalette: (colours: ExtractedColour[]) => void
  updateSwatch: (id: string, patch: Partial<Pick<Swatch, 'hex' | 'enabled' | 'locked'>>) => void
  moveSwatch: (id: string, by: -1 | 1) => void
  /** Move a colour to a new place in the list (drag and drop). */
  moveSwatchTo: (id: string, index: number) => void
  /** Back to the cover's colours in coverage order. */
  resetPalette: () => void
  setBackground: (patch: Partial<BackgroundSettings>) => void
  setTexture: <K extends TextureName>(name: K, patch: Partial<Textures[K]>) => void
  newSeed: () => void
  /** Which settings Shuffle look must leave alone. */
  locks: Partial<Record<LockKey, boolean>>
  toggleLock: (key: LockKey) => void
  /** True while a slider is being dragged; the preview then draws at lower resolution. */
  interacting: boolean
  setInteracting: (on: boolean) => void

  setRating: (rating: number) => void
  setShowRating: (on: boolean) => void
  setFont: (font: FontId) => void
  setTextTone: (tone: TextTone) => void
  setBarMode: (mode: BarMode) => void
  setBarColour: (hex: string) => void
  setCoverLook: (patch: Partial<Pick<State, 'coverRadius' | 'glass' | 'glassStrength'>>) => void
  /**
   * Back to the default design: background, textures, cover colours, font,
   * text and bar colour, cover look. Keeps the album, rating, favourites and
   * seed, and never touches saved looks or history. Undo brings it back.
   */
  resetDesign: () => void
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
  showRating: true,
  rating: 75,
  ...DEFAULT_LOOK,
  showSafeZone: false,
  palette: toSwatches(DEFAULT_PALETTE),
  background: { ...DEFAULT_BACKGROUND, seed: randomSeed() },
  keepPaletteOnce: false,
  locks: {},
  interacting: false,

  toggleLock: (key) => set({ locks: { ...get().locks, [key]: !get().locks[key] } }),
  setInteracting: (interacting) => {
    if (get().interacting !== interacting) set({ interacting })
  },
  setTexture: (name, patch) => {
    const bg = get().background
    set({ background: { ...bg, textures: { ...bg.textures, [name]: { ...bg.textures[name], ...patch } } } })
  },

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

  moveSwatchTo: (id, index) => {
    const p = [...get().palette]
    const i = p.findIndex((s) => s.id === id)
    const j = Math.max(0, Math.min(p.length - 1, index))
    if (i < 0 || i === j) return
    const [s] = p.splice(i, 1)
    p.splice(j, 0, s)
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

  setBackground: (patch) => set({ background: sanitise({ ...get().background, ...patch }) }),

  newSeed: () => set({ background: { ...get().background, seed: randomSeed() } }),

  setRating: (rating) => set({ rating: Math.round(Math.min(100, Math.max(0, rating))) }),
  setShowRating: (showRating) => set({ showRating }),
  setFont: (font) => set({ font }),
  setTextTone: (textTone) => set({ textTone }),
  setBarMode: (barMode) => set({ barMode }),
  setBarColour: (barColour) => set({ barColour }),
  setCoverLook: (patch) =>
    set({
      ...patch,
      ...(patch.coverRadius !== undefined && { coverRadius: clamp(Math.round(patch.coverRadius), 0, MAX_COVER_RADIUS) }),
      ...(patch.glassStrength !== undefined && { glassStrength: clamp(patch.glassStrength, 0, 1) }),
    }),

  resetDesign: () => {
    // The cover's own colours in coverage order; colours kept from other albums go.
    const fromCover = get()
      .palette.filter((s) => s.coverage > 0)
      .sort((a, b) => b.coverage - a.coverage)
      .map((s) => ({ ...s, hex: s.extracted, enabled: true, locked: false }))
    set({
      ...DEFAULT_LOOK,
      background: { ...DEFAULT_BACKGROUND, seed: get().background.seed },
      palette: fromCover.length ? fromCover : toSwatches(DEFAULT_PALETTE),
    })
  },

  setShowSafeZone: (showSafeZone) => set({ showSafeZone }),

  setAlbum: (album) => set({ album, favourites: [], keepPaletteOnce: false }),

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
