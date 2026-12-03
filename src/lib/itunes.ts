import { jsonp } from './jsonp'

interface ItunesAlbum {
  collectionName: string
  artistName: string
  artworkUrl100?: string
}

interface ItunesResponse {
  resultCount: number
  results: ItunesAlbum[]
}

/**
 * Backup cover source. Finds the album on the iTunes Search API and returns a
 * 1200×1200 artwork URL, or null if nothing matches.
 */
export async function findItunesCover(artist: string, album: string): Promise<string | null> {
  const term = encodeURIComponent(`${artist} ${album}`)
  const res = await jsonp<ItunesResponse>(`https://itunes.apple.com/search?term=${term}&entity=album&limit=5`)
  const hit = res.results.find((r) => r.artworkUrl100) ?? null
  if (!hit?.artworkUrl100) return null
  // Artwork URLs end in e.g. ".../100x100bb.jpg"; asking for a bigger size works.
  return hit.artworkUrl100.replace(/\/\d+x\d+bb\./, '/1200x1200bb.')
}
