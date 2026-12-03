// Things that fetch data and then update the store.
import { useStore } from './store'
import { getAlbum, getAlbumTracks, yearOf } from './lib/deezer'
import { findItunesCover } from './lib/itunes'
import { loadExportSafeImage } from './lib/coverImage'
import { JsonpError } from './lib/jsonp'

// Each new album or cover load gets a number; results from an older load are
// thrown away, so picking albums quickly never shows the wrong one.
let albumToken = 0
let coverToken = 0

/** Ignore any album or cover that is still loading (e.g. when switching to manual mode). */
export function cancelPendingLoads() {
  albumToken++
  coverToken++
}

export function friendlyError(e: unknown): string {
  if (!navigator.onLine) return "You're offline. Search needs an internet connection."
  if (e instanceof JsonpError) {
    if (e.kind === 'timeout') return 'Deezer took too long to answer. Try again.'
    if (e.kind === 'api') return `Deezer said: ${e.message}`
  }
  return 'Something went wrong talking to Deezer. Try again.'
}

export async function openDeezerAlbum(id: number) {
  const token = ++albumToken
  const { setAlbumLoad, setAlbum } = useStore.getState()
  setAlbumLoad({ status: 'loading' })
  try {
    const [album, tracks] = await Promise.all([getAlbum(id), getAlbumTracks(id)])
    if (token !== albumToken) return
    setAlbum({
      deezerId: album.id,
      title: album.title,
      artist: album.artist.name,
      year: yearOf(album.release_date),
      tracks,
    })
    setAlbumLoad({ status: 'idle' })
    void loadRemoteCover(album.cover_xl, album.artist.name, album.title)
  } catch (e) {
    if (token !== albumToken) return
    setAlbumLoad({ status: 'error', message: friendlyError(e) })
  }
}

/** Cover fallback chain: Deezer → iTunes → ask for a file. */
export async function loadRemoteCover(deezerUrl: string | null, artist: string, title: string) {
  const token = ++coverToken
  const { setCover } = useStore.getState()
  setCover({ status: 'loading', src: null, origin: null })

  if (deezerUrl) {
    const res = await loadExportSafeImage(deezerUrl)
    if (token !== coverToken) return
    if (res.ok) return setCover({ status: 'ready', src: deezerUrl, origin: 'deezer' })
  }

  try {
    const url = await findItunesCover(artist, title)
    if (token !== coverToken) return
    if (url) {
      const res = await loadExportSafeImage(url)
      if (token !== coverToken) return
      if (res.ok) return setCover({ status: 'ready', src: url, origin: 'itunes' })
    }
  } catch {
    // fall through to the message below
  }
  if (token !== coverToken) return
  setCover({
    status: 'failed',
    src: null,
    origin: null,
    message: navigator.onLine
      ? "Couldn't get a cover that can be saved. Pick or drop an image file instead."
      : "You're offline, so the cover can't load. Connect and tap “Use online cover”, or pick an image file.",
  })
}

/** A reopened rating: try the saved cover address, then the usual chain. */
export async function loadSavedCover(url: string, origin: 'deezer' | 'itunes', album: { deezerId: number | null; artist: string; title: string }) {
  const token = ++coverToken
  const { setCover } = useStore.getState()
  setCover({ status: 'loading', src: null, origin: null })
  const res = await loadExportSafeImage(url)
  if (token !== coverToken) return
  if (res.ok) return setCover({ status: 'ready', src: url, origin })
  let deezerUrl: string | null = null
  if (album.deezerId) {
    try {
      deezerUrl = (await getAlbum(album.deezerId)).cover_xl
    } catch {
      // iTunes is still tried
    }
    if (token !== coverToken) return
  }
  await loadRemoteCover(deezerUrl, album.artist, album.title)
}

/** Go back from a picked file to the online cover (Deezer, then iTunes). */
export async function retryOnlineCover() {
  const { album } = useStore.getState()
  if (!album) return
  let deezerUrl: string | null = null
  if (album.deezerId) {
    try {
      deezerUrl = (await getAlbum(album.deezerId)).cover_xl
    } catch {
      // iTunes is still tried
    }
  }
  await loadRemoteCover(deezerUrl, album.artist, album.title)
}

/** Use an image file from the device as the cover. Local files are always safe to export. */
export async function setCoverFromFile(file: File) {
  const token = ++coverToken
  const { setCover } = useStore.getState()
  // A bad file keeps whatever cover was there before, with a message.
  const reject = (message: string) => {
    const old = useStore.getState().cover
    setCover(old.status === 'ready' ? { ...old, message } : { status: 'failed', src: null, origin: null, message })
  }
  if (!file.type.startsWith('image/')) return reject("That file isn't an image.")
  const src = URL.createObjectURL(file)
  const ok = await new Promise<boolean>((resolve) => {
    const img = new Image()
    img.onload = () => resolve(true)
    img.onerror = () => resolve(false)
    img.src = src
  })
  if (token !== coverToken) return URL.revokeObjectURL(src)
  if (!ok) {
    URL.revokeObjectURL(src)
    return reject("That image couldn't be opened. Try a JPG or PNG.")
  }
  setCover({ status: 'ready', src, origin: 'file' })
}
