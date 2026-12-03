import { jsonp } from './jsonp'
import type { Track } from '../types'

const API = 'https://api.deezer.com'

export interface DeezerAlbumSummary {
  id: number
  title: string
  record_type: string
  nb_tracks?: number
  cover_medium: string
  cover_xl: string
  artist: { name: string }
}

export interface DeezerAlbum {
  id: number
  title: string
  release_date?: string
  record_type?: string
  cover_xl: string
  artist: { name: string }
}

interface DeezerTrack {
  id: number
  title: string
  track_position?: number
  disk_number?: number
}

interface ListResponse<T> {
  data: T[]
  total?: number
  next?: string
}

export async function searchAlbums(query: string, limit = 15): Promise<DeezerAlbumSummary[]> {
  const url = `${API}/search/album?q=${encodeURIComponent(query)}&limit=${limit}&output=jsonp`
  const res = await jsonp<ListResponse<DeezerAlbumSummary>>(url)
  return res.data ?? []
}

// Album details are cached so the year lookups for search results and the
// later "open this album" call don't hit Deezer twice.
const albumCache = new Map<number, Promise<DeezerAlbum>>()

export function getAlbum(id: number): Promise<DeezerAlbum> {
  let p = albumCache.get(id)
  if (!p) {
    p = jsonp<DeezerAlbum>(`${API}/album/${id}?output=jsonp`)
    p.catch(() => albumCache.delete(id)) // don't cache failures
    albumCache.set(id, p)
  }
  return p
}

/** "1979-11-30" → "1979"; Deezer uses "0000-00-00" when it doesn't know. */
export function yearOf(releaseDate: string | undefined): string {
  const y = releaseDate?.slice(0, 4) ?? ''
  return /^\d{4}$/.test(y) && y !== '0000' ? y : ''
}

/**
 * Full tracklist with disc and track numbers. The album endpoint's own track
 * list stops at 25 and has no positions, so this uses /album/<id>/tracks.
 */
export async function getAlbumTracks(id: number): Promise<Track[]> {
  const out: DeezerTrack[] = []
  for (let index = 0; index < 1000; index += 100) {
    const res = await jsonp<ListResponse<DeezerTrack>>(`${API}/album/${id}/tracks?limit=100&index=${index}&output=jsonp`)
    out.push(...(res.data ?? []))
    if (!res.next || !res.data?.length) break
  }
  return out.map((t, i) => {
    const disc = t.disk_number && t.disk_number > 0 ? t.disk_number : 1
    const number = t.track_position && t.track_position > 0 ? t.track_position : i + 1
    return { key: `${disc}-${number}`, disc, number, title: t.title }
  })
}

const recordTypeNames: Record<string, string> = {
  album: 'Album',
  ep: 'EP',
  single: 'Single',
  compile: 'Compilation',
}

export const recordTypeName = (t: string | undefined) => (t ? (recordTypeNames[t] ?? t) : '')
