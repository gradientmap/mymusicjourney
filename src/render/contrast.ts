// Picks readable text and bar colours by looking at the background behind them.

export type RGB = [number, number, number]

export const LIGHT: RGB = [255, 255, 255]
export const DARK: RGB = [20, 20, 22]

const lin = (c: number) => {
  const s = c / 255
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

/** WCAG relative luminance, 0 (black) to 1 (white). */
export const luminance = ([r, g, b]: RGB) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)

const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

/**
 * Luminance of every sample pixel under a rectangle (story units).
 * `sample` is a small copy of the background (story size ÷ `factor`).
 */
function lumsUnder(sample: ImageData, rect: Rect, factor: number): number[] {
  const x0 = Math.max(0, Math.floor(rect.x / factor))
  const y0 = Math.max(0, Math.floor(rect.y / factor))
  const x1 = Math.min(sample.width, Math.ceil((rect.x + rect.w) / factor))
  const y1 = Math.min(sample.height, Math.ceil((rect.y + rect.h) / factor))
  const out: number[] = []
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * sample.width + x) * 4
      out.push(luminance([sample.data[i], sample.data[i + 1], sample.data[i + 2]]))
    }
  }
  return out
}

/**
 * Contrast of a colour against the background under a rect, judged on the
 * worst 10% of pixels so busy backgrounds don't hide a weak spot.
 */
function worstContrast(colourLum: number, lums: number[]): number {
  if (!lums.length) return 21
  const c = lums.map((l) => ratio(colourLum, l)).sort((a, b) => a - b)
  return c[Math.floor(c.length * 0.1)]
}

const LIGHT_LUM = luminance(LIGHT)
const DARK_LUM = luminance(DARK)

/** White or near-black, whichever reads better against this part of the background. */
export function pickTone(sample: ImageData, rect: Rect, factor: number): 'light' | 'dark' {
  const lums = lumsUnder(sample, rect, factor)
  return worstContrast(LIGHT_LUM, lums) >= worstContrast(DARK_LUM, lums) ? 'light' : 'dark'
}

/**
 * The palette colour that stands out most behind the rating bar. Falls back to
 * the text colour when no palette colour reaches 3:1 (the WCAG level for shapes).
 */
export function pickBarColour(palette: RGB[], sample: ImageData, rect: Rect, factor: number, fallback: RGB): RGB {
  const lums = lumsUnder(sample, rect, factor)
  let best: RGB | null = null
  let bestC = 3
  for (const p of palette) {
    const c = worstContrast(luminance(p), lums)
    if (c >= bestC) {
      best = p
      bestC = c
    }
  }
  return best ?? fallback
}

export const rgbCss = ([r, g, b]: RGB, a = 1) => `rgba(${r}, ${g}, ${b}, ${a})`
