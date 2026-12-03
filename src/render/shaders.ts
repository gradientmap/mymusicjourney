// GLSL shader source for the background engine.
//
// Pass 1 (FIELD) draws the style's colour shapes into a texture, then applies
// the colour adjustments and iridescence.
// Pass 2 (POST) reads that texture and adds blur, halftone, vignette and grain.
//
// All positions are in story space (independent of resolution), so the small
// preview and the full-size export look the same.
import { MAX_BLOBS } from './scene'

export const VERT = `#version 300 es
void main() {
  // One triangle that covers the whole screen; no vertex buffer needed.
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

const COMMON = `
uniform uint u_seed;

// pcg3d hash: fast, good quality, the same on every GPU.
uvec3 pcg3d(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
float rand(vec2 p) { return float(pcg3d(uvec3(uvec2(p), u_seed)).x) / 4294967295.0; }
`

export const FIELD = `#version 300 es
precision highp float;
precision highp int;
${COMMON}
uniform vec2 u_res;
uniform float u_aspect;
uniform int u_style;
uniform int u_count;
uniform vec3 u_base;
uniform vec3 u_col[${MAX_BLOBS}];
uniform vec3 u_blob[${MAX_BLOBS}];
uniform int u_ncol;
uniform vec3 u_pal[${MAX_BLOBS}];
uniform float u_scale, u_rot, u_warp, u_soft, u_contrast, u_sat, u_bright;
uniform float u_angle;
uniform vec2 u_centre;
uniform float u_iriStr, u_iriFreq, u_iriHue;
out vec4 outColor;

float hash2(ivec2 c, uint salt) {
  return float(pcg3d(uvec3(uvec2(c + ivec2(65536)), u_seed ^ salt)).x) / 4294967295.0;
}
// Smooth value noise, 0..1.
float vnoise(vec2 p, uint salt) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  ivec2 c = ivec2(i);
  float a = hash2(c, salt), b = hash2(c + ivec2(1, 0), salt);
  float d = hash2(c + ivec2(0, 1), salt), e = hash2(c + ivec2(1, 1), salt);
  return mix(mix(a, b, u.x), mix(d, e, u.x), u.y);
}
// Layered noise ("fractal Brownian motion"), roughly 0..1.
float fbm(vec2 p, uint salt, int octaves) {
  float v = 0.0, amp = 0.5, norm = 0.0;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 6; i++) {
    if (i >= octaves) break;
    v += amp * vnoise(p, salt + uint(i) * 101u);
    norm += amp;
    p = m * p;
    amp *= 0.5;
  }
  return v / norm;
}

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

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

// Palette as a gradient, t in 0..1. Softness goes from hard bands to smooth.
vec3 gradientAt(float t) {
  if (u_ncol <= 1) return u_pal[0];
  float x = clamp(t, 0.0, 1.0) * float(u_ncol - 1);
  int i = min(int(x), u_ncol - 2);
  float f = x - float(i);
  float e = mix(0.01, 0.5, min(1.0, u_soft * 1.6));
  return mix(u_pal[i], u_pal[i + 1], smoothstep(0.5 - e, 0.5 + e, f));
}
// Same, but wrapping round (for Conic).
vec3 cyclicAt(float t) {
  if (u_ncol <= 1) return u_pal[0];
  float x = fract(t) * float(u_ncol);
  int i = int(x) % u_ncol;
  int j = (i + 1) % u_ncol;
  float e = mix(0.01, 0.5, min(1.0, u_soft * 1.6));
  return mix(u_pal[i], u_pal[j], smoothstep(0.5 - e, 0.5 + e, fract(x)));
}

void main() {
  // Story space: x 0..aspect, y 0..1 with y pointing down.
  vec2 q = vec2(gl_FragCoord.x / u_res.x * u_aspect, 1.0 - gl_FragCoord.y / u_res.y);
  vec2 c = vec2(u_aspect * 0.5, 0.5);
  vec2 p = rot(u_rot) * (q - c) / u_scale + c;
  if (u_warp > 0.0) {
    vec2 w = vec2(fbm(p * 2.2 + 3.1, 11u, 4), fbm(p * 2.2 + 8.7, 23u, 4)) - 0.5;
    p += w * u_warp * 0.6;
  }

  vec3 lab;
  if (u_style == 0) {
    // Mesh blobs: inverse-distance blend, pure colour at each centre.
    float baseW = 0.35;
    vec3 acc = u_base * baseW;
    float wsum = baseW;
    float pw = mix(2.4, 1.0, u_soft);
    for (int i = 0; i < ${MAX_BLOBS}; i++) {
      if (i >= u_count) break;
      vec2 d = p - u_blob[i].xy;
      float r = u_blob[i].z;
      float w = pow(r * r / (dot(d, d) + 1e-4), pw);
      acc += u_col[i] * w;
      wsum += w;
    }
    lab = acc / wsum;
  } else if (u_style == 1) {
    // Soft glow: a few huge Gaussian glows laid over the base colour.
    lab = u_base;
    float sig = mix(0.55, 0.85, u_soft);
    for (int i = 0; i < ${MAX_BLOBS}; i++) {
      if (i >= u_count) break;
      vec2 d = p - u_blob[i].xy;
      float r = u_blob[i].z * sig;
      lab = mix(lab, u_col[i], 0.9 * exp(-dot(d, d) / (2.0 * r * r)));
    }
  } else if (u_style == 2) {
    // Organic: shapes painted on top of each other, edges bent by noise.
    lab = u_base;
    float s = mix(0.003, 0.07, u_soft);
    for (int i = 0; i < ${MAX_BLOBS}; i++) {
      if (i >= u_count) break;
      vec2 n = vec2(fbm(p * 2.4 + float(i) * 7.13, 31u, 3), fbm(p * 2.4 + float(i) * 3.71 + 5.0, 47u, 3)) - 0.5;
      float d = length(p + n * 0.45 - u_blob[i].xy);
      float r = u_blob[i].z;
      lab = mix(lab, u_col[i], 1.0 - smoothstep(r - s, r + s, d));
    }
  } else if (u_style == 3) {
    // Flow: noise bent by noise bent by noise, stretched, mapped through the palette.
    vec2 fp = p * vec2(1.0, 0.5) * 2.4;
    vec2 a = vec2(fbm(fp, 61u, 5), fbm(fp + vec2(5.2, 1.3), 67u, 5));
    vec2 b = vec2(fbm(fp + 4.0 * a + vec2(1.7, 9.2), 71u, 5), fbm(fp + 4.0 * a + vec2(8.3, 2.8), 73u, 5));
    lab = gradientAt(smoothstep(0.22, 0.78, fbm(fp + 4.0 * b, 79u, 5)));
  } else if (u_style == 4) {
    float ang = radians(u_angle);
    vec2 dir = vec2(cos(ang), sin(ang));
    float ext = abs(dir.x) * u_aspect + abs(dir.y);
    lab = gradientAt(dot(p - c, dir) / ext + 0.5);
  } else {
    vec2 d = p - u_centre * vec2(u_aspect, 1.0);
    if (u_style == 5) lab = gradientAt(length(d) / 0.8);
    else lab = cyclicAt(atan(d.y, d.x) / 6.2831853 + u_angle / 360.0);
  }

  // Colour adjustments, in OKLab.
  lab.x = (lab.x - 0.55) * (1.0 + u_contrast) + 0.55 + u_bright * 0.25;
  lab.yz *= 1.0 + u_sat;
  vec3 rgb = linearToSrgb(oklabToLinear(lab));

  // Iridescence: thin-film rainbow bands that follow colour changes and are
  // strongest along edges.
  if (u_iriStr > 0.0) {
    float edge = length(vec2(length(dFdx(lab)), length(dFdy(lab)))) * u_res.y * 0.05;
    float f = lab.x * 2.0 + (lab.y + lab.z) * 3.0;
    float phase = f * u_iriFreq + u_iriHue + edge * 0.3;
    vec3 rainbow = 0.5 + 0.5 * cos(6.2831853 * (phase + vec3(0.0, 0.33, 0.67)));
    float k = u_iriStr * (0.3 + 0.7 * smoothstep(0.0, 0.6, edge));
    // Tint darks (multiply-like) and lighten brights (screen-like), so the
    // rainbow shows on every tone instead of only washing things out.
    float lum = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
    vec3 holo = mix(rgb * (0.35 + 1.3 * rainbow), 1.0 - (1.0 - rgb) * (1.0 - rainbow), lum);
    rgb = mix(rgb, clamp(holo, 0.0, 1.0), min(1.0, k));
  }
  outColor = vec4(rgb, 1.0);
}`

export const POST = `#version 300 es
precision highp float;
precision highp int;
${COMMON}
uniform sampler2D u_tex;
uniform vec2 u_texSize;
uniform vec2 u_res;
uniform float u_aspect;
uniform float u_blur;
uniform int u_htOn;
uniform float u_htCell;
uniform float u_htAngle;
uniform int u_htShape;
uniform int u_htMode;
uniform float u_vigStr;
uniform float u_vigSize;
uniform int u_grainOn;
uniform float u_grainAmt;
uniform float u_grainSize;
uniform int u_grainMono;
uniform int u_grainOnly;
out vec4 outColor;

vec3 tap(vec2 px) {
  px = clamp(px, vec2(0.5), u_res - 0.5);
  return texture(u_tex, px / u_texSize).rgb;
}
// The field colour at a pixel, optionally blurred (spiral of samples).
vec3 sampleAt(vec2 px) {
  if (u_blur <= 0.0) return tap(px);
  float rad = u_blur * u_res.y;
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 32; i++) {
    float fi = float(i) + 0.5;
    float a = fi * 2.3999632;
    acc += tap(px + vec2(cos(a), sin(a)) * sqrt(fi / 32.0) * rad);
  }
  return acc / 32.0;
}
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

// Story pixels (1080×1920, y down) <-> this canvas's pixels (y up).
vec2 toStory(vec2 fc) { return vec2(fc.x, u_res.y - fc.y) * (1920.0 / u_res.y); }
vec2 toFrag(vec2 sp) { vec2 v = sp * (u_res.y / 1920.0); return vec2(v.x, u_res.y - v.y); }

// One halftone screen. ch < 0: dot size from brightness; 0/1/2: cyan/magenta/yellow ink.
float screenMask(vec2 sp, float angDeg, int ch, out vec3 cellColour) {
  float a = radians(angDeg);
  mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
  vec2 g = R * sp / u_htCell;
  vec2 id = floor(g) + 0.5;
  vec2 local = g - id;
  cellColour = sampleAt(toFrag(transpose(R) * (id * u_htCell)));
  float v;
  if (ch < 0) {
    float L = luma(cellColour);
    v = u_htMode == 0 ? L : 1.0 - L;
  } else {
    v = 1.0 - cellColour[ch];
  }
  float d, size;
  if (u_htShape == 0) { d = length(local); size = sqrt(v) * 0.62; }
  else if (u_htShape == 1) { d = max(abs(local.x), abs(local.y)); size = sqrt(v) * 0.5; }
  else { d = abs(local.y); size = v * 0.5; }
  float aa = fwidth(d) * 0.75 + 1e-4;
  return 1.0 - smoothstep(size - aa, size + aa, d);
}

vec3 grainValue(vec2 sp) {
  ivec2 cell = ivec2(floor(sp / u_grainSize));
  vec3 n = vec3(pcg3d(uvec3(uvec2(cell + 4096), u_seed ^ 0x9e3779b9u))) / 4294967295.0 - 0.5;
  if (u_grainMono == 1) n = vec3(n.x);
  // When a grain is smaller than a pixel (small preview), soften it the way a
  // shrunk-down export would look.
  float cellPx = u_grainSize * u_res.y / 1920.0;
  return 0.5 + n * u_grainAmt * min(1.0, cellPx);
}
vec3 overlay(vec3 b, vec3 g) { return mix(2.0 * b * g, 1.0 - 2.0 * (1.0 - b) * (1.0 - g), step(0.5, b)); }

void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 sp = toStory(fc);
  if (u_grainOnly == 1) {
    outColor = vec4(grainValue(sp), 1.0);
    return;
  }

  vec3 col;
  if (u_htOn == 1) {
    vec3 cc;
    if (u_htMode == 2) {
      float cy = screenMask(sp, u_htAngle + 15.0, 0, cc);
      float mg = screenMask(sp, u_htAngle + 75.0, 1, cc);
      float ye = screenMask(sp, u_htAngle, 2, cc);
      col = vec3(1.0 - cy * 0.92, 1.0 - mg * 0.92, 1.0 - ye * 0.92) * vec3(0.99, 0.98, 0.96);
    } else {
      float m = screenMask(sp, u_htAngle, -1, cc);
      vec3 base = u_htMode == 0 ? cc * 0.1 : mix(cc, vec3(1.0), 0.88);
      col = mix(base, cc, m);
    }
  } else {
    col = sampleAt(fc);
  }

  if (u_vigStr > 0.0) {
    vec2 q = vec2(fc.x / u_res.x, 1.0 - fc.y / u_res.y) - 0.5;
    q.x *= u_aspect;
    float d = length(q) / length(vec2(u_aspect * 0.5, 0.5));
    float inner = mix(0.95, 0.15, u_vigSize);
    col *= 1.0 - smoothstep(inner, inner + 0.75, d) * u_vigStr;
  }

  if (u_grainOn == 1) col = overlay(col, grainValue(sp));
  col += (rand(fc) - 0.5) / 255.0; // hides banding in smooth gradients
  outColor = vec4(col, 1.0);
}`
