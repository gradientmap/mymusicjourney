// Draws the app icons (PNG) without any extra packages: purple–pink blobs,
// an album "cover" card and a rating bar. Run with:  node scripts/make-icons.mjs
// The design keeps everything inside the middle 80%, so it also works as an
// Android "maskable" icon (which may be cut to a circle or squircle).
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toSrgb = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)
const lin = (h) => hex(h).map(toLin)

const BASE = lin('#2a1b3d')
const BLOBS = [
  { c: lin('#8f5bd6'), x: 0.22, y: 0.2, r: 0.42 },
  { c: lin('#e86fa8'), x: 0.86, y: 0.42, r: 0.4 },
  { c: lin('#f6e3ef'), x: 0.42, y: 1.02, r: 0.34 },
  { c: lin('#5b3f9e'), x: 0.1, y: 0.86, r: 0.3 },
]
const CARD = lin('#1a1124')
const GLOW = lin('#e86fa8')
const WHITE = [1, 1, 1]

function background(x, y) {
  let acc = BASE.map((v) => v * 0.35)
  let w = 0.35
  for (const b of BLOBS) {
    const d2 = (x - b.x) ** 2 + (y - b.y) ** 2
    const k = ((b.r * b.r) / (d2 + 1e-4)) ** 1.6
    acc = acc.map((v, i) => v + b.c[i] * k)
    w += k
  }
  return acc.map((v) => v / w)
}

// Signed distance to a rounded rectangle (centre cx,cy; half sizes hw,hh; radius r).
function roundRect(x, y, cx, cy, hw, hh, r) {
  const qx = Math.abs(x - cx) - hw + r
  const qy = Math.abs(y - cy) - hh + r
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
}

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)

/** Colour at a point (0..1 coordinates), in linear RGB. */
function shade(x, y) {
  let c = background(x, y)
  // Soft shadow under the card.
  const sh = roundRect(x, y - 0.02, 0.5, 0.4, 0.2, 0.2, 0.05)
  c = mix(c, [0, 0, 0], 0.35 * Math.exp(-Math.max(sh, 0) / 0.03) * (sh > 0 ? 1 : 1))
  // Cover card with a pink glow, like an album cover.
  if (roundRect(x, y, 0.5, 0.38, 0.2, 0.2, 0.045) <= 0) {
    const g = Math.exp(-((x - 0.56) ** 2 + (y - 0.32) ** 2) / 0.012)
    c = mix(CARD, GLOW, 0.75 * g)
    // A thin ring, like a record.
    const ring = Math.abs(Math.hypot(x - 0.5, y - 0.38) - 0.11)
    if (ring < 0.006) c = mix(c, WHITE, 0.55)
  }
  // Rating bar: track, fill to 78%, round knob.
  const barY = 0.7
  const left = 0.24
  const right = 0.76
  const fillX = left + (right - left) * 0.78
  if (roundRect(x, y, 0.5, barY, (right - left) / 2, 0.018, 0.018) <= 0) {
    c = x <= fillX ? WHITE : mix(c, WHITE, 0.35)
  }
  if (Math.hypot(x - fillX, y - barY) <= 0.042) c = WHITE
  return c
}

function render(size) {
  const SS = 4 // samples per axis, for smooth edges
  const px = Buffer.alloc(size * size * 4)
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let acc = [0, 0, 0]
      for (let sj = 0; sj < SS; sj++) {
        for (let si = 0; si < SS; si++) {
          const c = shade((i + (si + 0.5) / SS) / size, (j + (sj + 0.5) / SS) / size)
          acc = acc.map((v, k) => v + c[k])
        }
      }
      const o = (j * size + i) * 4
      for (let k = 0; k < 3; k++) px[o + k] = Math.round(Math.min(1, Math.max(0, toSrgb(acc[k] / (SS * SS)))) * 255)
      px[o + 3] = 255
    }
  }
  return px
}

// ---------- Minimal PNG encoder ----------
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
function png(size, rgba) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1))
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0 // no filter
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

mkdirSync('public/icons', { recursive: true })
for (const [name, size] of [
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['apple-touch-icon.png', 180],
]) {
  writeFileSync(`public/icons/${name}`, png(size, render(size)))
  console.log(`public/icons/${name}`)
}
