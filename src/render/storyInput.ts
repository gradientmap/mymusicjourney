// Turns the editor state into what the story renderer draws. Shared by the
// live preview and the export, so both always show the same thing.
import type { useStore } from '../store'
import { trackLabel } from '../components/TracksPanel'
import type { RGB } from './contrast'
import { hexToRgb } from '../lib/color'
import type { StoryInput } from './story'

type State = ReturnType<typeof useStore.getState>
export type StoryState = Pick<
  State,
  | 'album'
  | 'favourites'
  | 'showFavourites'
  | 'showFavouritesLabel'
  | 'rating'
  | 'showRating'
  | 'font'
  | 'textTone'
  | 'barMode'
  | 'barColour'
  | 'coverRadius'
  | 'glass'
  | 'glassStrength'
>

export function buildStoryInput(s: StoryState, cover: HTMLImageElement | null, palette: RGB[]): StoryInput | null {
  const album = s.album
  if (!album) return null
  const byKey = new Map(album.tracks.map((t) => [t.key, t]))
  const multiDisc = album.tracks.some((t) => t.disc !== album.tracks[0]?.disc)
  const favourites = s.showFavourites
    ? s.favourites.flatMap((k) => {
        const t = byKey.get(k)
        return t ? [{ no: trackLabel(t, multiDisc), title: t.title }] : []
      })
    : []
  return {
    title: album.title,
    meta: [album.artist, album.year].filter(Boolean).join(' · '),
    cover,
    coverSize: cover ? { w: cover.naturalWidth, h: cover.naturalHeight } : null,
    rating: s.rating,
    showRating: s.showRating,
    favourites,
    showLabel: s.showFavouritesLabel,
    font: s.font,
    tone: s.textTone,
    palette,
    bar: { mode: s.barMode, custom: hexToRgb(s.barColour) },
    coverLook: { radius: s.coverRadius, glass: s.glass, strength: s.glassStrength },
  }
}

/** All the characters the story draws, so the right font files can be loaded first. */
export function storyText(input: StoryInput | null): string {
  if (!input) return ''
  return [input.title, input.meta, ...input.favourites.map((f) => f.no + f.title), 'FAVOURITES0123456789'].join(' ')
}
