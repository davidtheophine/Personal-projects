// The Look Lab's particles: every grain drawn on its own, as a point of light, a dot of paint or a
// glass bead, its colour and its glint following where it lies. Four passes into one half-float
// target the size of the picture, then a resolve into the canvas:
//   BODY    each grain (or each painted dot) as its form: sparks add light (round, or drawn out
//           along the rays); dots and beads are paint, laid over what is there (premultiplied)
//   CORE    the grains whose facet catches the light: a hard bright point, its colours a hair
//           apart toward the picture's edge (a lens's lateral colour)
//   SPIKE   the same glints' spikes, as thin lines (a cross, six points, or rays out from the
//           middle), each as long as the glint is bright, the colours parting toward the tips
//   RESOLVE the paint over the ground, the light added, highlights rolled toward white, sRGB
// Nothing glows or vignettes: all the light is in the particles.
//
// Where a grain lies sets three things (Spot):
//   on    how gathered it is: the pile's height under it against an even sprinkle's, from 0 (loose
//         salt) to 1 (in a line)
//   xi    where it is on the plate (the middle, the angle round it)
//   move  hopping or in flight (0 at rest)
// Placement: the grains as they lie (one in uStride, picked evenly), or a painter's dots on a
// jittered lattice (Painted) or in rings round the middle (Rings), each dot showing the salt under
// it on the plate with the most there.
import { FS_HEADER, VS_HEADER, COMMON } from './common.glsl.js'
import { SPLAT_LAYOUT } from './grains.glsl.js'

const SPOT = /* glsl */ `
${SPLAT_LAYOUT}
uniform sampler2D uPos;
uniform sampler2D uVel;
uniform sampler2D uHeight;     // the pile's height, mm (SandShade's height pass, splat atlas)
uniform ivec2 uGrainSize;
uniform int uGrains;           // grains in the texture
uniform int uStride;           // the grains as they lie: one in uStride
uniform int uPlace;            // 0 as they lie, 1 painted (a jittered lattice), 2 rings
uniform ivec2 uLattice;        // painted: columns, rows; rings: rings, slots per ring
uniform float uSpacing;        // painted, rings: dot to dot, plate units
uniform int uPlates;
uniform int uOnlyPlate;        // -1: every plate; else only this one (the site's Plates view: a picture a plate)
uniform ivec4 uPlateShape;     // 0 square, 1 circle, 2 sheet
uniform vec4 uMeanH;           // each plate's pile height under an even sprinkle, mm
uniform vec2 uGather;          // heights (× the even sprinkle's) where salt starts to count as in a line, and fully
uniform float uMoveRef;
uniform float uEdge;           // the dissolve: how far in from the plate's edge grains thin out (plate units; 0 a hard edge)
uniform float uLoose;          // the loose salt's share of a line's brightness (sparks) or of its dots (paint)
uniform float uMoveDim;        // a hopping grain's brightness against a still one's
uniform vec4 uView;            // the plate's centre (target px), px per plate unit, unused
uniform vec2 uTarget;          // the target's size, px

struct Spot {
  vec2 xi;
  int plate;
  float h;      // the pile's height under it, × an even sprinkle's
  float on;
  float move;
  float keep;
  uint id;
  uint facet;
};

float plateSdf(int p, vec2 xi) {
  if (uPlateShape[p] == 2) return -1.0;
  if (uPlateShape[p] == 1) return length(xi) - 0.5;
  vec2 d = abs(xi) - 0.5;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float gathered(float h) {
  return smoothstep(uGather.x, uGather.y, h);
}
float heightAt(int p, vec2 xi) {
  return texture(uHeight, splatUv(p, xi)).r / max(uMeanH[p], 1e-6);
}
// thinning toward the plate's edge, ragged, so the plate's outline doesn't read
float edgeKeep(int p, vec2 xi) {
  if (uEdge <= 0.0) return 1.0;
  float inside = -plateSdf(p, xi);
  if (inside > uEdge * 1.5) return 1.0;
  float n = vnoise(xi * 7.0 + 13.0, 0x2c1bu) - 0.5 + 0.5 * (vnoise(xi * 19.0, 0x71e5u) - 0.5);
  return smoothstep(0.0, uEdge, inside + n * uEdge * 0.9);
}
float unit(uint a, uint b) {
  return float(pcg(a * 0x9E3779B1u + b)) * INV_U32;
}

// the grain itself (where, which plate, moving or not), before the costlier lookups
bool fetchGrain(int vid, out Spot s) {
  int k = vid * uStride + (uStride > 1 ? int(pcg(uint(vid) ^ 0x5bd1e995u) % uint(uStride)) : 0);
  if (k >= uGrains) return false;
  ivec2 tc = ivec2(k % uGrainSize.x, k / uGrainSize.x);
  vec4 P = texelFetch(uPos, tc, 0);
  if (P.w < -0.5) return false;
  vec4 Q = texelFetch(uVel, tc, 0);
  int id = int(P.w + 0.5);
  s.plate = id & 15;
  if (s.plate >= uPlates) return false;
  if (uOnlyPlate >= 0 && s.plate != uOnlyPlate) return false;
  s.xi = P.xy;
  s.move = Q.z != 0.0 ? 1.0 : clamp(P.z / uMoveRef, 0.0, 1.0);
  s.id = uint(k);
  s.facet = uint(Q.w);
  s.h = 1.0;
  s.on = 0.0;
  s.keep = 1.0;
  return true;
}
void finishGrain(inout Spot s) {
  s.h = heightAt(s.plate, s.xi);
  s.on = gathered(s.h);
  s.keep = edgeKeep(s.plate, s.xi);
}

// a painted dot's place (its own jitter), before the salt under it is read
bool cellOf(int vid, out vec2 xi, out uint cell) {
  if (uPlace == 1) {
    int cols = uLattice.x;
    int cx = vid % cols;
    int cy = vid / cols;
    if (cy >= uLattice.y) return false;
    float rowH = uSpacing * 0.8660254;
    xi = vec2(-0.5 + (float(cx) + ((cy & 1) == 1 ? 0.5 : 0.0)) * uSpacing, -0.5 + float(cy) * rowH);
    cell = uint(cx) + 8192u * uint(cy);
    xi += (vec2(unit(cell, 1u), unit(cell, 2u)) - 0.5) * uSpacing * 0.16;
    return true;
  }
  int M = uLattice.y;
  int k = vid / M;
  int j = vid % M;
  if (k >= uLattice.x) return false;
  float r = (float(k) + 0.5) * uSpacing;
  int n = max(1, int(floor(TAU * r / uSpacing)));
  if (j >= n) return false;
  float th = (float(j) + unit(uint(k), 3u)) / float(n) * TAU;
  xi = r * vec2(cos(th), sin(th));
  cell = uint(k) * 4096u + uint(j) + 0x100000u;
  return true;
}
// the salt under a painted dot (five taps a third of a dot apart), on the plate with the most
bool readDot(vec2 xi, uint cell, out Spot s) {
  float best = 0.0;
  int bp = 0;
  bool any_ = false;
  float r = uSpacing * 0.33;
  for (int p = 0; p < 4; p++) {
    if (p >= uPlates) break;
    if (plateSdf(p, xi) > 0.0) continue;
    if (uOnlyPlate >= 0 && p != uOnlyPlate) continue;
    any_ = true;
    float h = 0.4 * heightAt(p, xi)
      + 0.15 * (heightAt(p, xi + vec2(r, 0.0)) + heightAt(p, xi - vec2(r, 0.0)) + heightAt(p, xi + vec2(0.0, r)) + heightAt(p, xi - vec2(0.0, r)));
    if (h > best) {
      best = h;
      bp = p;
    }
  }
  if (!any_) return false;
  s.xi = xi;
  s.plate = bp;
  s.h = best;
  s.on = gathered(best);
  s.move = 0.0;
  s.id = cell;
  s.facet = pcg(cell ^ 0x6a09e667u);
  // thin salt shows a dot now and then, as much as it lies there
  float thin = smoothstep(0.25, 1.1, best);
  s.keep = edgeKeep(bp, xi) * (s.on + (1.0 - s.on) * thin);
  return true;
}

bool place(int vid, out Spot s) {
  if (uPlace == 0) {
    if (!fetchGrain(vid, s)) return false;
    finishGrain(s);
    return true;
  }
  vec2 xi;
  uint cell;
  if (!cellOf(vid, xi, cell)) return false;
  return readDot(xi, cell, s);
}

// the spot's brightness against a line's: loose salt dimmer, hopping grains dimmer
float visibility(Spot s) {
  return mix(uLoose, 1.0, s.on) * mix(1.0, uMoveDim, s.move);
}

// Sparks are points, never a crowd: where the salt lies thick, fewer of its grains are drawn, so
// every point stays a point with dark between (a line is denser in points, not a white smear).
// uPointShare: the share of an even sprinkle's grains drawn (so many points per px², whatever the
// picture's size); uCrowd: how fast the share falls as the salt thickens.
uniform float uPointShare;
uniform float uCrowd;
float sparkShare(Spot s) {
  return min(1.0, uPointShare * pow(max(s.h, 0.3), -uCrowd)) * s.keep;
}

vec2 pxOf(vec2 xi) {
  return uView.xy + xi * uView.z;
}
vec4 clipOfPx(vec2 px) {
  return vec4(px / uTarget * 2.0 - 1.0, 0.0, 1.0);
}
`

// colour by position: a palette (dark → bright) read at a place set by where the spot lies
const COLOUR = /* glsl */ `
uniform int uColourBy;         // 0 lines (how gathered), 1 the middle (near it bright), 2 around it, 3 its plate
uniform vec3 uPalette[8];      // linear, dark → bright
uniform int uPaletteN;
uniform int uPaint;            // 1: each spot takes one swatch (paint); 0: blended (light)
uniform vec3 uAccent[4];
uniform int uAccentN;
uniform float uAccents;        // the share of spots in an accent colour
uniform float uBands;          // the palette repeats this many times over the range
uniform float uMix;            // each spot's own step along the palette

// 0 → 1 → 0 over two units
float pingpong(float x) {
  float f = fract(x * 0.5) * 2.0;
  return f < 1.0 ? f : 2.0 - f;
}
float placeOnPalette(Spot s) {
  if (uColourBy == 3) return uPlates > 1 ? float(s.plate) / float(uPlates - 1) : 1.0;
  if (uColourBy == 2) {
    float a = fract(atan(s.xi.y, s.xi.x) / TAU + 1.0);
    return pingpong(a * 2.0 * max(uBands, 1.0));
  }
  float t = uColourBy == 1 ? 1.0 - clamp(length(s.xi) / 0.5, 0.0, 1.0) : s.on;
  // bands count from the bright end: a line's core (or the middle) is always the brightest
  return uBands > 1.0 ? 1.0 - pingpong((1.0 - t) * uBands) : t;
}
vec3 paletteAt(float t) {
  int n = max(uPaletteN, 1);
  if (n < 2) return uPalette[0];
  if (uPaint == 1) return uPalette[clamp(int(floor(t * float(n))), 0, n - 1)];
  float x = clamp(t, 0.0, 1.0) * float(n - 1);
  int i = min(int(floor(x)), n - 2);
  return mix(uPalette[i], uPalette[i + 1], x - float(i));
}
vec3 colourOf(Spot s, out float accent) {
  float t = placeOnPalette(s);
  float r = unit(s.id, 11u);
  t = clamp(t + (r - 0.5) * uMix, 0.0, 0.9999);
  accent = 0.0;
  if (uAccentN > 0 && unit(s.id, 12u) < uAccents) {
    accent = 1.0;
    return uAccent[clamp(int(unit(s.id, 13u) * float(uAccentN)), 0, uAccentN - 1)];
  }
  return paletteAt(t);
}
`

// holographic foil: pink, lilac, blue, cyan, mint, round again (no orange, no yellow)
const FOIL = /* glsl */ `
vec3 foil(float h) {
  vec3 c0 = vec3(1.0, 0.42, 0.78);
  vec3 c1 = vec3(0.68, 0.5, 1.0);
  vec3 c2 = vec3(0.38, 0.6, 1.0);
  vec3 c3 = vec3(0.35, 0.95, 1.0);
  vec3 c4 = vec3(0.5, 1.0, 0.78);
  float x = fract(h) * 5.0;
  if (x < 1.0) return mix(c0, c1, x);
  if (x < 2.0) return mix(c1, c2, x - 1.0);
  if (x < 3.0) return mix(c2, c3, x - 2.0);
  if (x < 4.0) return mix(c3, c4, x - 3.0);
  return mix(c4, c0, x - 4.0);
}
`

// The glints. Each grain has a facet whose slope is drawn from the grain's seed (the sand re-draws
// it as the grain hops, so glints twinkle where salt moves and hold where it lies still). The
// light (overhead, round the lens; or a lamp, low to one side or circling) is seen from straight
// above: a grain glints when its facet sends the light into the lens, as near as the light's size.
const GLINT = /* glsl */ `
uniform int uLightMode;        // 0 overhead (round the lens), 1 a lamp at uLamp
uniform vec3 uLamp;            // plate units, z up
uniform float uFacet;          // how far the facets tilt (slope σ)
uniform float uShine;          // the light's size in slope: how many facets catch it
uniform float uGlintMin;
uniform int uGlints;           // 0: no glints at all
uniform float uPrism;
vec3 lightAt(vec2 xi) {
  return uLightMode == 0 ? vec3(0.0, 0.0, 1.0) : normalize(uLamp - vec3(xi, 0.0));
}
// how squarely a facet throws the light into the lens, 0 … 1
float facetGlint(Spot s, out vec2 slope) {
  vec3 H = normalize(lightAt(s.xi) + vec3(0.0, 0.0, 1.0));
  vec2 need = H.xy / H.z;
  vec2 u = vec2(float(pcg(s.facet * 0x9E3779B1u + s.id)), float(pcg(s.facet ^ (s.id * 0x85EBCA6Bu)))) * INV_U32;
  slope = gauss2(u) * uFacet;
  vec2 dv = slope - need;
  return exp(-dot(dv, dv) / (2.0 * uShine * uShine));
}
// a placed spot's glint: 0 if it doesn't catch the light (thinned at the edge, dimmer when loose)
float glintOf(Spot s, out vec2 slope) {
  slope = vec2(0.0);
  if (uGlints == 0) return 0.0;
  float g = facetGlint(s, slope);
  if (g < uGlintMin || unit(s.id, 24u) >= s.keep) return 0.0;
  g *= visibility(s);
  return g < uGlintMin ? 0.0 : g;
}
// the light's own white, a little of the grain's colour, and the foil's where the prism is on
vec3 glintTint(Spot s, vec2 slope) {
  float accent;
  vec3 c = colourOf(s, accent);
  float lum = max(max(c.r, c.g), max(c.b, 1e-4));
  vec3 t = mix(vec3(1.0), c / lum, 0.28);
  return mix(t, foil(unit(s.facet, 31u) + atan(slope.y, slope.x) / TAU), uPrism * 0.4);
}
// a glinting spot: false if this one doesn't catch the light (the cheap tests first)
bool glintAt(int vid, out Spot s, out float strength, out vec3 tint) {
  strength = 0.0;
  tint = vec3(0.0);
  vec2 slope;
  if (uPlace == 0) {
    if (!fetchGrain(vid, s)) return false;
    if (facetGlint(s, slope) < uGlintMin) return false;
    finishGrain(s);
  } else {
    vec2 xi;
    uint cell;
    if (!cellOf(vid, xi, cell)) return false;
    s.xi = xi;
    s.id = cell;
    s.facet = pcg(cell ^ 0x6a09e667u);
    if (facetGlint(s, slope) < uGlintMin) return false;
    if (!readDot(xi, cell, s)) return false;
  }
  strength = glintOf(s, slope);
  if (strength <= 0.0) return false;
  tint = glintTint(s, slope);
  return true;
}
`

// A spark's own light, the same in every pass that draws something of it (its body, its rays).
const LIGHT = /* glsl */ `
uniform int uForm;             // 0 spark, 1 dot, 2 bead
uniform float uSparkLight;     // an average spark's peak in a line
uniform float uVary;           // how unevenly bright the sparks are (0 all alike)
// 0 if it isn't drawn (thinned where the salt lies thick, and at the edge); otherwise its peak,
// and its colour: the palette's where it lies, a hair of foil where the prism is on
float sparkOf(Spot s, out vec3 c) {
  c = vec3(0.0);
  if (uForm != 0 || unit(s.id, 21u) >= sparkShare(s)) return 0.0;
  float accent;
  c = colourOf(s, accent);
  c *= mix(vec3(1.0), foil(unit(s.id, 23u)), uPrism * 0.6);
  // most dim, a few bright: (0.06 + 3u⁶) has a long tail (50× from the faintest to the brightest),
  // its mean about 0.49
  float u = unit(s.id, 22u);
  float b = mix(1.0, (0.06 + 3.0 * pow(u, 6.0)) / 0.4886, uVary);
  return uSparkLight * b * mix(visibility(s), 1.0, accent * 0.6);
}
`

const PREAMBLE = /* glsl */ `${VS_HEADER}
${COMMON}
${SPOT}
${COLOUR}
${FOIL}
${GLINT}
${LIGHT}
`

export const BODY_VS = /* glsl */ `${PREAMBLE}
uniform float uSizePx;         // a spark's width or a dot's diameter, px
uniform float uSmear;          // sparks drawn out along the rays from the middle (× their width)
uniform float uMaxPoint;
uniform float uDotShare;       // dots and beads: the share of the grains drawn (a picture drawn smaller than the rig's plate keeps its dots per px)
out vec3 vColour;
out vec3 vShape;               // spark: σ across, σ along, the rays' angle; dot: radius
out float vSize;               // the sprite, px
out vec3 vLightDir;            // for a bead's shading
void main() {
  Spot s;
  gl_PointSize = 0.0;
  gl_Position = vec4(-3.0, -3.0, 0.0, 1.0);
  vColour = vec3(0.0);
  vShape = vec3(1.0);
  vSize = 1.0;
  vLightDir = vec3(0.0, 0.0, 1.0);
  if (!place(gl_VertexID, s)) return;
  if (uForm == 0) {
    // light: a hard point, thinned where the salt lies thick so a line is points, not a smear
    vec3 c;
    float light = sparkOf(s, c);
    if (light <= 0.0) return;
    float sigma = max(0.42, uSizePx / 2.5);
    float along = sigma * (1.0 + uSmear * (0.4 + 0.6 * unit(s.id, 25u)));
    vShape = vec3(sigma, along, atan(s.xi.y, s.xi.x));
    vSize = min(uMaxPoint, ceil(max(sigma, along) * 6.0) + 1.0);
    // a streak keeps most of its peak
    vColour = c * light * sqrt(sigma / along);
  } else {
    float v = visibility(s);
    float accent;
    vec3 c = colourOf(s, accent);
    // paint: a dot is there or not (loose salt thins to fewer dots), never see-through
    float p = s.keep * (uPlace == 0 ? v * uDotShare : 1.0);
    if (unit(s.id, 21u) >= p) return;
    vShape = vec3(uSizePx * 0.5);
    vSize = min(uMaxPoint, ceil(uSizePx) + 2.0);
    vColour = c;
    // overhead light still shades a bead from a little above and to the left
    vLightDir = uLightMode == 0 ? normalize(vec3(-0.45, 0.5, 0.74)) : lightAt(s.xi);
  }
  gl_PointSize = vSize;
  gl_Position = clipOfPx(pxOf(s.xi));
}
`

export const BODY_FS = /* glsl */ `${FS_HEADER}
uniform int uForm;
uniform float uBeadShine;
in vec3 vColour;
in vec3 vShape;
in float vSize;
in vec3 vLightDir;
layout(location = 0) out vec4 outColor;
void main() {
  vec2 q = (gl_PointCoord - 0.5) * vec2(1.0, -1.0) * vSize;
  if (uForm == 0) {
    vec2 d = vec2(cos(vShape.z), sin(vShape.z));
    float al = dot(q, d);
    float ac = dot(q, vec2(-d.y, d.x));
    float i = exp(-0.5 * (ac * ac / (vShape.x * vShape.x) + al * al / (vShape.y * vShape.y)));
    if (i < 0.004) discard;
    outColor = vec4(vColour * i, 0.0);
    return;
  }
  float r = vShape.x;
  float dd = length(q);
  float a = clamp(r - dd + 0.5, 0.0, 1.0);
  if (a <= 0.0) discard;
  vec3 col = vColour;
  if (uForm == 2) {
    vec2 n2 = q / max(r, 0.5);
    float nz = sqrt(max(1.0 - dot(n2, n2), 0.0));
    vec3 N = vec3(n2, nz);
    vec3 L = vLightDir;
    float dif = max(dot(N, L), 0.0);
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    float sp = pow(max(dot(N, H), 0.0), 70.0);
    // glass: the colour lit from its side, a hard highlight, a darker rim where it turns away
    col = col * (0.22 + 0.78 * dif) * mix(0.45, 1.0, smoothstep(0.0, 0.45, nz)) + vec3(sp) * uBeadShine;
  }
  outColor = vec4(col * a, a);
}
`

// A glint's core: a hard point, its red and blue a hair either side of its green along the line
// from the picture's middle, more toward the edge (a real lens's lateral colour).
export const CORE_VS = /* glsl */ `${PREAMBLE}
uniform float uGlintLight;     // a glint's peak
uniform float uCorePx;         // the core's σ, px
uniform float uFringePx;       // the colours' parting at the plate's edge, px
uniform float uMaxPoint;
out vec3 vTint;
out vec4 vCore;                // σ, fringe px, the radial direction (x, y)
out float vSize;
void main() {
  Spot s;
  float strength;
  vec3 tint;
  gl_PointSize = 0.0;
  gl_Position = vec4(-3.0, -3.0, 0.0, 1.0);
  vTint = vec3(0.0);
  vCore = vec4(1.0, 0.0, 1.0, 0.0);
  vSize = 1.0;
  if (!glintAt(gl_VertexID, s, strength, tint)) return;
  float r = length(s.xi);
  vec2 dir = r > 1e-5 ? s.xi / r : vec2(1.0, 0.0);
  float fringe = uFringePx * uPrism * min(r / 0.5, 1.4);
  float sigma = uCorePx * (0.75 + 0.5 * sqrt(min(strength, 1.0)));
  vCore = vec4(sigma, fringe, dir);
  vTint = tint * strength * uGlintLight;
  vSize = min(uMaxPoint, ceil((sigma * 4.0 + fringe) * 2.0) + 1.0);
  gl_PointSize = vSize;
  gl_Position = clipOfPx(pxOf(s.xi));
}
`

export const CORE_FS = /* glsl */ `${FS_HEADER}
in vec3 vTint;
in vec4 vCore;
in float vSize;
layout(location = 0) out vec4 outColor;
void main() {
  vec2 q = (gl_PointCoord - 0.5) * vec2(1.0, -1.0) * vSize;
  vec2 off = vCore.zw * vCore.y;
  float k = -0.5 / (vCore.x * vCore.x);
  vec3 c = vec3(exp(dot(q - off, q - off) * k), exp(dot(q, q) * k), exp(dot(q + off, q + off) * k));
  c *= vTint * 1.6;
  if (max(c.r, max(c.g, c.b)) < 0.002) discard;
  outColor = vec4(c, 0.0);
}
`

// The rays, as thin quads: six vertices per spike, one to three spikes per point, so a long ray
// costs its own thin strip of pixels, not a square sprite round it. Every point bright enough has
// them, as through a star filter: a spark by its own light, a glint by its light and the spark's
// together, each spike as long as the point is bright on a log scale (rays from the middle grow
// toward the edge too, as a burst does). Along each ray its colour turns from the point's own
// through the foil's hues, from a place of its own (the light parting as through a grating).
export const SPIKE_VS = /* glsl */ `${PREAMBLE}
uniform float uGlintLight;
uniform float uStarPx;         // a bright point's spike, px (rays: at the plate's edge)
uniform int uStar;             // 1 a cross, 2 six points, 3 rays from the middle
uniform int uSpikeStride;      // one spot in this many is a candidate
uniform float uStarTurn;       // the cross's and six's turn, radians
uniform float uSpikePx;        // a spike's σ across, px
uniform float uRayFrom;        // a point's light below which it has no spikes
uniform float uRayLight;       // a spike's light at its root, × its point's
out vec4 vTint;                // the root's light; where on the foil the rainbow starts
out vec4 vSpike;               // px along, px across, the length forward, back
void main() {
  gl_Position = vec4(-3.0, -3.0, 0.0, 1.0);
  vTint = vec4(0.0);
  vSpike = vec4(0.0, 0.0, 1.0, 1.0);
  int lines = uStar == 1 ? 2 : uStar == 2 ? 3 : 1;
  int corner = gl_VertexID % 6;
  int line = (gl_VertexID / 6) % lines;
  int cand = gl_VertexID / (6 * lines);
  int vid = cand * uSpikeStride + (uSpikeStride > 1 ? int(pcg(uint(cand) ^ 0x27d4eb2du) % uint(uSpikeStride)) : 0);
  Spot s;
  if (!place(vid, s)) return;
  vec3 c;
  float light = sparkOf(s, c);
  vec3 col = c * light;
  vec2 slope;
  float g = glintOf(s, slope);
  if (g > 0.0) {
    float G = g * uGlintLight;
    col += glintTint(s, slope) * G;
    light += G;
  }
  if (light < uRayFrom) return;
  float k = clamp(log2(light / uRayFrom) * 0.25, 0.0, 1.0);
  float r = length(s.xi);
  float len = uStarPx * sqrt(k) * (0.55 + 0.45 * unit(s.id, 41u));
  // a burst: short rays in the middle, the long ones round the edge and out into the dark
  if (uStar == 3) len *= 0.15 + 0.85 * pow(min(r / 0.5, 1.3), 1.5);
  if (len < 2.0) return;
  float th = uStar == 3 ? atan(s.xi.y, s.xi.x) + (unit(s.id, 42u) - 0.5) * 0.035 : uStarTurn + float(line) * PI / float(lines);
  vec2 d = vec2(cos(th), sin(th));
  vec2 n = vec2(-d.y, d.x);
  float fwd = len;
  float back = uStar == 3 ? len * 0.3 : len;
  float hw = uSpikePx * 4.2 + 0.75;
  // two triangles: (−back, −hw) (fwd, −hw) (fwd, hw), (−back, −hw) (fwd, hw) (−back, hw)
  float al = (corner == 1 || corner == 2 || corner == 4) ? fwd : -back;
  float ac = (corner == 2 || corner == 4 || corner == 5) ? hw : -hw;
  vSpike = vec4(al, ac, fwd, back);
  vTint = vec4(col * uRayLight, unit(s.id, 43u));
  gl_Position = clipOfPx(pxOf(s.xi) + d * al + n * ac);
}
`

export const SPIKE_FS = /* glsl */ `${FS_HEADER}
uniform int uStar;
uniform float uPrism;
uniform float uSpikePx;
in vec4 vTint;
in vec4 vSpike;
layout(location = 0) out vec4 outColor;
${FOIL}
void main() {
  float al = vSpike.x;
  float t = abs(al) / max(al >= 0.0 ? vSpike.z : vSpike.w, 1e-3);
  if (t >= 1.0) discard;
  // a hairline, a little softer toward its tip
  float sig = uSpikePx * (1.0 + 0.4 * t);
  float across = exp(-vSpike.y * vSpike.y / (2.0 * sig * sig)) * (uSpikePx / sig);
  float f = pow(1.0 - t, 1.5) * (al < 0.0 ? 0.7 : 1.0);
  vec3 root = vTint.rgb;
  float peak = max(root.r, max(root.g, root.b));
  // the colours part along it: the point's own at the root, then the foil's hues in turn, deep
  // (squared, so a ray is a coloured hairline, not a pastel one)
  vec3 hue = foil(vTint.a + t * 0.6);
  hue *= hue * peak;
  vec3 c = mix(root, hue, min(1.0, uPrism * 1.5) * smoothstep(0.0, 0.2, t)) * across * f;
  if (max(c.r, max(c.g, c.b)) < 0.0008) discard;
  outColor = vec4(c, 0.0);
}
`

// The picture: paint over the ground, light added, then the highlights rolled off toward white
// (light that overflows one channel spills into the others, as film does), and sRGB.
export const RESOLVE_FS = /* glsl */ `${FS_HEADER}
uniform sampler2D uHdr;
uniform ivec2 uOrigin;         // the target's corner in the canvas, device px
uniform vec3 uGround;          // linear
layout(location = 0) out vec4 outColor;
vec3 srgbEncode(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(pow(c, vec3(0.41666)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308))));
}
float knee(float x) {
  const float k = 0.82;
  return x < k ? x : k + (1.0 - k) * (1.0 - exp(-(x - k) / (1.0 - k)));
}
void main() {
  vec4 c = texelFetch(uHdr, ivec2(gl_FragCoord.xy) - uOrigin, 0);
  vec3 x = c.rgb + uGround * (1.0 - c.a);
  vec3 over = max(x - 1.0, 0.0);
  x += (over.r + over.g + over.b) * 0.34;
  outColor = vec4(srgbEncode(vec3(knee(x.r), knee(x.g), knee(x.b))), 1.0);
}
`
