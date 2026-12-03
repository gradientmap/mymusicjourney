export interface Track {
  /** Stable id within the album: "<disc>-<number>". */
  key: string
  disc: number
  number: number
  title: string
}

export interface AlbumInfo {
  /** Deezer album id, or null for an album typed in by hand. */
  deezerId: number | null
  title: string
  artist: string
  /** Four-digit year, or '' if unknown. */
  year: string
  tracks: Track[]
}

export type CoverOrigin = 'deezer' | 'itunes' | 'file'

export interface CoverState {
  status: 'none' | 'loading' | 'ready' | 'failed'
  /** Image address: a remote URL (Deezer / iTunes) or a local blob: URL for a picked file. */
  src: string | null
  origin: CoverOrigin | null
  message?: string
}

export interface LoadState {
  status: 'idle' | 'loading' | 'error'
  message?: string
}
