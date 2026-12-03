// "Shuffle look": a random background within tasteful ranges. Locked settings
// and the palette are kept.
import { randomSeed } from './lib/random'
import type { BackgroundSettings, BackgroundStyle, LockKey, Textures } from './render/settings'

const r = (lo: number, hi: number) => lo + Math.random() * (hi - lo)
const chance = (p: number) => Math.random() < p
const pick = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)]
const round = (v: number, step = 0.01) => Math.round(v / step) * step

const STYLE_WEIGHTS: [BackgroundStyle, number][] = [
  ['mesh', 2],
  ['glow', 1.5],
  ['organic', 1.5],
  ['flow', 2],
  ['linear', 0.7],
  ['radial', 0.7],
  ['conic', 0.6],
]

function pickStyle(): BackgroundStyle {
  const total = STYLE_WEIGHTS.reduce((s, [, w]) => s + w, 0)
  let x = Math.random() * total
  for (const [s, w] of STYLE_WEIGHTS) {
    x -= w
    if (x <= 0) return s
  }
  return 'mesh'
}

function randomTextures(style: BackgroundStyle): Textures {
  return {
    grain: { on: chance(0.6), amount: round(r(0.2, 0.55)), size: round(r(1, 2.5), 0.1), mono: chance(0.7), scope: chance(0.3) ? 'story' : 'background' },
    halftone: {
      on: chance(style === 'flow' ? 0.25 : 0.12),
      cell: Math.round(r(10, 26)),
      angle: pick([15, 30, 45, 60]),
      shape: pick(['round', 'round', 'square', 'line'] as const),
      mode: pick(['dark', 'dark', 'light', 'cmy'] as const),
    },
    iridescence: { on: chance(0.2), strength: round(r(0.3, 0.8)), frequency: round(r(1, 4), 0.1), hueShift: round(r(0, 1)) },
    blur: { on: chance(0.15), amount: round(r(0.1, 0.4)) },
    vignette: { on: chance(0.35), strength: round(r(0.2, 0.5)), size: round(r(0.3, 0.7)) },
  }
}

export function shuffleLook(cur: BackgroundSettings, locks: Partial<Record<LockKey, boolean>>): BackgroundSettings {
  const style = locks.style ? cur.style : pickStyle()
  const flowing = style === 'flow' || style === 'organic'
  const fresh: BackgroundSettings = {
    style,
    seed: randomSeed(),
    lift: chance(0.7) ? 0 : round(r(0.2, 0.6)),
    scale: round(r(0.8, 1.4)),
    rotation: chance(0.4) ? 0 : Math.round(r(-180, 180)),
    warp: round(flowing ? r(0.1, 0.6) : chance(0.5) ? 0 : r(0.05, 0.35)),
    softness: round(r(0.3, 0.8)),
    contrast: round(r(-0.2, 0.3)),
    saturation: round(r(-0.2, 0.3)),
    brightness: round(r(-0.1, 0.1)),
    colourCount: chance(0.7) ? 8 : Math.round(r(2, 4)),
    angle: Math.round(r(0, 360)),
    centreX: round(r(0.3, 0.7)),
    centreY: round(r(0.3, 0.7)),
    textures: randomTextures(style),
  }
  // Put locked settings back.
  const out: BackgroundSettings = { ...fresh, textures: { ...fresh.textures } }
  const simple = ['seed', 'lift', 'scale', 'rotation', 'warp', 'softness', 'contrast', 'saturation', 'brightness', 'colourCount', 'angle'] as const
  for (const k of simple) if (locks[k]) (out as unknown as Record<string, unknown>)[k] = cur[k]
  if (locks.centre) {
    out.centreX = cur.centreX
    out.centreY = cur.centreY
  }
  for (const t of Object.keys(out.textures) as (keyof Textures)[]) {
    if (locks[t]) (out.textures as unknown as Record<string, unknown>)[t] = cur.textures[t]
  }
  return out
}
