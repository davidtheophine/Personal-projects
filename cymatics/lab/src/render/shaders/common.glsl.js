// Shared GLSL for every render pass. Materials are THREE.RawShaderMaterial with glslVersion
// THREE.GLSL3: three prepends `#version 300 es`, so no source here starts with #version.
//
// Precision is pinned to highp everywhere: Apple GPUs run mediump as fp16, and the phone must match
// the browser. Hashing is integer PCG (identical bits on every GPU, no fract(sin()) traps). Falling
// edges use smoothfall(a, b, x) = 1 - smoothstep(a, b, x): smoothstep with reversed edges is
// undefined in GLSL and returns garbage on iPhone GPUs.

export const VS_HEADER = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;
`

export const FS_HEADER = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;
`

// One triangle that covers the viewport, from gl_VertexID (the geometry has no attributes and a
// draw range of 3).
export const FULLSCREEN_VS = /* glsl */ `${VS_HEADER}
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`

export const COMMON = /* glsl */ `
const float PI = 3.14159265358979;
const float TAU = 6.28318530717959;
const float INV_U32 = 1.0 / 4294967296.0;

// PCG-family hashes (Jarzynski & Olano 2020).
uint pcg(uint v) {
  uint state = v * 747796405u + 2891336453u;
  uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}
uvec3 pcg3(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
uvec4 pcg4(uvec4 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  v ^= v >> 16u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  return v;
}
// Four uniform draws in [0, 1) for (grain index, frame, seed, salt).
vec4 rand4(uint index, uint frame, uint seed, uint salt) {
  return vec4(pcg4(uvec4(index, frame, seed ^ (salt * 0x9E3779B9u), salt + 0x632BE5ABu))) * INV_U32;
}
// Hash of a texel and a salt, three draws in [0, 1).
vec3 hash3(ivec2 c, uint salt) {
  return vec3(pcg3(uvec3(uint(c.x + 65536), uint(c.y + 65536), salt))) * INV_U32;
}
float hash1(ivec2 c, uint salt) { return hash3(c, salt).x; }

// Two independent standard normal draws (Box-Muller) from two uniforms.
vec2 gauss2(vec2 u) {
  float r = sqrt(-2.0 * log(max(u.x, 1e-7)));
  float a = TAU * u.y;
  return r * vec2(cos(a), sin(a));
}

// 1 below a, 0 above b (a < b). Never smoothstep(b, a, x).
float smoothfall(float a, float b, float x) { return 1.0 - smoothstep(a, b, x); }

// Value noise on an integer lattice (for fine material grain).
float vnoise(vec2 p, uint salt) {
  vec2 fl = floor(p);
  ivec2 i = ivec2(fl);
  vec2 f = p - fl;
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash1(i, salt);
  float b = hash1(i + ivec2(1, 0), salt);
  float c = hash1(i + ivec2(0, 1), salt);
  float d = hash1(i + ivec2(1, 1), salt);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
`

// Tone mapping: AgX (three.js / Filament / Blender) with exposure, then the sRGB transfer, so a
// RawShaderMaterial writes display-ready values into the canvas or an RGBA8 thumbnail target.
export const TONEMAP = /* glsl */ `
vec3 agxContrast(vec3 x) {
  vec3 x2 = x * x;
  vec3 x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
vec3 agx(vec3 color) {
  const mat3 SRGB_TO_REC2020 = mat3(
    vec3(0.6274, 0.0691, 0.0164),
    vec3(0.3293, 0.9195, 0.0880),
    vec3(0.0433, 0.0113, 0.8956));
  const mat3 REC2020_TO_SRGB = mat3(
    vec3(1.6605, -0.1246, -0.0182),
    vec3(-0.5876, 1.1329, -0.1006),
    vec3(-0.0728, -0.0083, 1.1187));
  const mat3 INSET = mat3(
    vec3(0.856627153315983, 0.137318972929847, 0.11189821299995),
    vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903),
    vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859));
  const mat3 OUTSET = mat3(
    vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826),
    vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294),
    vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
  const float MIN_EV = -12.47393;
  const float MAX_EV = 4.026069;
  color = SRGB_TO_REC2020 * color;
  color = INSET * color;
  color = max(color, 1e-10);
  color = clamp((log2(color) - MIN_EV) / (MAX_EV - MIN_EV), 0.0, 1.0);
  color = agxContrast(color);
  color = OUTSET * color;
  color = pow(max(vec3(0.0), color), vec3(2.2));
  color = REC2020_TO_SRGB * color;
  return clamp(color, 0.0, 1.0);
}
vec3 srgbEncode(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(pow(c, vec3(0.41666)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308))));
}
vec3 srgbDecode(vec3 c) {
  return mix(pow(c * 0.9478672986 + 0.0521327014, vec3(2.4)), c * 0.0773993808, vec3(lessThanEqual(c, vec3(0.04045))));
}
`

// OKLab, for colour ramps with even perceptual steps (the Schematic's diverging map).
export const OKLAB = /* glsl */ `
vec3 linearToOklab(vec3 c) {
  float l = 0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b;
  float m = 0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b;
  float s = 0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b;
  vec3 lms = pow(max(vec3(l, m, s), 0.0), vec3(1.0 / 3.0));
  return vec3(
    0.2104542553 * lms.x + 0.7936177850 * lms.y - 0.0040720468 * lms.z,
    1.9779984951 * lms.x - 2.4285922050 * lms.y + 0.4505937099 * lms.z,
    0.0259040371 * lms.x + 0.7827717662 * lms.y - 0.8086757660 * lms.z);
}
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
`

// A plate's posts (engine/plate.js makePlate): one per square of its block, C×C squares a side,
// listed by square (j·C + i); a plate with one post has C = 1 and its post first. The renderers
// (grains keep off a bolt, the sand draws them, the Schematic marks them) ask for the nearest.
export const POSTS = /* glsl */ `
uniform vec2 uPosts[64];     // 16 per plate, plate units
uniform ivec4 uBlocks;       // per plate: C, its block's squares a side (1–4)
// xi minus the nearest post: its own square's or a neighbour's (a post can wander near its
// square's edge, and what it draws must not stop at the seam); a sheet wraps to the nearest image
vec2 postOffset(int p, vec2 xi, bool wraps) {
  int C = clamp(uBlocks[p], 1, 4);
  if (wraps) xi -= floor(xi + 0.5);
  if (C == 1) {
    vec2 d = xi - uPosts[p * 16];
    if (wraps) d -= floor(d + 0.5);
    return d;
  }
  ivec2 sq = clamp(ivec2(floor((xi + 0.5) * float(C))), ivec2(0), ivec2(C - 1));
  vec2 best = vec2(1e9);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      ivec2 s = sq + ivec2(i, j);
      if (!wraps && (any(lessThan(s, ivec2(0))) || any(greaterThanEqual(s, ivec2(C))))) continue;
      ivec2 w = (s + C) % C;                           // both operands ≥ 0 (s ≥ −1)
      vec2 d = xi - uPosts[p * 16 + w.y * C + w.x];
      if (wraps) d -= floor(d + 0.5);
      if (dot(d, d) < dot(best, best)) best = d;
    }
  }
  return best;
}
`

// Plate-space view: a fragment at device pixel gl_FragCoord maps to plate coordinates
// xi = (gl_FragCoord.xy - uView.xy) / uView.z, where uView = (plate centre x, y in device px,
// device px per plate unit, unused). y is up, as in the plate (uv = xi + 0.5, v = 0 at the bottom).
export const VIEW = /* glsl */ `
uniform vec4 uView;
vec2 plateCoord() { return (gl_FragCoord.xy - uView.xy) / uView.z; }
float pixelSize() { return 1.0 / uView.z; }
// signed distance to the plate's square edge (plate units, negative inside)
float boxSdf(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
`
