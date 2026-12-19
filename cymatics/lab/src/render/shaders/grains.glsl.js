// Grain passes. State (two RGBA32F textures, MRT ping-pong, one texel per grain):
//   pos = (x, y, hop, id)   id = plate + 16·species (0 sand, 1 powder); id = −1: unused texel
//   vel = (vx, vy, vz, seed)
// hop is how far off the plate the grain is: 0 at rest, up to moveRef while it hops in place
// (Γ above the threshold), the real height (plate units) in a ballistic flight (a throw). A flight
// is marked by vz ≠ 0. seed is a 24-bit integer re-drawn whenever the grain hops or lands, so the
// glints it makes twinkle as grains hop and hold still once they settle.
import { FS_HEADER, VS_HEADER, COMMON, POSTS } from './common.glsl.js'
import { FIELD_SAMPLING } from './field.glsl.js'

// The splat atlas: one T×T tile per plate (cols × rows tiles), tile p at ((p mod cols)·T,
// ⌊p / cols⌋·T); its texel (i, j) covers plate coords −½ + ([i, i + 1), [j, j + 1)) / T.
// A sheet's tile wraps around (its squares are welded edge to edge): uSplatLayout.w has bit p set,
// and every lookup below wraps instead of clamping.
export const SPLAT_LAYOUT = /* glsl */ `
uniform ivec4 uSplatLayout;   // T (one plate's tile, texels), cols, rows, wrap (bit p: plate p is a sheet)
ivec2 splatOrigin(int plate) {
  return ivec2(plate % uSplatLayout.y, plate / uSplatLayout.y) * uSplatLayout.x;
}
bool splatWraps(int plate) { return ((uSplatLayout.w >> plate) & 1) != 0; }
// a texel of a plate's tile by its index in the tile: wrapped for a sheet, clamped otherwise
ivec2 tileTexel(int plate, ivec2 ij) {
  int T = uSplatLayout.x;
  if (splatWraps(plate)) ij -= ivec2(floor(vec2(ij) / float(T))) * T;
  else ij = clamp(ij, ivec2(0), ivec2(T - 1));
  return splatOrigin(plate) + ij;
}
// atlas uv of plate coords xi on a plate's tile, kept half a texel inside the tile (filtering
// never reads the neighbouring plate)
vec2 splatUv(int plate, vec2 xi) {
  float T = float(uSplatLayout.x);
  vec2 s = clamp((xi + 0.5) * T, 0.5, T - 0.5);
  return (vec2(splatOrigin(plate)) + s) / (vec2(uSplatLayout.yz) * T);
}
ivec2 splatTexel(int plate, vec2 xi) {
  return tileTexel(plate, ivec2(floor((xi + 0.5) * float(uSplatLayout.x))));
}
// a filtered lookup at plate coords: the sampler's own bilinear on a plate, a wrapped one on a sheet
vec4 splatSample(sampler2D t, int plate, vec2 xi) {
  if (!splatWraps(plate)) return texture(t, splatUv(plate, xi));
  vec2 s = (xi + 0.5) * float(uSplatLayout.x) - 0.5;
  vec2 fl = floor(s);
  vec2 f = s - fl;
  ivec2 i0 = ivec2(fl);
  vec4 a = texelFetch(t, tileTexel(plate, i0), 0);
  vec4 b = texelFetch(t, tileTexel(plate, i0 + ivec2(1, 0)), 0);
  vec4 c = texelFetch(t, tileTexel(plate, i0 + ivec2(0, 1)), 0);
  vec4 d = texelFetch(t, tileTexel(plate, i0 + ivec2(1, 1)), 0);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`

const STATE_OUT = /* glsl */ `
layout(location = 0) out vec4 outPos;
layout(location = 1) out vec4 outVel;
`

// A fresh sprinkle: each plate's range of texels spread evenly over its plate, at rest.
export const INIT_FS = /* glsl */ `${FS_HEADER}
${COMMON}
uniform ivec2 uGrainSize;
uniform vec4 uRangeEnd;      // end index (exclusive) of each plate's grains, cumulative
uniform vec4 uPowderStart;   // first powder index of each plate's range
uniform ivec4 uPlateShape;   // 0 square, 1 circle, 2 sheet (no edge: all of the square)
uniform uint uSeed;
uniform float uInset;        // plate units kept clear at the edge
${STATE_OUT}
void main() {
  ivec2 tc = ivec2(gl_FragCoord.xy);
  uint index = uint(tc.y * uGrainSize.x + tc.x);
  float fi = float(index);
  int plate = -1;
  for (int p = 0; p < 4; p++) {
    if (fi < uRangeEnd[p]) { plate = p; break; }
  }
  if (plate < 0) {
    outPos = vec4(0.0, 0.0, 0.0, -1.0);
    outVel = vec4(0.0);
    return;
  }
  int species = fi >= uPowderStart[plate] ? 1 : 0;
  vec4 r = rand4(index, 0u, uSeed, 7u);
  vec2 xi;
  if (uPlateShape[plate] == 2) {
    xi = r.xy - 0.5;
  } else if (uPlateShape[plate] == 1) {
    float rr = (0.5 - uInset) * sqrt(r.x);
    float a = TAU * r.y;
    xi = rr * vec2(cos(a), sin(a));
  } else {
    xi = (r.xy - 0.5) * (1.0 - 2.0 * uInset);
  }
  float seed = float(pcg(index * 2654435761u ^ uSeed) >> 8u);
  outPos = vec4(xi, 0.0, float(plate + 16 * species));
  outVel = vec4(0.0, 0.0, 0.0, seed);
}
`

// One step of the sand physics (per grain):
//   Γ = √(2V). Sand hops only where Γ > threshold. A hop moves it by a random step
//   ∝ spacing · √(Γ − threshold) · hop, plus a drift down −∇V normalised by the plate's mean |∇V|,
//   ∝ spacing · drift. Below the threshold it stays put unless its pile is steeper than the angle
//   of repose (slope from the previous frame's trail), then it slides down. Powder (species 1)
//   drifts up +∇V toward the loud places and moves with V even below the threshold. A throw
//   (onset) launches a fraction of the grains on ballistic flights. Grains stay on the plate and
//   off the bolt. On a sheet there is no edge: a grain leaving its square enters the next one, which
//   is the same square (it wraps), and it keeps off the nearest post.
export const STEP_FS = /* glsl */ `${FS_HEADER}
${COMMON}
${FIELD_SAMPLING}
${SPLAT_LAYOUT}
uniform sampler2D uPos;
uniform sampler2D uVel;
uniform sampler2D uPile;      // the trail: R = resting sand, grains per splat texel
uniform ivec2 uGrainSize;
uniform uint uFrame;
uniform uint uSeed;
uniform float uStepScale;     // dt · 60 · speed (1 at real speed and 60 steps a second)
uniform float uDt;            // seconds · speed, for flights
uniform vec4 uSand;           // threshold, hop, drift, tan(angle of repose)
uniform vec4 uSand2;          // slide (texels per step), powder drift, powder jitter, gravity (plate units / s²)
uniform vec4 uGrain;          // pile height per grain per texel (plate units), max step (× spacing), moveRef, bounce
uniform float uThrow;         // fraction of grains thrown this step
uniform vec2 uThrowSpeed;     // launch speed up and out (plate units / s)
uniform vec4 uDrive[4];       // per plate: unused, unused, bolt radius (plate units, 0 = none), unused
uniform sampler2D uPinMap;    // a photograph's develop: the trail as it was (R resting sand)…
uniform vec4 uPinAt;          // …and per plate the grains per texel above which sand lies still (0 = off)
${POSTS}
${STATE_OUT}

float pileAt(int plate, vec2 xi) { return splatSample(uPile, plate, xi).r; }
vec2 pileSlope(int plate, vec2 xi) {
  float h = 1.0 / float(uSplatLayout.x);
  float dx = pileAt(plate, xi + vec2(h, 0.0)) - pileAt(plate, xi - vec2(h, 0.0));
  float dy = pileAt(plate, xi + vec2(0.0, h)) - pileAt(plate, xi - vec2(0.0, h));
  return vec2(dx, dy) * uGrain.x / (2.0 * h);
}
vec2 limitStep(vec2 s, float maxLen) {
  float l = length(s);
  return l > maxLen ? s * (maxLen / l) : s;
}

void main() {
  ivec2 tc = ivec2(gl_FragCoord.xy);
  vec4 P = texelFetch(uPos, tc, 0);
  vec4 Q = texelFetch(uVel, tc, 0);
  if (P.w < -0.5) { outPos = P; outVel = Q; return; }
  int id = int(P.w + 0.5);
  int plate = id & 15;
  int species = id >> 4;
  uint index = uint(tc.y * uGrainSize.x + tc.x);
  vec4 ra = rand4(index, uFrame, uSeed, 1u);
  vec4 rb = rand4(index, uFrame, uSeed, 2u);

  vec2 xi = P.xy;
  float hop = P.z;
  vec3 v = Q.xyz;
  bool reroll = false;
  vec4 st = statsOf(plate);
  float spacing = spacingOf(st);
  float gradNorm = 1.0 / max(st.y, 1e-12);
  float maxStep = uGrain.y * spacing;

  if (v.z != 0.0) {
    // in flight
    xi += v.xy * uDt;
    hop += v.z * uDt;
    v.z -= uSand2.w * uDt;
    if (v.z == 0.0) v.z = -1e-7;
    if (hop <= 0.0) { hop = 0.0; v = vec3(0.0); reroll = true; }
  } else if (uThrow > 0.0 && rb.w < uThrow) {
    float a = TAU * rb.x;
    v = vec3(vec2(cos(a), sin(a)) * uThrowSpeed.y * rb.y, uThrowSpeed.x * (0.35 + 0.65 * rb.z));
    hop = 1e-6;
    reroll = true;
  } else {
    vec4 f = fieldAt(plate, xi);
    float V = max(f.x, 0.0);
    if (species == 0) {
      float exc = sqrt(2.0 * V) - uSand.x;
      // a photograph's develop: salt that already lay in a line stays in it
      if (exc > 0.0 && uPinAt[plate] > 0.0 && splatSample(uPinMap, plate, xi).r > uPinAt[plate]) exc = 0.0;
      if (exc > 0.0) {
        vec2 down = -f.yz * gradNorm;
        vec2 s = spacing * (uSand.y * sqrt(exc) * sqrt(uStepScale) * gauss2(ra.xy) + uSand.z * uStepScale * down);
        xi += limitStep(s, maxStep);
        hop = min(exc, 1.0) * uGrain.z;
        reroll = ra.z < min(1.0, exc);
      } else {
        hop = 0.0;
        vec2 sl = pileSlope(plate, xi);
        float m = length(sl);
        if (m > uSand.w) {
          float k = clamp((m - uSand.w) / uSand.w, 0.0, 1.0);
          xi -= sl / m * (k * uSand2.x * (0.5 + 0.5 * ra.w) / float(uSplatLayout.x));
        }
      }
    } else {
      float mob = V / (V + st.x + 1e-12);
      vec2 up = f.yz * gradNorm;
      vec2 s = spacing * mob * (uSand2.y * uStepScale * up + uSand2.z * sqrt(uStepScale) * gauss2(ra.xy));
      xi += limitStep(s, maxStep);
      hop = mob > 0.05 ? mob * uGrain.z : 0.0;
      reroll = ra.z < 0.5 * mob;
    }
  }

  // off the bolts (the nearest post's)
  bool sheet = uPlateShape[plate] == 2;
  vec4 dr = uDrive[plate];
  if (dr.z > 0.0) {
    vec2 d = postOffset(plate, xi, sheet);
    float r = length(d);
    if (r < dr.z) xi += (r > 1e-7 ? d / r : vec2(1.0, 0.0)) * (dr.z + (dr.z - r) * uGrain.w + 1e-4) - d;
  }
  // on the plate, with a small inward bounce; a sheet wraps
  float lim = 0.5 - 2e-4;
  if (sheet) {
    xi -= floor(xi + 0.5);
  } else if (uPlateShape[plate] == 1) {
    float r = length(xi);
    if (r > lim) {
      vec2 n = xi / r;
      xi = n * max(lim - (r - lim) * uGrain.w, 0.0);
      float vn = dot(v.xy, n);
      if (vn > 0.0) v.xy -= (1.0 + uGrain.w) * vn * n;
    }
  } else {
    if (abs(xi.x) > lim) { xi.x = sign(xi.x) * max(lim - (abs(xi.x) - lim) * uGrain.w, 0.0); v.x = -v.x * uGrain.w; }
    if (abs(xi.y) > lim) { xi.y = sign(xi.y) * max(lim - (abs(xi.y) - lim) * uGrain.w, 0.0); v.y = -v.y * uGrain.w; }
  }

  float seed = Q.w;
  if (reroll) seed = float(pcg(index * 747796405u + uFrame * 2891336453u + uSeed) >> 8u);
  if (any(isnan(xi)) || any(isinf(xi)) || isnan(hop) || any(isnan(v))) {
    xi = P.xy; hop = 0.0; v = vec3(0.0);
  }
  outPos = vec4(xi, hop, P.w);
  outVel = vec4(v, seed);
}
`

// Density splat: every grain as a 1-pixel point, added into a fresh half-float target, on its
// plate's tile of the splat atlas: R resting sand, G moving sand (hopping or flying), B powder,
// A Σ seed/2²⁴ of the resting sand (a per-texel hash for glints, copied rather than averaged by
// the trail).
export const SPLAT_VS = /* glsl */ `${VS_HEADER}
${SPLAT_LAYOUT}
uniform sampler2D uPos;
uniform sampler2D uVel;
uniform ivec2 uGrainSize;
uniform float uMoveRef;
out vec4 vSplat;
void main() {
  int i = gl_VertexID;
  ivec2 tc = ivec2(i % uGrainSize.x, i / uGrainSize.x);
  vec4 P = texelFetch(uPos, tc, 0);
  vec4 Q = texelFetch(uVel, tc, 0);
  gl_PointSize = 1.0;
  if (P.w < -0.5) {
    gl_Position = vec4(-3.0, -3.0, 0.0, 1.0);
    vSplat = vec4(0.0);
    return;
  }
  int id = int(P.w + 0.5);
  int plate = id & 15;
  float sand = (id >> 4) == 0 ? 1.0 : 0.0;
  float move = Q.z != 0.0 ? 1.0 : clamp(P.z / uMoveRef, 0.0, 1.0);
  float rest = sand * (1.0 - move);
  vSplat = vec4(rest, sand * move, 1.0 - sand, rest * Q.w * (1.0 / 16777216.0));
  float T = float(uSplatLayout.x);
  vec2 pix = vec2(splatOrigin(plate)) + clamp((P.xy + 0.5) * T, 0.0, T - 0.5);
  gl_Position = vec4(pix / (vec2(uSplatLayout.yz) * T) * 2.0 - 1.0, 0.0, 1.0);
}
`

export const SPLAT_FS = /* glsl */ `${FS_HEADER}
in vec4 vSplat;
layout(location = 0) out vec4 outSplat;
void main() {
  outSplat = vSplat;
}
`

// Trail: an exponential moving average of the splat, per channel (uA = 1 copies: the seed channel,
// so a still texel keeps a still hash).
export const TRAIL_FS = /* glsl */ `${FS_HEADER}
uniform sampler2D uD;
uniform sampler2D uT;
uniform vec4 uA;
layout(location = 0) out vec4 outT;
void main() {
  ivec2 tc = ivec2(gl_FragCoord.xy);
  outT = mix(texelFetch(uT, tc, 0), texelFetch(uD, tc, 0), uA);
}
`

// Legibility, per plate: the share of the sand that lies in lines. Three passes on a grid of 8×8
// blocks of the trail atlas (G = T/8 blocks per tile side), then sums down to one texel per tile:
//   LEG_DOWN_FS    each block: (sand, the share of the block on the plate, resting sand, 0); sand
//                  is resting + moving (a hopping grain is fuzz, not a line)
//   LEG_SMOOTH_FS  the density smoothed (Gaussian, σ = 1 block) and its gradient: (s, ∂s/∂x, ∂s/∂y,
//                  the block's density); blocks off the plate take the centre's value (no false edge)
//   LEG_LINE_FS    a block is dense when s > uDense × the plate's mean, and line-like as far as its
//                  edges are coherent: the structure tensor of ∇s over a window (σ = 1.5 blocks) is
//                  one-directional, ((μ₁ − μ₂)/(μ₁ + μ₂))², about 1 across a line and near 0 in a dot,
//                  a crossing or noise. Out: (sand, dense sand, dense area × coherence, dense area)
// SUM_FS then sums each level. Legibility = (the share of the sand that has gathered) × (the share
// of the gathered area that is line-like): by area, so a heavy pile where lines meet the edge
// doesn't outweigh the lines. An even sprinkle scores 0; thin lines score near 1; dots and fuzz low.
export const LEG_DOWN_FS = /* glsl */ `${FS_HEADER}
${COMMON}
${FIELD_SAMPLING}
${SPLAT_LAYOUT}
uniform sampler2D uTrail;
uniform int uPlates;
layout(location = 0) out vec4 outD;
void main() {
  ivec2 base = ivec2(gl_FragCoord.xy) * 8;
  int T = uSplatLayout.x;
  ivec2 tile = base / T;
  int p = tile.y * uSplatLayout.y + tile.x;
  if (p >= uPlates) {
    outD = vec4(0.0);
    return;
  }
  vec4 acc = vec4(0.0);
  for (int j = 0; j < 8; j++) {
    for (int i = 0; i < 8; i++) {
      ivec2 tc = base + ivec2(i, j);
      vec2 xi = (vec2(tc - tile * T) + 0.5) / float(T) - 0.5;
      if (plateSdf(p, xi) > 0.0) continue;
      vec4 t = texelFetch(uTrail, tc, 0);
      acc += vec4(t.r + t.g, 1.0, t.r, 0.0);
    }
  }
  outD = vec4(acc.x, acc.y / 64.0, acc.z, 0.0);
}
`

// (a sheet's tile wraps: its windows reach round to the far side, there is no edge)
const LEG_WRAP = /* glsl */ `
uniform ivec4 uSplatLayout;
bool legWraps(ivec2 tile) { return ((uSplatLayout.w >> (tile.y * uSplatLayout.y + tile.x)) & 1) != 0; }
ivec2 legWrap(ivec2 q, ivec2 lo) { return lo + q - lo - ivec2(floor(vec2(q - lo) / float(uG))) * uG; }
`

export const LEG_SMOOTH_FS = /* glsl */ `${FS_HEADER}
uniform sampler2D uD;
uniform int uG;
${LEG_WRAP}
layout(location = 0) out vec4 outS;
float densityAt(ivec2 q, float own) {
  vec4 v = texelFetch(uD, q, 0);
  return v.y >= 0.5 ? v.x / v.y : own;
}
void main() {
  ivec2 tc = ivec2(gl_FragCoord.xy);
  ivec2 lo = (tc / uG) * uG;
  ivec2 hi = lo + ivec2(uG - 1);
  vec4 c = texelFetch(uD, tc, 0);
  if (c.y < 0.5) {
    outS = vec4(0.0);
    return;
  }
  float own = c.x / c.y;
  bool wraps = legWraps(tc / uG);
  float s = 0.0;
  float gx = 0.0;
  float gy = 0.0;
  float wsum = 0.0;
  for (int j = -3; j <= 3; j++) {
    for (int i = -3; i <= 3; i++) {
      ivec2 q = tc + ivec2(i, j);
      if (wraps) q = legWrap(q, lo);
      float d = (q.x < lo.x || q.y < lo.y || q.x > hi.x || q.y > hi.y) ? own : densityAt(q, own);
      float x = float(i);
      float y = float(j);
      float w = exp(-0.5 * (x * x + y * y));
      s += w * d;
      gx += w * x * (d - own);
      gy += w * y * (d - own);
      wsum += w;
    }
  }
  outS = vec4(s / wsum, gx / wsum, gy / wsum, own);
}
`

export const LEG_LINE_FS = /* glsl */ `${FS_HEADER}
uniform sampler2D uD;
uniform sampler2D uS;
uniform sampler2D uTotals;
uniform int uG;
uniform float uDense;
${LEG_WRAP}
layout(location = 0) out vec4 outL;
void main() {
  ivec2 tc = ivec2(gl_FragCoord.xy);
  ivec2 tile = tc / uG;
  ivec2 lo = tile * uG;
  ivec2 hi = lo + ivec2(uG - 1);
  vec4 c = texelFetch(uD, tc, 0);
  if (c.y < 0.5) {
    outL = vec4(c.x, 0.0, 0.0, 0.0);
    return;
  }
  vec4 tot = texelFetch(uTotals, tile, 0);
  float mean = tot.x / max(tot.y, 1e-6);
  float jxx = 0.0;
  float jxy = 0.0;
  float jyy = 0.0;
  for (int j = -3; j <= 3; j++) {
    for (int i = -3; i <= 3; i++) {
      ivec2 q = legWraps(tile) ? legWrap(tc + ivec2(i, j), lo) : clamp(tc + ivec2(i, j), lo, hi);
      vec4 g = texelFetch(uS, q, 0);
      float x = float(i);
      float y = float(j);
      float w = exp(-(x * x + y * y) / 4.5);
      jxx += w * g.y * g.y;
      jxy += w * g.y * g.z;
      jyy += w * g.z * g.z;
    }
  }
  float tr = jxx + jyy;
  // divide before squaring (a fading trail leaves gradients near 1e-20, whose squares underflow),
  // and only where there is an edge at all: 0 × NaN would poison the sums
  float coherence = 0.0;
  if (tr > 1e-9 * mean * mean + 1e-30) {
    float a = (jxx - jyy) / tr;
    float b = 2.0 * jxy / tr;
    coherence = clamp(a * a + b * b, 0.0, 1.0);
  }
  float dense = texelFetch(uS, tc, 0).x > uDense * mean ? 1.0 : 0.0;
  outL = vec4(c.x, c.x * dense, c.y * dense * coherence, c.y * dense);
}
`

export const SUM_FS = /* glsl */ `${FS_HEADER}
uniform sampler2D uSrc;
uniform int uR;
layout(location = 0) out vec4 outSum;
void main() {
  ivec2 base = ivec2(gl_FragCoord.xy) * uR;
  vec4 acc = vec4(0.0);
  for (int j = 0; j < 8; j++) {
    if (j >= uR) break;
    for (int i = 0; i < 8; i++) {
      if (i >= uR) break;
      acc += texelFetch(uSrc, base + ivec2(i, j), 0);
    }
  }
  outSum = acc;
}
`

// Copies, for Grains.save() / restore(): the state (both attachments) and one texture.
export const COPY_STATE_FS = /* glsl */ `${FS_HEADER}
uniform sampler2D uPos;
uniform sampler2D uVel;
${STATE_OUT}
void main() {
  ivec2 tc = ivec2(gl_FragCoord.xy);
  outPos = texelFetch(uPos, tc, 0);
  outVel = texelFetch(uVel, tc, 0);
}
`
// a photograph's grains back on the plate (Grains.load): their places from uIn (x, y per grain, plate
// units), resting; each keeps a fresh sprinkle's id (its plate and species) and seed
export const LOAD_STATE_FS = /* glsl */ `${FS_HEADER}
uniform sampler2D uIn;
uniform sampler2D uPos;
uniform sampler2D uVel;
${STATE_OUT}
void main() {
  ivec2 tc = ivec2(gl_FragCoord.xy);
  outPos = vec4(texelFetch(uIn, tc, 0).xy, 0.0, texelFetch(uPos, tc, 0).w);
  outVel = vec4(0.0, 0.0, 0.0, texelFetch(uVel, tc, 0).w);
}
`
export const COPY_FS = /* glsl */ `${FS_HEADER}
uniform sampler2D uSrc;
layout(location = 0) out vec4 outC;
void main() {
  outC = texelFetch(uSrc, ivec2(gl_FragCoord.xy), 0);
}
`
