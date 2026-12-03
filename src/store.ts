// The app's single store. Everything the story needs lives here so it can later
// be saved to history as one JSON object.
import { create } from 'zustand'
import type { AlbumInfo, CoverState, LoadState } from './types'
import type { FontId } from './render/fonts'

export const MAX_FAVOURITES = 3

export type TextTone = 'auto' | 'light' | 'dark'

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
