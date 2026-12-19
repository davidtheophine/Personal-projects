// The Schematic: the plate's instantaneous acceleration u(φ) = √2 (u0 cos φ + u1 sin φ) at a
// strobe phase φ, on a diverging map blue ↔ white (zero) ↔ crimson, with the nodal lines u(φ) = 0
// drawn as anti-aliased isolines (distance = |u| / |∇u|, in device px), a thin plate outline and
// the drive point. Square or circle plates (the first listed plate's shape clips the colour and
// draws the outline; each plate's lines are clipped to its own shape). Style 1 is the engraving:
// black hairlines (nodal lines only) on warm white paper, after Chladni's 1787 plates.
// Walls (uTiling): 1 a sheet's squares, sampled straight at the wall's coords (the sheet's field
// wraps and carries u's sign from square to square, so the colour flips where the posts do);
// 2 the print, each square one plate's picture placed by the rule, as the Sand view's print.
import { FS_HEADER, COMMON, TONEMAP, VIEW, POSTS } from './common.glsl.js'
import { FIELD_SAMPLING, FIELD_EVAL } from './field.glsl.js'

export const SCHEMATIC_FS = /* glsl */ `${FS_HEADER}
${COMMON}
${TONEMAP}
${VIEW}
${FIELD_SAMPLING}
${FIELD_EVAL}
uniform int uStyle;          // 0 phase colour, 1 engraving
uniform int uCount;          // plates drawn (the first gives the colour; each gets its own ink)
uniform ivec4 uList;         // which plates
${POSTS}
uniform float uPhase;        // strobe phase φ
uniform int uExact;          // 1: evaluate u from the tables (any zoom); 0: the shape textures
uniform float uLine;         // nodal line width, device px
uniform float uOutline;      // plate outline width, device px
uniform float uMarker;       // drive marker radius, device px
uniform vec3 uGround;        // around the plate (sRGB)
uniform vec3 uOutlineInk;    // sRGB
uniform vec3 uInks[4];       // nodal line inks (sRGB)
uniform vec3 uCold;          // linear sRGB: the far blue end
uniform vec3 uWarm;          // linear sRGB: the far crimson end
uniform vec3 uZero;          // linear sRGB: zero
uniform vec3 uPaper;         // engraving paper (sRGB)
uniform vec3 uInk;           // engraving ink (sRGB)
uniform int uTiling;         // 0 one plate; 1 a sheet's squares across the view; 2 the print
uniform int uRule;           // the print: 0 repeat, 1 mirror, 2 turn, 3 scatter
uniform int uTilePlates;     // the print: plates taking turns (1–4)
uniform vec4 uWallTurn;      // view → lattice, a 2×2 matrix by columns
uniform float uCrop;         // the print: the share of a square plate's side a tile shows
layout(location = 0) out vec4 outColor;

vec2 quarter(vec2 l, int k) {
  k = k & 3;
  return k == 0 ? l : k == 1 ? vec2(l.y, -l.x) : k == 2 ? -l : vec2(-l.y, l.x);
}
// the print: which plate a square shows and where in its picture (as SAND_FS's main)
int printTile(vec2 v, out vec2 xi) {
  vec2 cf = floor(v + 0.5);
  ivec2 c = ivec2(cf);
  vec2 l = v - cf;
  int n = clamp(uTilePlates, 1, 4);
  ivec2 b = n == 4 ? ivec2(2, 2) : ivec2(n, 1);
  ivec2 block = ivec2(floor(vec2(c) / vec2(b)));
  ivec2 inBlock = c - block * b;
  int p = inBlock.x + b.x * inBlock.y;
  xi = l;
  if (uRule == 1) {
    ivec2 odd = block & 1;
    if (odd.x == 1) { p = (b.x - 1 - inBlock.x) + b.x * inBlock.y; xi.x = -xi.x; }
    if (odd.y == 1) { p = (p % b.x) + b.x * (b.y - 1 - p / b.x); xi.y = -xi.y; }
  } else if (uRule == 2) {
    ivec2 m = c & 1;
    xi = quarter(l, m.y == 0 ? m.x : 3 - m.x);
  } else if (uRule == 3) {
    uint hc = pcg(uint(c.x + 65536) * 0x8DA6B343u ^ uint(c.y + 65536) * 0xD8163841u ^ 0x5Au);
    xi = quarter(l, int(hc & 3u));
    if ((hc & 4u) != 0u) xi.x = -xi.x;
  }
  return p;
}

vec3 shape(int p, int k, vec2 xi) {
  return uExact == 1 ? shapeEval(p, k, uBasisN[p], xi) : shapeAt(p, k, xi);
}

// coverage of an isoline of f (f, ∂f/∂x, ∂f/∂y) of width w device px
float isoline(vec3 f, float px, float w) {
  float d = abs(f.x) / max(length(f.yz), 1e-20) / px;
  float cov = 1.0 - smoothstep(max(w * 0.5 - 0.6, 0.0), w * 0.5 + 0.6, d);
  return cov * min(w, 1.0);
}

// the line field at phase φ: u(φ), falling back to u0 where the instantaneous field is almost
// flat everywhere (one shape, near cos φ = 0), so the figure never blinks out
vec3 lineField(int p, vec2 xi, float c, float s, out float useInst) {
  vec3 a = shape(p, 0, xi);
  vec3 b = uShapeK[p] > 1 ? shape(p, 1, xi) : vec3(0.0);
  vec2 e = uShapeEnergy[p];
  float amp = sqrt(c * c * e.x + s * s * e.y) / max(sqrt(e.x + e.y), 1e-20);
  useInst = smoothstep(0.08, 0.25, amp);
  return c * a + s * b;
}

// The ramp mixes sRGB-encoded values: mixing toward a neutral keeps each side's hue exactly (an OKLab
// mix drifts crimson's pale tints toward salmon, hue 0–5°), and the encoding is close to perceptual.
vec3 diverging(float t) {
  t = clamp(t, -1.0, 1.0);
  float m = pow(abs(t), 0.8);
  vec3 end = t < 0.0 ? uCold : uWarm;
  return mix(srgbEncode(uZero), srgbEncode(end), m);
}

void main() {
  vec2 xi = plateCoord();
  float px = pixelSize();
  int count = uCount;
  ivec4 list = uList;
  bool sheet = uTiling == 1;
  if (uTiling != 0) {
    vec2 v = mat2(uWallTurn.xy, uWallTurn.zw) * xi;
    if (sheet) {
      // the sheet's block (C squares a side) is the plate: plate units are blocks
      float C = float(clamp(uBlocks[list.x], 1, 4));
      xi = v / C;
      px /= C;
    } else {
      int p = printTile(v, xi);
      list = ivec4(p, 0, 0, 0);
      count = min(count, 1);
      if (uPlateShape[p] == 0) {
        xi *= uCrop;
        px *= uCrop;
      }
    }
  }
  int pFirst = count > 0 ? list.x : 0;
  float edge = plateSdf(pFirst, xi);
  float inside = 1.0 - smoothstep(-0.5 * px, 0.5 * px, edge);
  float c = cos(uPhase);
  float s = sin(uPhase);
  bool paper = uStyle == 1;
  vec3 col = paper ? uPaper : uGround;

  if (inside > 0.0 && count > 0) {
    int p0 = list.x;
    vec3 plateCol = uPaper;
    if (!paper) {
      vec4 st = statsOf(p0);
      float norm = 1.0 / max(sqrt(2.0 * st.w), 1e-12);
      vec3 a = shape(p0, 0, xi);
      vec3 b = uShapeK[p0] > 1 ? shape(p0, 1, xi) : vec3(0.0);
      float u = 1.41421356 * (c * a.x + s * b.x);
      plateCol = diverging(u * norm);
    }
    col = mix(col, plateCol, inside);
    // nodal lines, one ink per plate
    for (int i = 0; i < 4; i++) {
      if (i >= count) break;
      int p = list[i];
      if (uShapeK[p] < 1) continue;
      float useInst;
      vec3 f = lineField(p, xi, c, s, useInst);
      vec3 f0 = shape(p, 0, xi);
      float w = paper ? uLine * 0.8 : uLine;
      if (paper) w *= 0.85 + 0.3 * vnoise(xi * 9.0 + float(i) * 7.0, 61u);
      float onP = 1.0 - smoothstep(-0.5 * px, 0.5 * px, plateSdf(p, xi));
      float cov = mix(isoline(f0, px, w), isoline(f, px, w), useInst) * onP;
      vec3 ink = paper ? uInk : uInks[i];
      col = mix(col, ink, cov);
    }
    // the posts: a small ring around a dot
    float r = length(postOffset(p0, xi, sheet)) / px;
    float ring = 1.0 - smoothstep(0.5, 1.2, abs(r - uMarker));
    float pip = 1.0 - smoothstep(1.3, 2.1, r);
    vec3 markInk = paper ? uInk : uInks[0];
    col = mix(col, markInk, max(ring, pip) * inside);
  }
  // the plate's outline, just outside its edge
  float ol = edge / px - uOutline * 0.5;
  float outline = 1.0 - smoothstep(uOutline * 0.5 - 0.5, uOutline * 0.5 + 0.5, abs(ol));
  col = mix(col, paper ? uInk : uOutlineInk, outline);
  if (paper) {
    // paper: a faint, even tooth (no shading toward the edges)
    float tooth = vnoise(gl_FragCoord.xy * 0.45, 71u) * 0.6 + vnoise(gl_FragCoord.xy * 0.11, 72u) * 0.4;
    col *= 0.985 + 0.03 * tooth;
  }
  col += (hash1(ivec2(gl_FragCoord.xy), 93u) - 0.5) / 255.0;
  outColor = vec4(col, 1.0);
}
`
