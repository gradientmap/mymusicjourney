// The WebGL2 background renderer. Two passes (see shaders.ts). A single
// context, canvas and texture are reused for every render (preview, contrast
// sample, thumbnails and export) to keep memory low on phones.
import { FIELD, POST, VERT } from './shaders'
import { MAX_BLOBS, STORY_ASPECT, type BackgroundScene } from './scene'
import { STYLE_INDEX } from './settings'

const FIELD_UNIFORMS = [
  'u_res', 'u_aspect', 'u_seed', 'u_style', 'u_count', 'u_base', 'u_col', 'u_blob', 'u_ncol', 'u_pal',
  'u_scale', 'u_rot', 'u_warp', 'u_soft', 'u_contrast', 'u_sat', 'u_bright', 'u_angle', 'u_centre',
  'u_iriStr', 'u_iriFreq', 'u_iriHue',
] as const
const POST_UNIFORMS = [
  'u_tex', 'u_texSize', 'u_res', 'u_aspect', 'u_seed', 'u_blur', 'u_htOn', 'u_htCell', 'u_htAngle', 'u_htShape',
  'u_htMode', 'u_vigStr', 'u_vigSize', 'u_grainOn', 'u_grainAmt', 'u_grainSize', 'u_grainMono', 'u_grainOnly',
] as const

type Locs<T extends readonly string[]> = Record<T[number], WebGLUniformLocation | null>

const SHAPES = { round: 0, square: 1, line: 2 }
const MODES = { dark: 0, light: 1, cmy: 2 }

class GLBackground {
  private field: WebGLProgram | null = null
  private post: WebGLProgram | null = null
  private fu = {} as Locs<typeof FIELD_UNIFORMS>
  private pu = {} as Locs<typeof POST_UNIFORMS>
  private tex: WebGLTexture | null = null
  private fbo: WebGLFramebuffer | null = null
  private texW = 0
  private texH = 0

  private constructor(
    readonly canvas: HTMLCanvasElement,
    private gl: WebGL2RenderingContext,
  ) {}

  static create(): GLBackground | null {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2', {
      preserveDrawingBuffer: true, // so the image can still be copied after drawing
      premultipliedAlpha: false,
      antialias: false,
      alpha: false,
    })
    if (!gl) return null
    const r = new GLBackground(canvas, gl)
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault())
    canvas.addEventListener('webglcontextrestored', () => r.init())
    return r.init() ? r : null
  }

  private program(fragSrc: string): WebGLProgram | null {
    const gl = this.gl
    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(s))
        return null
      }
      return s
    }
    const vs = compile(gl.VERTEX_SHADER, VERT)
    const fs = compile(gl.FRAGMENT_SHADER, fragSrc)
    if (!vs || !fs) return null
    const prog = gl.createProgram()!
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(prog))
      return null
    }
    return prog
  }

  private init(): boolean {
    const gl = this.gl
    this.field = this.program(FIELD)
    this.post = this.program(POST)
    if (!this.field || !this.post) return false
    for (const n of FIELD_UNIFORMS) this.fu[n] = gl.getUniformLocation(this.field, n)
    for (const n of POST_UNIFORMS) this.pu[n] = gl.getUniformLocation(this.post, n)
    gl.bindVertexArray(gl.createVertexArray())
    this.tex = gl.createTexture()
    this.fbo = gl.createFramebuffer()
    this.texW = this.texH = 0
    return true
  }

  /** Grow (never shrink) the canvas and the pass-1 texture to fit w×h. */
  private ensureSize(w: number, h: number) {
    const gl = this.gl
    if (this.canvas.width < w) this.canvas.width = w
    if (this.canvas.height < h) this.canvas.height = h
    if (this.texW >= w && this.texH >= h) return
    this.texW = Math.max(this.texW, w)
    this.texH = Math.max(this.texH, h)
    gl.bindTexture(gl.TEXTURE_2D, this.tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.texW, this.texH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  /**
   * Draws the scene at w×h and copies it onto `target`. With `grainOnly`, draws
   * just the grain layer (mid-grey plus noise) for "grain over the whole story".
   * Returns false if the GPU context was lost.
   */
  draw(target: CanvasRenderingContext2D, w: number, h: number, scene: BackgroundScene, grainOnly = false): boolean {
    const gl = this.gl
    if (gl.isContextLost() || !this.field || !this.post) return false
    this.ensureSize(w, h)
    const s = scene.settings
    const t = s.textures
    const seed = s.seed >>> 0

    if (!grainOnly) {
      // Pass 1: colour field into the texture.
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo)
      gl.viewport(0, 0, w, h)
      gl.useProgram(this.field)
      const u = this.fu
      gl.uniform2f(u.u_res, w, h)
      gl.uniform1f(u.u_aspect, STORY_ASPECT)
      gl.uniform1ui(u.u_seed, seed)
      gl.uniform1i(u.u_style, STYLE_INDEX[s.style])
      gl.uniform1i(u.u_count, scene.blobs.length)
      gl.uniform3fv(u.u_base, scene.base)
      const col = new Float32Array(MAX_BLOBS * 3)
      const blob = new Float32Array(MAX_BLOBS * 3)
      scene.blobs.forEach((b, i) => {
        col.set(b.lab, i * 3)
        blob.set([b.x, b.y, b.r], i * 3)
      })
      gl.uniform3fv(u.u_col, col)
      gl.uniform3fv(u.u_blob, blob)
      const pal = new Float32Array(MAX_BLOBS * 3)
      scene.pal.slice(0, MAX_BLOBS).forEach((c, i) => pal.set(c, i * 3))
      gl.uniform1i(u.u_ncol, Math.min(MAX_BLOBS, scene.pal.length))
      gl.uniform3fv(u.u_pal, pal)
      gl.uniform1f(u.u_scale, s.scale)
      gl.uniform1f(u.u_rot, (s.rotation * Math.PI) / 180)
      gl.uniform1f(u.u_warp, s.warp)
      gl.uniform1f(u.u_soft, s.softness)
      gl.uniform1f(u.u_contrast, s.contrast)
      gl.uniform1f(u.u_sat, s.saturation)
      gl.uniform1f(u.u_bright, s.brightness)
      gl.uniform1f(u.u_angle, s.angle)
      gl.uniform2f(u.u_centre, s.centreX, s.centreY)
      gl.uniform1f(u.u_iriStr, t.iridescence.on ? t.iridescence.strength : 0)
      gl.uniform1f(u.u_iriFreq, t.iridescence.frequency)
      gl.uniform1f(u.u_iriHue, t.iridescence.hueShift)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    // Pass 2: textures, onto the canvas.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, w, h)
    gl.useProgram(this.post)
    const p = this.pu
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.tex)
    gl.uniform1i(p.u_tex, 0)
    gl.uniform2f(p.u_texSize, this.texW, this.texH)
    gl.uniform2f(p.u_res, w, h)
    gl.uniform1f(p.u_aspect, STORY_ASPECT)
    gl.uniform1ui(p.u_seed, seed)
    gl.uniform1f(p.u_blur, t.blur.on ? t.blur.amount * 0.04 : 0)
    gl.uniform1i(p.u_htOn, t.halftone.on ? 1 : 0)
    gl.uniform1f(p.u_htCell, t.halftone.cell)
    gl.uniform1f(p.u_htAngle, t.halftone.angle)
    gl.uniform1i(p.u_htShape, SHAPES[t.halftone.shape])
    gl.uniform1i(p.u_htMode, MODES[t.halftone.mode])
    gl.uniform1f(p.u_vigStr, t.vignette.on ? t.vignette.strength : 0)
    gl.uniform1f(p.u_vigSize, t.vignette.size)
    const grainHere = t.grain.on && (grainOnly || t.grain.scope === 'background')
    gl.uniform1i(p.u_grainOn, grainHere ? 1 : 0)
    gl.uniform1f(p.u_grainAmt, t.grain.amount)
    gl.uniform1f(p.u_grainSize, t.grain.size)
    gl.uniform1i(p.u_grainMono, t.grain.mono ? 1 : 0)
    gl.uniform1i(p.u_grainOnly, grainOnly ? 1 : 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    // WebGL draws from the bottom-left corner, so our w×h image sits at the
    // bottom of the (possibly larger) canvas.
    target.save()
    target.setTransform(1, 0, 0, 1, 0, 0)
    target.drawImage(this.canvas, 0, this.canvas.height - h, w, h, 0, 0, w, h)
    target.restore()
    return true
  }
}

let renderer: GLBackground | null | undefined

/** The shared renderer, or null if this browser has no WebGL2. */
export function getGL(): GLBackground | null {
  if (renderer === undefined) {
    const disabled = new URLSearchParams(location.search).has('nowebgl') // for testing the fallback
    renderer = disabled ? null : GLBackground.create()
  }
  return renderer
}
