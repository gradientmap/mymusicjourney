// Pulls the main colours out of a cover: shrink it to 64×64, group the pixels
// with k-means in OKLab, and sort the groups by how much of the cover they cover.
import { labDistance, labToRgb, rgbToHex, rgbToLab, type Lab } from './color'
import { mulberry32 } from './random'

export interface ExtractedColour {
  hex: string
  /** Share of the cover, 0–1. */
  coverage: number
}

const SIZE = 64
const K = 6
const ITERATIONS = 20
/** Groups closer than this (OKLab distance) are merged as "the same colour". */
const MERGE_DISTANCE = 0.045
const MIN_COVERAGE = 0.012

let canvas: HTMLCanvasElement | null = null

export function extractPalette(img: CanvasImageSource, w: number, h: number): ExtractedColour[] {
  canvas ??= document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const s = Math.min(w, h)
  ctx.clearRect(0, 0, SIZE, SIZE)
  ctx.drawImage(img, (w - s) / 2, (h - s) / 2, s, s, 0, 0, SIZE, SIZE)
  const data = ctx.getImageData(0, 0, SIZE, SIZE).data

  const pts: Lab[] = []
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue // skip transparent pixels (PNG files)
    pts.push(rgbToLab([data[i], data[i + 1], data[i + 2]]))
  }
  if (!pts.length) return []

  const groups = kmeans(pts, Math.min(K, pts.length))
  return mergeClose(groups)
    .filter((g) => g.count / pts.length >= MIN_COVERAGE)
    .sort((a, b) => b.count - a.count)
    .map((g) => ({ hex: rgbToHex(labToRgb(g.centre)), coverage: g.count / pts.length }))
}

interface Group {
  centre: Lab
  count: number
}

function kmeans(pts: Lab[], k: number): Group[] {
  // k-means++ start, with a fixed seed so the same cover always gives the same palette.
  const rng = mulberry32(20260)
  const centres: Lab[] = [pts[Math.floor(rng() * pts.length)]]
  const dist = new Float64Array(pts.length).fill(Infinity)
  while (centres.length < k) {
    const last = centres[centres.length - 1]
    let total = 0
    for (let i = 0; i < pts.length; i++) {
      const d = labDistance(pts[i], last) ** 2
      if (d < dist[i]) dist[i] = d
      total += dist[i]
    }
    if (total === 0) break // every pixel is the same colour
    let r = rng() * total
    let pick = 0
    for (; pick < pts.length - 1; pick++) {
      r -= dist[pick]
      if (r <= 0) break
    }
    centres.push(pts[pick])
  }

  const assign = new Int32Array(pts.length).fill(-1)
  for (let iter = 0; iter < ITERATIONS; iter++) {
    let changed = false
    for (let i = 0; i < pts.length; i++) {
      let best = 0
      let bestD = Infinity
      for (let c = 0; c < centres.length; c++) {
        const d = labDistance(pts[i], centres[c])
        if (d < bestD) {
          bestD = d
          best = c
        }
      }
      if (assign[i] !== best) {
        assign[i] = best
        changed = true
      }
    }
    const sums = centres.map(() => [0, 0, 0, 0])
    for (let i = 0; i < pts.length; i++) {
      const s = sums[assign[i]]
      s[0] += pts[i][0]
      s[1] += pts[i][1]
      s[2] += pts[i][2]
      s[3]++
    }
    sums.forEach((s, c) => {
      if (s[3]) centres[c] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]
    })
    if (!changed) break
  }

  const counts = new Array(centres.length).fill(0)
  for (const a of assign) counts[a]++
  return centres.map((centre, i) => ({ centre, count: counts[i] })).filter((g) => g.count > 0)
}

/** Large flat areas often split into near-identical groups; join those back up. */
function mergeClose(groups: Group[]): Group[] {
  const out = [...groups].sort((a, b) => b.count - a.count)
  for (let i = 0; i < out.length; i++) {
    for (let j = out.length - 1; j > i; j--) {
      if (labDistance(out[i].centre, out[j].centre) < MERGE_DISTANCE) {
        const a = out[i]
        const b = out[j]
        const n = a.count + b.count
        a.centre = [0, 1, 2].map((x) => (a.centre[x] * a.count + b.centre[x] * b.count) / n) as Lab
        a.count = n
        out.splice(j, 1)
      }
    }
  }
  return out
}

/** Used before a cover has loaded, or for albums without one. */
export const DEFAULT_PALETTE: ExtractedColour[] = [
  { hex: '#2a1b3d', coverage: 0.35 },
  { hex: '#8f5bd6', coverage: 0.25 },
  { hex: '#e86fa8', coverage: 0.2 },
  { hex: '#f6e3ef', coverage: 0.12 },
  { hex: '#5b3f9e', coverage: 0.08 },
]
