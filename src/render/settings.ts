// Every background setting, its default and its range, in one place.

export type BackgroundStyle = 'mesh' | 'glow' | 'organic' | 'flow' | 'linear' | 'radial' | 'conic'

export const STYLES: { id: BackgroundStyle; name: string }[] = [
  { id: 'mesh', name: 'Mesh blobs' },
  { id: 'glow', name: 'Soft glow' },
  { id: 'organic', name: 'Organic' },
  { id: 'flow', name: 'Flow' },
  { id: 'linear', name: 'Linear' },
  { id: 'radial', name: 'Radial' },
  { id: 'conic', name: 'Conic' },
]

export const STYLE_INDEX: Record<BackgroundStyle, number> = {
  mesh: 0,
  glow: 1,
  organic: 2,
  flow: 3,
  linear: 4,
  radial: 5,
  conic: 6,
}

export type HalftoneShape = 'round' | 'square' | 'line'
export type HalftoneMode = 'dark' | 'light' | 'cmy'

export interface Textures {
  grain: { on: boolean; amount: number; size: number; mono: boolean; scope: 'background' | 'story' }
  halftone: { on: boolean; cell: number; angle: number; shape: HalftoneShape; mode: HalftoneMode }
  iridescence: { on: boolean; strength: number; frequency: number; hueShift: number }
  blur: { on: boolean; amount: number }
  vignette: { on: boolean; strength: number; size: number }
}

export type TextureName = keyof Textures

export interface BackgroundSettings {
  style: BackgroundStyle
  seed: number
  /** 0–1, moves palette colours toward pastel. */
  lift: number
  /** Zoom, 0.5–2. */
  scale: number
  /** Degrees, −180–180. */
  rotation: number
  /** 0–1, bends shapes with noise. */
  warp: number
  /** 0–1, from crisp edges to very soft blending. */
  softness: number
  /** −1–1 each, 0 = unchanged. */
  contrast: number
  saturation: number
  brightness: number
  /** How many palette colours to use (from the top of the list). */
  colourCount: number
  /** Gradient direction in degrees (Linear, Conic). */
  angle: number
  /** Gradient centre, 0–1 across and down (Radial, Conic). */
  centreX: number
  centreY: number
  textures: Textures
}

export const DEFAULT_TEXTURES: Textures = {
  grain: { on: false, amount: 0.35, size: 1.5, mono: true, scope: 'background' },
  halftone: { on: false, cell: 16, angle: 45, shape: 'round', mode: 'dark' },
  iridescence: { on: false, strength: 0.5, frequency: 2, hueShift: 0 },
  blur: { on: false, amount: 0.3 },
  vignette: { on: false, strength: 0.35, size: 0.5 },
}

export const DEFAULT_BACKGROUND: Omit<BackgroundSettings, 'seed'> = {
  style: 'mesh',
  lift: 0,
  scale: 1,
  rotation: 0,
  warp: 0,
  softness: 0.5,
  contrast: 0,
  saturation: 0,
  brightness: 0,
  colourCount: 8,
  angle: 90,
  centreX: 0.5,
  centreY: 0.45,
  textures: DEFAULT_TEXTURES,
}

/** Settings a lock can protect from Shuffle look. */
export type LockKey =
  | 'style'
  | 'seed'
  | 'lift'
  | 'scale'
  | 'rotation'
  | 'warp'
  | 'softness'
  | 'contrast'
  | 'saturation'
  | 'brightness'
  | 'colourCount'
  | 'angle'
  | 'centre'
  | TextureName

/** Which style uses which extra controls. */
export const usesAngle = (s: BackgroundStyle) => s === 'linear' || s === 'conic'
export const usesCentre = (s: BackgroundStyle) => s === 'radial' || s === 'conic'
