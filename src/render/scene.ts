// Turns the palette and background settings into a "scene": the exact shapes
// and colours to draw. Built only from the seed and settings, so the same
// inputs always give the same scene.
import { hexToRgb, labToRgb, liftLab, rgbToLab, type Lab } from '../lib/color'
import { mulberry32 } from '../lib/random'
import type { Swatch } from '../store'
import type { RGB } from './contrast'
import type { BackgroundSettings } from './settings'

/** Width ÷ height of the story. Shapes are placed in a space 0.5625 wide and 1 tall. */
export const STORY_ASPECT = 1080 / 1920
export const MAX_BLOBS = 8

export interface Blob {
  /** Centre, in story space (x 0–0.5625, y 0–1, y pointing down). */
  x: number
  y: number
  /** Size, in story heights. */
  r: number
  lab: Lab
}

export interface BackgroundScene {
  settings: BackgroundSettings
  base: Lab
  blobs: Blob[]
  /** Palette colours in order, for the gradient styles. */
  pal: Lab[]
}

const FALLBACK_HEX = ['#2a2a30', '#55556a', '#9a9ab0']

/** The palette colours in use, in order, after Lift and the colour count. */
export function sceneColours(palette: Swatch[], bg: BackgroundSettings): Lab[] {
  const hexes = palette
    .filter((s) => s.enabled)
    .map((s) => s.hex)
    .slice(0, Math.max(1, bg.colourCount))
  return (hexes.length ? hexes : FALLBACK_HEX).map((h) => liftLab(rgbToLab(hexToRgb(h)), bg.lift))
}

/** The same colours as sRGB, for picking the rating bar colour. */
export const sceneRgb = (palette: Swatch[], bg: BackgroundSettings): RGB[] => sceneColours(palette, bg).map(labToRgb)

interface BlobRecipe {
  min: number
  max: number
  radius: (rng: () => number, count: number) => number
}

const RECIPES: Partial<Record<BackgroundSettings['style'], BlobRecipe>> = {
  // More blobs → each a little smaller, so the whole stays balanced.
  mesh: { min: 4, max: 8, radius: (rng, n) => (0.15 + rng() * 0.16) * Math.sqrt(6 / n) },
  glow: { min: 2, max: 4, radius: (rng) => 0.26 + rng() * 0.2 },
  organic: { min: 4, max: 7, radius: (rng, n) => (0.11 + rng() * 0.12) * Math.sqrt(5 / n) },
}

export function buildScene(palette: Swatch[], bg: BackgroundSettings): BackgroundScene {
  const colours = sceneColours(palette, bg)
  const rng = mulberry32(bg.seed)
  const n = colours.length
  const recipe = RECIPES[bg.style]
  const blobs: Blob[] = []

  if (recipe) {
    const count = recipe.min + Math.floor(rng() * (recipe.max - recipe.min + 1))
    // Colour order: a seeded shuffle of the accent colours (the base colour
    // already fills the gaps), with the base last; repeated as needed.
    const order = Array.from({ length: n - 1 }, (_, i) => i + 1)
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[order[i], order[j]] = [order[j], order[i]]
    }
    order.push(0)
    for (let i = 0; i < count; i++) {
      // Spread vertically in bands so blobs don't bunch up; random across.
      const y = ((i + 0.15 + rng() * 0.7) / count) * 1.2 - 0.1
      const x = -0.08 + rng() * (STORY_ASPECT + 0.16)
      const r = recipe.radius(rng, count)
      blobs.push({ x, y, r, lab: colours[order[i % n]] })
    }
  }

  return { settings: bg, base: colours[0], blobs, pal: colours }
}
