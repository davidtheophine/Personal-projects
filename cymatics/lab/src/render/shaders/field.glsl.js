// Field passes: the per-plate 1D tables (pass A), the F×F field atlas with the dominant shapes
// (pass B, MRT) and the plate-means reduction. See Field.js for the layout.
import { FS_HEADER } from './common.glsl.js'

export const MAX_K = 8
export const MAX_N = 48

// Pass A. Output texel (j, row), row = (plate·maxK + k)·maxN + b:
//   T_kb(ξ_j)  = Σ_a W_k[a][b] φ_a(ξ_j)
//   T′_kb(ξ_j) = Σ_a W_k[a][b] φ′_a(ξ_j)
export const TABLES_FS = /* glsl */ `${FS_HEADER}
#define MAX_N ${MAX_N}
uniform sampler2D uW;      // R32F, texel (b, (plate·maxK + k)·maxN + a) = W_k[a][b]
uniform sampler2D uBasis;  // RG32F, texel (j, plate·maxN + a) = (φ_a(ξ_j), φ′_a(ξ_j))
uniform int uPlate;
uniform int uK;
uniform int uN;
uniform int uMaxK;
uniform int uMaxN;
layout(location = 0) out vec4 outT;
void main() {
  ivec2 tc = ivec2(gl_FragCoord.xy);
  int local = tc.y - uPlate * uMaxK * uMaxN;
  int k = local / uMaxN;
  int b = local - k * uMaxN;
  if (k >= uK || b >= uN) { outT = vec4(0.0); return; }
  int wRow0 = (uPlate * uMaxK + k) * uMaxN;
  int bRow0 = uPlate * uMaxN;
  vec2 acc = vec2(0.0);
  for (int a = 0; a < MAX_N; a++) {
    if (a >= uN) break;
    float w = texelFetch(uW, ivec2(b, wRow0 + a), 0).r;
    acc += w * texelFetch(uBasis, ivec2(tc.x, bRow0 + a), 0).xy;
  }
  outT = vec4(acc, 0.0, 0.0);
}
`

// Pass B, one plate's tile of the atlas. For each shape k:
//   u_k = Σ_b T_kb(x) φ_b(y),  ∂u_k/∂x = Σ_b T′_kb(x) φ_b(y),  ∂u_k/∂y = Σ_b T_kb(x) φ′_b(y)
// field  = (V, ∂V/∂x, ∂V/∂y, Σ|∇u_k|²) with V = Σ u_k²
// shape0 = (u0, ∂u0/∂x, ∂u0/∂y, 0), shape1 = (u1, ∂u1/∂x, ∂u1/∂y, 0)
export const FIELD_FS = /* glsl */ `${FS_HEADER}
#define MAX_K ${MAX_K}
#define MAX_N ${MAX_N}
uniform sampler2D uTables;  // RG32F (T, T′), width S
uniform sampler2D uBasis;   // RG32F (φ, φ′), width S
uniform int uPlate;
uniform int uK;
uniform int uN;
uniform int uS;
uniform int uF;
uniform int uMaxK;
uniform int uMaxN;
uniform ivec2 uOrigin;      // the tile's origin in the atlas
layout(location = 0) out vec4 outField;
layout(location = 1) out vec4 outShape0;
layout(location = 2) out vec4 outShape1;

vec2 rowAt(sampler2D t, int row, float s, bool exact) {
  if (exact) return texelFetch(t, ivec2(int(s + 0.5), row), 0).xy;
  float fl = floor(s);
  int i0 = int(fl);
  int i1 = min(i0 + 1, uS - 1);
  return mix(texelFetch(t, ivec2(i0, row), 0).xy, texelFetch(t, ivec2(i1, row), 0).xy, s - fl);
}

void main() {
  ivec2 tc = ivec2(gl_FragCoord.xy) - uOrigin;
  vec2 xi = (vec2(tc) + 0.5) / float(uF) - 0.5;
  // continuous sample index into the S samples (exactly the texel when F == S)
  vec2 s = clamp((xi + 0.5) * float(uS) - 0.5, 0.0, float(uS - 1));
  bool exact = uF == uS;
  // φ_b(y) is shared by every shape: fetch it once per b
  vec3 u[MAX_K];
  for (int k = 0; k < MAX_K; k++) u[k] = vec3(0.0);
  int bRow0 = uPlate * uMaxN;
  int tRow0 = uPlate * uMaxK * uMaxN;
  for (int b = 0; b < MAX_N; b++) {
    if (b >= uN) break;
    vec2 P = rowAt(uBasis, bRow0 + b, s.y, exact);
    for (int k = 0; k < MAX_K; k++) {
      if (k >= uK) break;
      vec2 T = rowAt(uTables, tRow0 + k * uMaxN + b, s.x, exact);
      u[k] += vec3(T.x * P.x, T.y * P.x, T.x * P.y);
    }
  }
  float V = 0.0;
  vec2 gV = vec2(0.0);
  float A = 0.0;
  for (int k = 0; k < MAX_K; k++) {
    if (k >= uK) break;
    V += u[k].x * u[k].x;
    gV += 2.0 * u[k].x * u[k].yz;
    A += dot(u[k].yz, u[k].yz);
  }
  vec3 s0 = uK > 0 ? u[0] : vec3(0.0);
  vec3 s1 = uK > 1 ? u[1] : vec3(0.0);
  outField = vec4(V, gV, A);
  outShape0 = vec4(s0, 0.0);
  outShape1 = vec4(s1, 0.0);
}
`

// Reduction to plate means. The first level reads the field atlas, averages (V, |∇V|, Σ|∇u_k|²)
// and takes max V, over the plate only (a circle plate's corners count as zero); later levels
// average RGB and max A. Each output texel averages an r×r block, so the last level (one texel per
// tile) holds each plate's sums over the tile; it divides them by the share of the tile that is
// plate (1 for a square, ≈ π/4 for a circle), giving means over the plate.
export const REDUCE_FS = /* glsl */ `${FS_HEADER}
uniform sampler2D uSrc;
uniform int uR;
uniform int uFirst;
uniform int uLast;
uniform int uF;              // the field atlas's tile size
uniform int uCols;
uniform ivec4 uPlateShape;   // 0 square, 1 circle (radius ½), 2 a sheet's square (all of it)
uniform vec4 uFrac;          // per plate: the share of its tile that is plate
layout(location = 0) out vec4 outStats;
void main() {
  ivec2 o = ivec2(gl_FragCoord.xy);
  ivec2 base = o * uR;
  vec3 acc = vec3(0.0);
  float mx = 0.0;
  for (int j = 0; j < 8; j++) {
    if (j >= uR) break;
    for (int i = 0; i < 8; i++) {
      if (i >= uR) break;
      ivec2 tc = base + ivec2(i, j);
      vec4 t = texelFetch(uSrc, tc, 0);
      if (uFirst == 1) {
        ivec2 tile = tc / uF;
        vec2 xi = (vec2(tc - tile * uF) + 0.5) / float(uF) - 0.5;
        if (uPlateShape[tile.y * uCols + tile.x] == 1 && dot(xi, xi) > 0.25) continue;
        acc += vec3(t.x, length(t.yz), t.w);
        mx = max(mx, t.x);
      } else {
        acc += t.xyz;
        mx = max(mx, t.w);
      }
    }
  }
  acc /= float(uR * uR);
  if (uLast == 1) acc /= max(uFrac[o.y * uCols + o.x], 1e-6);
  outStats = vec4(acc, mx);
}
`

// For consumers: sampling the field atlas and the plate means. Uniforms come from
// field.uniforms (spread them into the consumer's material uniforms).
//   fieldAt(p, xi)   = (V, ∂V/∂x, ∂V/∂y, Σ|∇u_k|²) at plate coords xi, bilinear
//   shapeAt(p, k, xi)= (u_k, ∂u_k/∂x, ∂u_k/∂y) for k = 0 or 1, bilinear
//   statsOf(p)       = (mean V, mean |∇V|, mean Σ|∇u_k|², max V)
//   spacingOf(st)    = line spacing π / k_eff, k_eff² = mean A / mean V (plate units)
//   plateSdf(p, xi)  = signed distance to plate p's edge, plate units (< 0 on the plate; a sheet
//                      has none: −1)
//   uShapeK[p], uBasisN[p], uShapeEnergy[p]: shapes, basis size and shape strengths per plate;
//   uPlateShape[p]: 0 square, 1 circle (diameter 1, the same square of plate coords), 2 one square
//   of a sheet (engine/sheet.js): its tile wraps around, edge to edge, so xi may be anywhere;
//   uBloch[p]: a sheet's posts, bit 0 = u flips sign from one square to the next along x, bit 1
//   along y (V and |∇u|² never flip; shapeAt and shapeEval carry the sign)
export const FIELD_SAMPLING = /* glsl */ `
uniform ivec4 uPlateShape;
uniform ivec4 uBloch;
uniform sampler2D uField;
uniform sampler2D uShape0;
uniform sampler2D uShape1;
uniform sampler2D uStats;
uniform ivec4 uFieldLayout;   // F, cols, rows, plates
uniform ivec4 uShapeK;        // shapes this frame, per plate
uniform ivec4 uBasisN;        // basis functions, per plate
uniform vec2 uShapeEnergy[4]; // (Σ W_0², Σ W_1²) per plate: how strong shapes 0 and 1 are
// a texel of a sheet's tile at any index: wrapped, and negated when it crossed an odd number of
// edges that flip (signed: the shapes; never the field)
vec4 sheetFetch(sampler2D t, ivec2 origin, ivec2 ij, int F, int bloch, bool signed_) {
  ivec2 q = ivec2(floor(vec2(ij) / float(F)));
  vec4 v = texelFetch(t, origin + ij - q * F, 0);
  int flips = ((bloch & 1) != 0 ? q.x : 0) + ((bloch & 2) != 0 ? q.y : 0);
  return signed_ && (flips & 1) != 0 ? -v : v;
}
vec4 atlasSample(sampler2D t, int plate, vec2 xi, bool signed_) {
  int F = uFieldLayout.x;
  int cols = uFieldLayout.y;
  ivec2 origin = ivec2(plate % cols, plate / cols) * F;
  if (uPlateShape[plate] == 2) {
    vec2 s = (xi + 0.5) * float(F) - 0.5;
    vec2 fl = floor(s);
    ivec2 i0 = ivec2(fl);
    vec2 f = s - fl;
    int bl = uBloch[plate];
    vec4 a = sheetFetch(t, origin, i0, F, bl, signed_);
    vec4 b = sheetFetch(t, origin, i0 + ivec2(1, 0), F, bl, signed_);
    vec4 c = sheetFetch(t, origin, i0 + ivec2(0, 1), F, bl, signed_);
    vec4 d = sheetFetch(t, origin, i0 + ivec2(1, 1), F, bl, signed_);
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  vec2 s = clamp((xi + 0.5) * float(F) - 0.5, 0.0, float(F - 1));
  vec2 fl = floor(s);
  ivec2 i0 = ivec2(fl);
  ivec2 i1 = min(i0 + 1, ivec2(F - 1));
  vec2 f = s - fl;
  vec4 a = texelFetch(t, origin + i0, 0);
  vec4 b = texelFetch(t, origin + ivec2(i1.x, i0.y), 0);
  vec4 c = texelFetch(t, origin + ivec2(i0.x, i1.y), 0);
  vec4 d = texelFetch(t, origin + i1, 0);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
vec4 atlasBilinear(sampler2D t, int plate, vec2 xi) { return atlasSample(t, plate, xi, false); }
vec4 fieldAt(int plate, vec2 xi) { return atlasSample(uField, plate, xi, false); }
vec3 shapeAt(int plate, int k, vec2 xi) {
  return k == 0 ? atlasSample(uShape0, plate, xi, true).xyz : atlasSample(uShape1, plate, xi, true).xyz;
}
vec4 statsOf(int plate) {
  int cols = uFieldLayout.y;
  return texelFetch(uStats, ivec2(plate % cols, plate / cols), 0);
}
float plateSdf(int plate, vec2 xi) {
  if (uPlateShape[plate] == 2) return -1.0;
  if (uPlateShape[plate] == 1) return length(xi) - 0.5;
  vec2 d = abs(xi) - 0.5;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float spacingOf(vec4 st) {
  if (st.x < 1e-12 || st.z < 1e-12) return 0.1;
  return clamp(PI / sqrt(st.z / st.x), 0.004, 1.0);
}
`

// For consumers that want u_k exactly (any zoom), evaluated from the tables:
//   shapeEval(p, k, N, xi) = (u_k, ∂u_k/∂x, ∂u_k/∂y). Costs N×4 fetches; uniforms from field.uniforms.
export const FIELD_EVAL = /* glsl */ `
uniform sampler2D uTables;
uniform sampler2D uBasisTex;
uniform ivec4 uTableLayout;   // S, maxK, maxN, unused
vec2 tableRow(sampler2D t, int row, float x) {
  int S = uTableLayout.x;
  float s = clamp((x + 0.5) * float(S) - 0.5, 0.0, float(S - 1));
  float fl = floor(s);
  int i0 = int(fl);
  int i1 = min(i0 + 1, S - 1);
  return mix(texelFetch(t, ivec2(i0, row), 0).xy, texelFetch(t, ivec2(i1, row), 0).xy, s - fl);
}
// a sheet's row: wrapped, its sign flipping per square crossed when flip (an antiperiodic axis)
vec2 tableRowWrap(sampler2D t, int row, float x, bool flip) {
  int S = uTableLayout.x;
  float s = (x + 0.5) * float(S) - 0.5;
  float fl = floor(s);
  int i0 = int(fl);
  int q0 = int(floor(float(i0) / float(S)));
  int q1 = int(floor(float(i0 + 1) / float(S)));
  vec2 a = texelFetch(t, ivec2(i0 - q0 * S, row), 0).xy;
  vec2 b = texelFetch(t, ivec2(i0 + 1 - q1 * S, row), 0).xy;
  if (flip && (q0 & 1) != 0) a = -a;
  if (flip && (q1 & 1) != 0) b = -b;
  return mix(a, b, s - fl);
}
vec3 shapeEval(int plate, int k, int N, vec2 xi) {
  int maxK = uTableLayout.y;
  int maxN = uTableLayout.z;
  int tRow0 = (plate * maxK + k) * maxN;
  int bRow0 = plate * maxN;
  bool sheet = uPlateShape[plate] == 2;
  bool fx = (uBloch[plate] & 1) != 0;
  bool fy = (uBloch[plate] & 2) != 0;
  vec3 u = vec3(0.0);
  for (int b = 0; b < ${MAX_N}; b++) {
    if (b >= N) break;
    vec2 T = sheet ? tableRowWrap(uTables, tRow0 + b, xi.x, fx) : tableRow(uTables, tRow0 + b, xi.x);
    vec2 P = sheet ? tableRowWrap(uBasisTex, bRow0 + b, xi.y, fy) : tableRow(uBasisTex, bRow0 + b, xi.y);
    u += vec3(T.x * P.x, T.y * P.x, T.x * P.y);
  }
  return u;
}
`
