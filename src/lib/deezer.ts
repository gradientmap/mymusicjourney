import { jsonp } from './jsonp'

const API = 'https://api.deezer.com'

export interface DeezerAlbumSummary {
  id: number
  title: string
  record_type: string
  cover_medium: string
  cover_xl: string
  artist: { name: string }
}

export interface DeezerTrack {
  id: number
  title: string
  track_position?: number
  disk_number?: number
}

export interface DeezerAlbum {
  id: number
  title: string
  release_date?: string
  cover_xl: string
  artist: { name: string }
  tracks: { data: DeezerTrack[] }
}

interface SearchResponse {
  data: DeezerAlbumSummary[]
  total: number
}

export async function searchAlbums(query: string, limit = 25): Promise<DeezerAlbumSummary[]> {
  const url = `${API}/search/album?q=${encodeURIComponent(query)}&limit=${limit}&output=jsonp`
  const res = await jsonp<SearchResponse>(url)
  return res.data ?? []
}

export function getAlbum(id: number): Promise<DeezerAlbum> {
  return jsonp<DeezerAlbum>(`${API}/album/${id}?output=jsonp`)
}
