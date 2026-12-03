// Re-extracts the palette whenever a new cover is ready.
import { useEffect } from 'react'
import { useStore } from './store'
import { loadImage } from './lib/imageCache'
import { DEFAULT_PALETTE, extractPalette } from './lib/palette'

export function usePaletteFromCover() {
  const status = useStore((s) => s.cover.status)
  const src = useStore((s) => s.cover.src)

  useEffect(() => {
    const { setExtractedPalette } = useStore.getState()
    if (status === 'none') {
      setExtractedPalette(DEFAULT_PALETTE)
      return
    }
    if (status !== 'ready' || !src) return
    let live = true
    loadImage(src).then((img) => {
      if (!live) return
      const colours = extractPalette(img, img.naturalWidth, img.naturalHeight)
      setExtractedPalette(colours.length ? colours : DEFAULT_PALETTE)
    })
    return () => {
      live = false
    }
  }, [status, src])
}
