// Shared GLSL. Every shader starts with one of these headers: Apple GPUs run `mediump` as
// fp16, so precision is pinned to highp everywhere or the phone won't match the browser.

export const VS_HEADER = `#version 300 es
precision highp float;
precision highp int;
`

export const FS_HEADER = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`

// One triangle that covers the viewport; no vertex buffers needed.
export const FULLSCREEN_VS = `${VS_HEADER}
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`

// Hashing is integer PCG (identical bits on every GPU, no fract(sin()) precision traps), plus
// gradient noise with analytic derivatives and a 3x3 Voronoi.
export const COMMON = `
uvec3 pcg3(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
const float INV_U32 = 1.0 / 4294967296.0;
vec3 hash3(ivec2 c, uint salt) {
  uvec3 h = pcg3(uvec3(uint(c.x + 65536), uint(c.y + 65536), salt));
  return vec3(h) * INV_U32;
}
float hash1(ivec2 c, uint salt) { return hash3(c, salt).x; }
float hash1f(float x, uint salt) { return hash3(ivec2(int(floor(x)), 977), salt).x; }

vec2 ngrad(ivec2 c, uint salt) {
  float a = hash1(c, salt) * 6.2831853;
  return vec2(cos(a), sin(a));
}
// gradient noise: x = value (about -0.7..0.7), yz = d/dx, d/dy
vec3 noised(vec2 p, uint salt) {
  vec2 fl = floor(p);
  ivec2 i = ivec2(fl);
  vec2 f = p - fl;
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  vec2 ga = ngrad(i, salt);
  vec2 gb = ngrad(i + ivec2(1, 0), salt);
  vec2 gc = ngrad(i + ivec2(0, 1), salt);
  vec2 gd = ngrad(i + ivec2(1, 1), salt);
  float va = dot(ga, f);
  float vb = dot(gb, f - vec2(1.0, 0.0));
  float vc = dot(gc, f - vec2(0.0, 1.0));
  float vd = dot(gd, f - vec2(1.0, 1.0));
  float v = va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * (va - vb - vc + vd);
  vec2 d = ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd)
         + du * (u.yx * (va - vb - vc + vd) + vec2(vb, vc) - va);
  return vec3(v, d);
}
float noise(vec2 p, uint salt) { return noised(p, salt).x; }
float fbm3(vec2 p, uint salt) {
  float s = 0.0;
  float a = 0.5;
  for (int k = 0; k < 3; k++) {
    s += a * noise(p, salt + uint(k) * 31u);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    a *= 0.5;
  }
  return s;
}

// Voronoi: f1/f2 = distances to the nearest/second cell centre (cell units), to = vector from p
// to the nearest centre, rnd = three randoms for that cell (independent of its jitter).
struct Cell { float f1; float f2; vec2 to; vec3 rnd; };
Cell voronoi(vec2 p, uint salt, float jitter) {
  vec2 fl = floor(p);
  ivec2 c = ivec2(fl);
  vec2 f = p - fl;
  float f1 = 9.0;
  float f2 = 9.0;
  vec2 to = vec2(0.0);
  ivec2 best = c;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      ivec2 o = ivec2(i, j);
      vec3 h = hash3(c + o, salt);
      vec2 d = vec2(o) + 0.5 + (h.xy - 0.5) * jitter - f;
      float dd = dot(d, d);
      if (dd < f1) { f2 = f1; f1 = dd; to = d; best = c + o; }
      else if (dd < f2) { f2 = dd; }
    }
  }
  Cell r;
  r.f1 = sqrt(f1);
  r.f2 = sqrt(f2);
  r.to = to;
  r.rnd = hash3(best, salt ^ 0x9E3779B9u);
  return r;
}
float fresnel(float c, float f0) { return f0 + (1.0 - f0) * pow(1.0 - clamp(c, 0.0, 1.0), 5.0); }
// 1 below a, 0 above b (a < b). Never write smoothstep(b, a, x) for this: reversed edges are
// undefined in GLSL; browsers happen to compute it, Apple GPUs return garbage (dark spots).
float smoothfall(float a, float b, float x) { return 1.0 - smoothstep(a, b, x); }
`
