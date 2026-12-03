// The three bundled story fonts. Files are self-hosted by @fontsource (no
// Google Fonts calls). Only the weights the story uses are imported.
import '@fontsource/rubik/500.css'
import '@fontsource/rubik/600.css'
import '@fontsource/rubik/800.css'
import '@fontsource/rubik/900.css'
import '@fontsource/space-grotesk/500.css'
import '@fontsource/space-grotesk/700.css'
import '@fontsource/instrument-serif/400.css'

export type FontId = 'rubik' | 'space-grotesk' | 'instrument-serif'

interface FaceSpec {
  family: string
  weight: number
}

export interface FontSpec {
  name: string
  title: FaceSpec
  meta: FaceSpec
  score: FaceSpec
  label: FaceSpec
  track: FaceSpec
  /** Size multiplier so fonts with small letters still look balanced. */
  titleScale: number
  scoreScale: number
}

const rubik = (weight: number): FaceSpec => ({ family: 'Rubik', weight })
const grotesk = (weight: number): FaceSpec => ({ family: 'Space Grotesk', weight })
const serif: FaceSpec = { family: 'Instrument Serif', weight: 400 }

export const FONTS: Record<FontId, FontSpec> = {
  rubik: {
    name: 'Rubik',
    title: rubik(800),
    meta: rubik(500),
    score: rubik(900),
    label: rubik(600),
    track: rubik(500),
    titleScale: 1,
    scoreScale: 1,
  },
  'space-grotesk': {
    name: 'Space Grotesk',
    title: grotesk(700),
    meta: grotesk(500),
    score: grotesk(700),
    label: grotesk(500),
    track: grotesk(500),
    titleScale: 1,
    scoreScale: 1,
  },
  'instrument-serif': {
    name: 'Instrument Serif',
    title: serif,
    meta: serif,
    score: serif,
    label: rubik(600),
    track: serif,
    // The serif has smaller letters at the same size and only one weight.
    titleScale: 1.22,
    scoreScale: 1.3,
  },
}

export const cssFont = (f: FaceSpec, px: number) => `${f.weight} ${px}px "${f.family}"`

/**
 * Waits until every face the story needs has loaded, including the character
 * subsets for the actual text (e.g. accented or Cyrillic letters). Without
 * this the canvas silently draws in a system font.
 */
export async function ensureFonts(id: FontId, text: string): Promise<void> {
  const spec = FONTS[id]
  const faces = [spec.title, spec.meta, spec.score, spec.label, spec.track]
  const sample = text || 'Aa0123456789'
  await Promise.all(faces.map((f) => document.fonts.load(cssFont(f, 40), sample).catch(() => [])))
}
