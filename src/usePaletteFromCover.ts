// Re-extracts the palette whenever a new cover is ready.
import { useEffect } from 'react'
import { useStore } from './store'
import { loadImage } from './lib/imageCache'
import { DEFAULT_PALETTE, extractPalette } from './lib/palette'
import { withoutHistory } from './history'

export function usePaletteFromCover() {
  const status = useStore((s) => s.cover.status)
  const src = useStore((s) => s.cover.src)

  useEffect(() => {
    const { setExtractedPalette, keepPaletteOnce } = useStore.getState()
    // A reopened rating brings its own palette: keep it for this one cover.
    if (keepPaletteOnce && (status === 'ready' || status === 'none')) {
      useStore.setState({ keepPaletteOnce: false })
      return
    }
    // New cover colours aren't an edit the user made, so they skip undo.
    if (status === 'none') {
      withoutHistory(() => setExtractedPalette(DEFAULT_PALETTE))
      return
    }
    if (status !== 'ready' || !src) return
    let live = true
    loadImage(src).then((img) => {
      if (!live) return
      const colours = extractPalette(img, img.naturalWidth, img.naturalHeight)
      withoutHistory(() => setExtractedPalette(colours.length ? colours : DEFAULT_PALETTE))
    })
    return () => {
      live = false
    }
  }, [status, src])
}
