// The WebGL2 background renderer: one fragment shader drawn over the whole
// canvas. A single context and canvas are reused for every render (preview,
// contrast sample and export) to keep memory low on phones.
import { MAX_BLOBS, STORY_ASPECT, type BackgroundScene } from './scene'

const VERT = `#version 300 es
void main() {
  // One triangle that covers the whole screen; no vertex buffer needed.
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

const FRAG = `#version 300 es
precision highp float;
precision highp int;

uniform vec2 u_res;
uniform float u_aspect;
uniform uint u_seed;
uniform int u_count;
uniform vec3 u_base;
uniform vec3 u_col[${MAX_BLOBS}];
uniform vec3 u_blob[${MAX_BLOBS}]; // x, y, radius in story space

out vec4 outColor;

// pcg3d hash: fast, good quality, and the same on every GPU.
uvec3 pcg3d(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
float rand(vec2 p) { return float(pcg3d(uvec3(uvec2(p), u_seed)).x) / 4294967295.0; }

vec3 oklabToLinear(vec3 c) {
  float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  return vec3(
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s);
}
vec3 linearToSrgb(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(12.92 * c, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

void main() {
  // Story space: x 0..aspect, y 0..1 with y pointing down (like the 2D canvas).
  vec2 q = vec2(gl_FragCoord.x / u_res.x * u_aspect, 1.0 - gl_FragCoord.y / u_res.y);

  // Mesh blobs: each blob's weight falls off with distance (inverse-distance
  // blending), so its centre keeps the pure colour and edges melt into the
  // neighbours. Blended in OKLab for clean gradients. The base colour fills
  // the space between blobs.
  float baseW = 0.35;
  vec3 acc = u_base * baseW;
  float wsum = baseW;
  for (int i = 0; i < ${MAX_BLOBS}; i++) {
    if (i >= u_count) break;
    vec2 d = q - u_blob[i].xy;
    float r = u_blob[i].z;
    float w = pow(r * r / (dot(d, d) + 1e-4), 1.6);
    acc += u_col[i] * w;
    wsum += w;
  }
  vec3 rgb = linearToSrgb(oklabToLinear(acc / wsum));

  // A tiny bit of noise hides banding in smooth gradients.
  rgb += (rand(gl_FragCoord.xy) - 0.5) / 255.0;
  outColor = vec4(rgb, 1.0);
}`

class GLBackground {
  private prog: WebGLProgram | null = null
  private u: Record<string, WebGLUniformLocation | null> = {}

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

  private init(): boolean {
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
    const fs = compile(gl.FRAGMENT_SHADER, FRAG)
    if (!vs || !fs) return false
    const prog = gl.createProgram()!
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(prog))
      return false
    }
    this.prog = prog
    for (const name of ['u_res', 'u_aspect', 'u_seed', 'u_count', 'u_base', 'u_col', 'u_blob']) {
      this.u[name] = gl.getUniformLocation(prog, name)
    }
    gl.bindVertexArray(gl.createVertexArray())
    return true
  }

  /** Draws the scene at w×h and copies it onto `target`. False if the GPU context was lost. */
  draw(target: CanvasRenderingContext2D, w: number, h: number, scene: BackgroundScene): boolean {
    const gl = this.gl
    if (gl.isContextLost() || !this.prog) return false
    // Grow the canvas when needed, never shrink: avoids re-allocating on every
    // switch between the small contrast sample and the preview.
    if (this.canvas.width < w) this.canvas.width = w
    if (this.canvas.height < h) this.canvas.height = h

    gl.viewport(0, 0, w, h)
    gl.useProgram(this.prog)
    gl.uniform2f(this.u.u_res, w, h)
    gl.uniform1f(this.u.u_aspect, STORY_ASPECT)
    gl.uniform1ui(this.u.u_seed, scene.seed >>> 0)
    gl.uniform1i(this.u.u_count, scene.blobs.length)
    gl.uniform3fv(this.u.u_base, scene.base)
    const col = new Float32Array(MAX_BLOBS * 3)
    const blob = new Float32Array(MAX_BLOBS * 3)
    scene.blobs.forEach((b, i) => {
      col.set(b.lab, i * 3)
      blob.set([b.x, b.y, b.r], i * 3)
    })
    gl.uniform3fv(this.u.u_col, col)
    gl.uniform3fv(this.u.u_blob, blob)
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
