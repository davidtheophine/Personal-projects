// The Sand view: salt on a black steel plate, top down, in plate space.
//   height pass (splat atlas): pile height in mm from the trail, plus each plate's bolt
//   relief pass (splat atlas): raking-light shadow (height-field march, soft by the light's size),
//                              ambient occlusion and the pile's smoothed slope, within each tile
//   sand pass (screen, one plate): ground, the plate's shadow on it, the black plate (square or
//                              disc) with its bright turned chamfer, salt (the piles' normals,
//                              shadow and AO, then one top grain per grain-sized cell with its own
//                              facet, tone and glint), powder, dancing grains as specks, the bolt;
//                              HDR → AgX → sRGB
//   or, for a liquid medium (engine/liquid.js), the layer on the plate instead of the salt: its
//   Faraday ripples where the plate's peak acceleration (the field's V) passes the threshold,
//   orderly along the threshold's contour and disordered well above it, its meniscus at the
//   plate's edge and round the nut, lit three ways:
//     1 mercury    a mirror under a big soft panel with a hole for the lens (calm = black)
//     2 water      black steel under water, a ring light round the lens: the ripples draw it as
//                  fine lines where their slope reflects it (the CymaScope's light)
//     3 caustics   pale enamel under water, a small light overhead: the ripples focus it on the
//                  floor, I = 1/|det(I + αH)|, α = depth·(1 − 1/n) per colour
// Real light only: nothing glows, nothing is vignetted; the ground is a plain dark surface.
import { FS_HEADER, COMMON, TONEMAP, VIEW, POSTS } from './common.glsl.js'
import { SPLAT_LAYOUT } from './grains.glsl.js'
import { FIELD_SAMPLING } from './field.glsl.js'

// The drive bolt, in mm about its axis: washer, hex nut (30° chamfered top), bolt end.
const BOLT = /* glsl */ `
const float WASHER_IN = 3.3;
const float WASHER_OUT = 8.2;
const float WASHER_T = 1.2;
const float NUT_AF = 10.0;
const float NUT_H = 4.8;
const float NUT_CH_R = 4.65;
const float BOLT_R = 2.95;
const float BOLT_UP = 2.4;
const float BOLT_CH = 0.45;
const float TAN30 = 0.577350269;
const float NUT_TURN = 0.29;   // radians, so the nut isn't square to the plate

float hexSdf(vec2 p, float r) {
  const vec3 k = vec3(-0.866025404, 0.5, 0.577350269);
  p = abs(p);
  p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
  p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
  return length(p) * sign(p.y);
}
vec2 nutFrame(vec2 q) {
  float c = cos(NUT_TURN), s = sin(NUT_TURN);
  return mat2(c, -s, s, c) * q;
}
float nutTop(float r) { return WASHER_T + NUT_H - max(r - NUT_CH_R, 0.0) * TAN30; }
float boltTop(float r) { return WASHER_T + NUT_H + BOLT_UP - max(r - (BOLT_R - BOLT_CH), 0.0); }
float boltHeight(vec2 q) {
  float r = length(q);
  float h = 0.0;
  if (r > WASHER_IN && r < WASHER_OUT) h = WASHER_T * (0.35 + 0.65 * smoothfall(WASHER_OUT - 0.45, WASHER_OUT, r));
  if (hexSdf(nutFrame(q), NUT_AF * 0.5) < 0.0) h = max(h, nutTop(r));
  if (r < BOLT_R) h = max(h, boltTop(r));
  return h;
}
`

// The piles' height in mm, smoothed over a few grains (a 5×5 binomial within the tile): the count
// per texel carries the grains' Poisson noise, which a real pile's surface doesn't have (it settles
// to within a grain). The bolt isn't in it: SandShade shadows the hardware analytically, at screen
// resolution.
export const HEIGHT_FS = /* glsl */ `${FS_HEADER}
${COMMON}
${SPLAT_LAYOUT}
uniform sampler2D uTrail;
uniform float uHGrainMm;    // mm of pile per grain per texel
uniform float uHPowderMm;
layout(location = 0) out vec4 outH;
void main() {
  ivec2 tc = ivec2(gl_FragCoord.xy);
  int T = uSplatLayout.x;
  ivec2 tile = tc / T;
  int p = tile.y * uSplatLayout.y + tile.x;
  ivec2 local = tc - tile * T;
  float w[5] = float[5](1.0, 4.0, 6.0, 4.0, 1.0);
  float acc = 0.0;
  for (int j = -2; j <= 2; j++) {
    for (int i = -2; i <= 2; i++) {
      vec4 t = texelFetch(uTrail, tileTexel(p, local + ivec2(i, j)), 0);
      acc += w[i + 2] * w[j + 2] * (t.r * uHGrainMm + t.b * uHPowderMm);
    }
  }
  outH = vec4(acc / 256.0, 0.0, 0.0, 0.0);
}
`

export const RELIEF_FS = /* glsl */ `${FS_HEADER}
${COMMON}
${SPLAT_LAYOUT}
uniform sampler2D uHeight;   // mm, linear filtered
uniform float uPlateMm;
uniform vec3 uLight;         // unit vector toward the key light, plate space (z up)
uniform float uLightSize;    // angular radius, radians
uniform float uMaxH;         // tallest thing on the plate, mm
layout(location = 0) out vec4 outRelief;
void main() {
  ivec2 tc = ivec2(gl_FragCoord.xy);
  int T = uSplatLayout.x;
  ivec2 tile = tc / T;
  int p = tile.y * uSplatLayout.y + tile.x;
  ivec2 lo = tile * T;
  ivec2 local = tc - lo;
  bool sheet = splatWraps(p);
  vec2 xi0 = (vec2(local) + 0.5) / float(T) - 0.5;
  float h0 = texelFetch(uHeight, tc, 0).r;
  float texMm = uPlateMm / float(T);
  float horiz = max(length(uLight.xy), 1e-4);
  vec2 dir = uLight.xy / horiz;
  float tanE = uLight.z / horiz;
  float tanS = tan(uLightSize);
  float vis = 1.0;
  float t = texMm * (0.8 + 0.4 * hash1(tc, 3u));
  for (int i = 0; i < 30; i++) {
    vec2 q = xi0 + dir * (t / uPlateMm);
    if (!sheet && (abs(q.x) > 0.5 || abs(q.y) > 0.5)) break;   // a sheet's neighbour shades it too
    float ray = h0 + t * tanE;
    if (ray > uMaxH) break;
    float h = splatSample(uHeight, p, q).r;
    float pen = t * tanS + 0.5 * texMm * tanE;
    vis = min(vis, clamp(0.5 + (ray - h) / (2.0 * pen), 0.0, 1.0));
    t = t * 1.13 + texMm * 0.5;
  }
  // ambient occlusion: how far the surroundings rise above this point, two rings of eight
  float occ = 0.0;
  float a0 = hash1(tc, 5u) * TAU;
  for (int k = 0; k < 8; k++) {
    vec2 d = vec2(cos(a0 + float(k) * 0.785398), sin(a0 + float(k) * 0.785398));
    for (int j = 0; j < 2; j++) {
      float rMm = texMm * (j == 0 ? 1.8 : 5.0);
      float h = splatSample(uHeight, p, xi0 + d * (rMm / uPlateMm)).r;
      occ += clamp((h - h0) / rMm, 0.0, 1.0);
    }
  }
  float ao = 1.0 - clamp(occ * 0.085, 0.0, 0.75);
  // the pile's slope, smoothed over a texel (Sobel), for the macro normal
  float h00 = texelFetch(uHeight, tileTexel(p, local + ivec2(-1, -1)), 0).r;
  float h10 = texelFetch(uHeight, tileTexel(p, local + ivec2(0, -1)), 0).r;
  float h20 = texelFetch(uHeight, tileTexel(p, local + ivec2(1, -1)), 0).r;
  float h01 = texelFetch(uHeight, tileTexel(p, local + ivec2(-1, 0)), 0).r;
  float h21 = texelFetch(uHeight, tileTexel(p, local + ivec2(1, 0)), 0).r;
  float h02 = texelFetch(uHeight, tileTexel(p, local + ivec2(-1, 1)), 0).r;
  float h12 = texelFetch(uHeight, tileTexel(p, local + ivec2(0, 1)), 0).r;
  float h22 = texelFetch(uHeight, tileTexel(p, local + ivec2(1, 1)), 0).r;
  float gx = ((h20 + 2.0 * h21 + h22) - (h00 + 2.0 * h01 + h02)) / (8.0 * texMm);
  float gy = ((h02 + 2.0 * h12 + h22) - (h00 + 2.0 * h10 + h20)) / (8.0 * texMm);
  outRelief = vec4(vis, ao, gx, gy);
}
`

// Two programs from one source: salt (LIQUID 0) and the liquids (LIQUID 1), so the salt's doesn't
// carry the liquids' registers (a branch not taken still costs a GPU's occupancy: about 1 ms a
// frame on the Wall's sheet).
const sandFs = (liquid) => /* glsl */ `${FS_HEADER}
#define LIQUID ${liquid ? 1 : 0}
${COMMON}
${TONEMAP}
${VIEW}
${SPLAT_LAYOUT}
${BOLT}
${FIELD_SAMPLING}
uniform sampler2D uTrail;   // R resting sand, G moving, B powder, A Σ seeds of the resting sand
uniform sampler2D uMove;    // this step's splat (G = sand hopping or in flight)
uniform uint uStepSalt;     // the grains' step count: dancing grains are re-drawn when they step
uniform sampler2D uHeight;
uniform sampler2D uRelief;
uniform int uPlate;         // which plate (its tile of the splat atlas): one plate, or the sheet
uniform ivec4 uShapes;      // per plate: 0 square, 1 circle, 2 a sheet's square
uniform int uTiling;        // 0 one plate in the view; 1 a sheet's squares, edge to edge, across
                            // the view; 2 the print: the plate's photo tiled across the view
uniform int uRule;          // the print: 0 repeat, 1 mirror, 2 turn (a pinwheel), 3 scatter
uniform int uTilePlates;    // the print: how many plates take turns, square by square (1–4)
uniform int uTogether;      // the print: 1 every square shows all uTilePlates plates in one exposure
                            // (each plate's salt on the same picture, as the rig shows them)
uniform vec4 uWallTurn;     // view → the wall's lattice, a 2×2 matrix by columns (the diamond turns it 45°)
uniform float uCrop;        // the print: the share of a square plate's side a tile shows (its face)
uniform float uPlateMm;
uniform vec3 uLight;        // unit vector toward the key light
uniform float uLightSize;
uniform float uKey;         // key irradiance
uniform float uAmbient;     // soft fill from the room
uniform float uEnvTop;      // what a mirror facing up sees (the dim ceiling)
uniform float uCard;        // the bounce card opposite the key (radiance)
uniform float uExposure;
uniform float uGrainArea;   // a grain's area in splat texels
uniform float uPowderArea;
uniform vec3 uSalt;         // albedo, linear
uniform vec3 uSaltB;        // a second albedo: each grain takes its own mix of the two (sand's tones)
uniform vec3 uPowder;
uniform vec3 uGround;       // albedo of the surface under the plate
uniform float uStandMm;     // the plate's height above that surface
uniform float uBevelMm;     // the turned chamfer on the plate's edge
uniform float uCornerMm;    // corner radius
uniform float uGlint;       // glint strength
uniform float uGlintSharp;  // glint lobe exponent
uniform float uGrainCell;   // a grain's size, plate units (the top-grain cells)
uniform float uGrainRelief; // how much a grain's facets tilt from the pile's surface
uniform ivec4 uBolts;       // per plate: 1 draws its bolts
uniform int uMedium;        // 0 salt; a liquid: 1 mercury, 2 water under a ring light, 3 caustics
uniform vec4 uFaraday[4];   // per plate: (k rad/mm, Γ_c in peak g, steepness at saturation,
                            // capillary length mm)
uniform float uLiquidMm;    // the layer's depth
uniform float uTime;        // seconds: the disordered ripples' slow change
uniform vec3 uDisperse;     // caustics: 1 − 1/n per colour (water's dispersion)
uniform vec2 uOrder;        // the excess over the threshold across which the ripples turn disordered
uniform float uClarity;     // the noise cap, 0 (off) … 1: salt that hasn't gathered fades from the picture
uniform vec4 uMeanH;        // per plate: the pile's height under an even sprinkle, mm (the cap's yardstick)
uniform float uFlight;      // how much of the salt in flight shows (0 for a photograph)
uniform float uMoveLight;   // moving salt's brightness against still salt's (1 the same; lower: a marked
                            // liberty of the picture, the hopping grains dimmed so the lines stand out)
uniform int uOut;           // 0 the picture; 1 a mask for prints (R grains, G the plate, B powder)
${POSTS}
layout(location = 0) out vec4 outColor;

// what the mask (uOut 1) records, set as the plate is shaded
float gCover = 0.0;
float gPowder = 0.0;
float gPlate = 0.0;

const vec3 VIEWDIR = vec3(0.0, 0.0, 1.0);

float roundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec2 roundedBoxNormal(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  vec2 n = (q.x > 0.0 || q.y > 0.0) ? normalize(max(q, 0.0)) : (q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
  return n * sign(p + 1e-9);
}

// GGX specular for the key light (a sphere light of angular radius uLightSize) on a surface.
vec3 ggx(vec3 N, vec3 F0, float rough, float shadow) {
  vec3 L = uLight;
  vec3 H = normalize(L + VIEWDIR);
  float NdL = max(dot(N, L), 0.0);
  float NdV = max(dot(N, VIEWDIR), 1e-3);
  float NdH = max(dot(N, H), 0.0);
  float VdH = max(dot(VIEWDIR, H), 0.0);
  float a = max(rough * rough, uLightSize * 0.5);
  float a2 = a * a;
  float dd = NdH * NdH * (a2 - 1.0) + 1.0;
  float D = a2 / (PI * dd * dd);
  float k = a * 0.5;
  float G = (NdL / (NdL * (1.0 - k) + k)) * (NdV / (NdV * (1.0 - k) + k));
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - VdH, 5.0);
  return D * G * F / (4.0 * NdV + 1e-4) * uKey * shadow;
}
// What a mirror on the plate sees: the dim room (darker toward the horizon), a big white bounce
// card standing opposite the key light, and straight up the camera in its black flag (why a black
// plate photographs black).
float envAt(vec3 R) {
  float room = uEnvTop * (0.15 + 0.85 * smoothstep(-0.1, 0.9, R.z));
  float flag = smoothstep(0.90, 0.965, R.z);
  vec3 card = normalize(vec3(-uLight.xy, length(uLight.xy) * 0.45));
  float onCard = smoothstep(0.80, 0.93, dot(R, card));
  return room * (1.0 - 0.92 * flag) + uCard * onCard;
}
float plateEdge(int shape, vec2 p, float corner) {
  return shape == 1 ? length(p) - 0.5 : roundedBox(p, vec2(0.5), corner);
}
vec2 plateNormal(int shape, vec2 p, float corner) {
  return shape == 1 ? p / max(length(p), 1e-6) : roundedBoxNormal(p, vec2(0.5), corner);
}
vec3 metal(vec3 N, vec3 base, float rough, float shadow, float ao) {
  vec3 R = reflect(-VIEWDIR, N);
  vec3 F = base + (1.0 - base) * pow(1.0 - max(N.z, 0.0), 5.0);
  return ggx(N, base, rough, shadow) + F * envAt(R) * ao + base * 0.02 * uAmbient * ao;
}

// The hardware's shadow at q (mm about the bolt's axis), marched toward the light at screen
// resolution against the analytic heights, soft by the light's size. Only hardware standing above
// the point occludes it (a flat surface never shadows itself); points whose ray toward the light
// never passes over the washer are skipped.
float hardwareShadow(vec2 q, float pxMm) {
  float horiz = max(length(uLight.xy), 1e-4);
  vec2 dir = uLight.xy / horiz;
  float tanE = uLight.z / horiz;
  float along = dot(q, dir);
  float miss = along > 0.0 ? length(q) : abs(q.x * dir.y - q.y * dir.x);
  if (miss > WASHER_OUT) return 1.0;
  float h0 = boltHeight(q);
  float reach = (WASHER_T + NUT_H + BOLT_UP - h0) / tanE;
  float tanS = tan(uLightSize);
  float vis = 1.0;
  float t = 0.03;
  for (int i = 0; i < 64; i++) {
    if (t > reach) break;
    float h = boltHeight(q + dir * t);
    if (h > h0 + 1e-3) {
      float pen = t * tanS + 0.5 * pxMm * tanE + 0.01;
      vis = min(vis, clamp(0.5 + (h0 + t * tanE - h) / (2.0 * pen), 0.0, 1.0));
    }
    t = t * 1.045 + 0.045;
  }
  return vis;
}

// The drive hardware at q (mm about its axis): colour and coverage.
vec3 hardware(vec2 q, float pxMm, float shadow, float ao, out float cover) {
  float r = length(q);
  vec3 col = vec3(0.0);
  cover = 0.0;
  // washer
  float wIn = smoothstep(WASHER_IN - pxMm, WASHER_IN + pxMm, r);
  float wOut = smoothfall(WASHER_OUT - pxMm, WASHER_OUT + pxMm, r);
  float wc = wIn * wOut;
  if (wc > 0.0) {
    float edge = smoothstep(WASHER_OUT - 0.5, WASHER_OUT, r);
    vec3 N = normalize(vec3(q / max(r, 1e-4) * edge * 1.2, 1.0));
    // fine turning marks
    float marks = vnoise(vec2(r * 22.0, 0.5), 41u) - 0.5;
    N = normalize(N + vec3(q / max(r, 1e-4) * marks * 0.04, 0.0));
    col = metal(N, vec3(0.70, 0.71, 0.73), 0.55, shadow, ao);
    cover = wc;
  }
  // nut
  vec2 qn = nutFrame(q);
  float hx = hexSdf(qn, NUT_AF * 0.5);
  float nc = smoothfall(-pxMm, pxMm, hx);
  if (nc > 0.0) {
    vec3 N = vec3(0.0, 0.0, 1.0);
    float ch = smoothstep(NUT_CH_R - pxMm, NUT_CH_R + pxMm, r);
    N = normalize(mix(N, vec3(q / max(r, 1e-4) * 0.5, 0.866), ch));
    float marks = vnoise(vec2(r * 18.0, 3.5), 43u) - 0.5;
    N = normalize(N + vec3(q / max(r, 1e-4) * marks * 0.05, 0.0));
    vec3 c = metal(N, vec3(0.78, 0.79, 0.81), 0.45, shadow, ao);
    col = mix(col, c, nc);
    cover = max(cover, nc);
  }
  // bolt end
  float bc = smoothfall(BOLT_R - pxMm, BOLT_R + pxMm, r);
  if (bc > 0.0) {
    float ch = smoothstep(BOLT_R - BOLT_CH - pxMm, BOLT_R - BOLT_CH + pxMm, r);
    vec3 N = normalize(mix(vec3(0.0, 0.0, 1.0), vec3(q / max(r, 1e-4) * 0.707, 0.707), ch));
    // a faced-off end: fine concentric marks from the lathe
    float marks = vnoise(vec2(r * 34.0, 7.5), 47u) - 0.5;
    N = normalize(N + vec3(q / max(r, 1e-4) * marks * 0.06 * (1.0 - ch), 0.0));
    vec3 c = metal(N, vec3(0.62, 0.63, 0.65), 0.5, shadow, ao);
    col = mix(col, c, bc);
    cover = max(cover, bc);
  }
  return col;
}


#if LIQUID
// ---- a liquid on the plate (engine/liquid.js) ----

// The ripples' height (mm), slope and curvature (Hessian xx, yy, xy, per mm) at a point.
struct Ripple { float h; vec2 g; vec3 H; };

void addWave(inout Ripple r, float A, float k, vec2 n, float ph) {
  float c = cos(ph);
  float sn = sin(ph);
  r.h += A * c;
  r.g -= A * k * sn * n;
  r.H -= A * k * k * c * vec3(n.x * n.x, n.y * n.y, n.x * n.y);
}

// The liquid at one pixel: how steep its ripples are here, how orderly, and their frame. The
// field varies over centimetres, so this is once a pixel; ripplesAt evaluates the waves at the
// pixel's sub-samples.
struct Liquid {
  float s;       // steepness (0: calm)
  float order;   // 1: one wave along the threshold's contour; 0: disordered
  float k;       // rad/mm
  float d;       // mm from the threshold's contour, into the rippling side
  vec2 n;        // the contour's normal, toward the stronger drive
  float ph[6];   // the disordered waves' phases here
};

const float DIS_TH[6] = float[6](0.27, 0.83, 1.31, 1.86, 2.33, 2.88);   // their directions

// mm from the threshold's contour (Γ = Γ_c), to first order: (Γ − Γ_c) / |∇Γ|
float contourDist(int p, vec2 xi, float gc) {
  vec4 f = fieldAt(p, xi);
  float G = sqrt(2.0 * max(f.x, 0.0));
  return (G - gc) / max(length(f.yz / max(G, 1e-6) / uPlateMm), 1e-5);
}

Liquid liquidAt(int p, vec2 xi, vec2 sw) {
  Liquid L;
  vec4 F = uFaraday[p];
  L.k = F.x;
  vec4 f = fieldAt(p, xi);
  float G = sqrt(2.0 * max(f.x, 0.0));                // peak Γ here, g
  float e = G / max(F.y, 1e-4) - 1.0;                 // over the threshold
  // a pitchfork: the steepness grows as √ of the excess, saturating
  L.s = e > 0.0 ? F.z * sqrt(e / (1.0 + e)) : 0.0;
  vec2 gG = f.yz / max(G, 1e-6) / uPlateMm;           // ∇Γ, g per mm (∇V / Γ)
  float gl = length(gG);
  L.d = (G - F.y) / max(gl, 1e-5);
  // the stripes' phase is k·d: its gradient (by differences a field texel apart) is their true
  // wavevector; where they bunch up (|∇d| well over 1, near a ridge of the drive) the distance
  // estimate fails, and they turn disordered there
  float hT = 1.0 / float(uFieldLayout.x);
  vec2 nd = vec2(contourDist(p, xi + vec2(hT, 0.0), F.y), contourDist(p, xi + vec2(0.0, hT), F.y)) - L.d;
  vec2 gd = nd / (hT * uPlateMm);
  float bunch = length(gd);
  L.n = bunch > 1e-6 ? gd / bunch : (gl > 1e-9 ? gG / gl : vec2(1.0, 0.0));
  L.order = (1.0 - smoothstep(uOrder.x, uOrder.y, e)) * (1.0 - smoothstep(1.35, 2.2, bunch));
  vec2 mm = sw * uPlateMm;
  for (int j = 0; j < 6; j++) {
    vec2 o = vec2(float(j) * 17.3, float(j) * 5.1 + uTime * (0.05 + 0.02 * float(j % 3)));
    L.ph[j] = TAU * 2.0 * vnoise(mm / 21.0 + o, uint(70 + j));
  }
  return L;
}

Ripple ripplesAt(Liquid L, vec2 mm, vec2 dmm) {
  Ripple r;
  r.h = 0.0;
  r.g = vec2(0.0);
  r.H = vec3(0.0);
  if (L.s <= 0.0) return r;
  float A = L.s / L.k;
  if (L.order > 0.0) addWave(r, A * L.order, L.k, L.n, L.k * (L.d + dot(L.n, dmm)));
  float dis = 1.0 - L.order;
  if (dis > 0.0) {
    for (int j = 0; j < 6; j++) {
      vec2 nj = vec2(cos(DIS_TH[j]), sin(DIS_TH[j]));
      addWave(r, 0.5 * A * dis, L.k, nj, L.k * dot(nj, mm + dmm) + L.ph[j]);
    }
  }
  return r;
}

// What mercury mirrors: the studio overhead. A long strip softbox toward the upper left (the key,
// as for the salt) and a dimmer one opposite, a dim panel between them with a hole for the lens
// (straight up is black), and past them the dark room. A strip across the view at tilt t from
// straight up, toward horizontal a: R's angle toward a within t ± w, its angle along it within ± l.
float strip(vec3 R, vec2 a, float t, float w, float l) {
  float across = atan(dot(R.xy, a), R.z);
  float along = atan(dot(R.xy, vec2(-a.y, a.x)), R.z);
  float e = 0.015;
  return smoothstep(t - w - e, t - w + e, across) * smoothfall(t + w - e, t + w + e, across) * smoothfall(l - 0.08, l + 0.08, abs(along));
}
float panelEnv(vec3 R) {
  float th = acos(clamp(R.z, -1.0, 1.0));
  float hole = smoothstep(0.075, 0.105, th);
  float inPanel = smoothfall(0.50, 0.56, th);
  float side = 0.55 + 0.45 * cos(atan(R.y, R.x) - 2.356);
  float panel = 0.32 * side * hole * inPanel;
  float key = strip(R, vec2(-0.7071, 0.7071), 0.30, 0.07, 0.75);
  float fill = strip(R, vec2(0.7071, -0.7071), 0.36, 0.05, 0.75);
  return panel + 7.0 * key + 2.2 * fill + 0.015 * (0.3 + 0.7 * max(R.z, 0.0)) * (1.0 - inPanel);
}

// The ring light round the lens (water): reflected where the surface turns the view by
// 8.6°–11.5°; box-filtered over the spread of angles a sub-sample covers (the lines are far
// thinner than a pixel).
float ringCover(float th, float dth) {
  dth = max(dth, 0.004);
  float lo = th - 0.5 * dth;
  float hi = th + 0.5 * dth;
  return max(0.0, min(hi, 0.200) - max(lo, 0.150)) / dth;
}
const float RING = 180.0;   // the ring light's radiance

// the meniscus: where the layer meets the plate's edge (pinned there, it curves down to it) and
// the nut (mercury doesn't wet it and dips; water climbs it), over a capillary length
void meniscus(int p, vec2 xi, vec2 q, bool edge, bool bolt, inout vec2 mg, inout vec3 mH) {
  float lc = uFaraday[p].w;
  int shape = uShapes[p];
  float corner = uCornerMm / uPlateMm;
  if (edge) {
    float dist = max(-plateEdge(shape, xi, corner) * uPlateMm, 0.0);
    vec2 n = plateNormal(shape, xi, corner);
    float m = 1.4 * exp(-dist / lc);
    mg -= m * n;
    mH -= (m / lc) * vec3(n.x * n.x, n.y * n.y, n.x * n.y);
  }
  if (bolt) {
    float hx = hexSdf(nutFrame(q), NUT_AF * 0.5);
    if (hx > 0.0 && hx < 5.0 * lc) {
      const float E = 0.05;
      vec2 gr = vec2(hexSdf(nutFrame(q + vec2(E, 0.0)), NUT_AF * 0.5) - hexSdf(nutFrame(q - vec2(E, 0.0)), NUT_AF * 0.5),
                     hexSdf(nutFrame(q + vec2(0.0, E)), NUT_AF * 0.5) - hexSdf(nutFrame(q - vec2(0.0, E)), NUT_AF * 0.5)) / (2.0 * E);
      vec2 n = gr / max(length(gr), 1e-4);
      float sgn = uMedium == 1 ? 1.0 : -1.0;
      float m = 1.1 * exp(-hx / lc);
      mg += sgn * m * n;
      mH -= sgn * (m / lc) * vec3(n.x * n.x, n.y * n.y, n.x * n.y);
    }
  }
}

// One sub-sample of the surface, lit. lam: ripples' wavelength in this sub-sample's footprint.
vec3 liquidLight(Ripple r, vec2 mm, float footMm, vec3 floorCol) {
  vec3 N = normalize(vec3(-r.g, 1.0));
  vec3 R = reflect(-VIEWDIR, N);
  float cosV = max(N.z, 0.0);
  if (uMedium == 1) {
    vec3 F0 = vec3(0.74, 0.75, 0.76);
    vec3 F = F0 + (1.0 - F0) * pow(1.0 - cosV, 5.0);
    return F * panelEnv(R);
  }
  float F = 0.02 + 0.98 * pow(1.0 - cosV, 5.0);
  if (uMedium == 2) {
    // the slope's turn of the view, and how fast it changes across the footprint
    float gl = length(r.g);
    float th = 2.0 * atan(gl);
    vec2 u = gl > 1e-6 ? r.g / gl : vec2(1.0, 0.0);
    vec2 Hu = vec2(r.H.x * u.x + r.H.z * u.y, r.H.z * u.x + r.H.y * u.y);
    float dth = 2.0 * length(Hu) / (1.0 + gl * gl) * footMm;
    float hole = smoothstep(0.06, 0.09, th);
    float room = 0.006 * hole;
    return vec3(F * (RING * ringCover(th, dth) + room)) + (1.0 - F) * floorCol;
  }
  // caustics: the floor lit through the ripples (light and camera from overhead, so a pixel sees
  // the floor where the light it looks through lands)
  vec3 I;
  for (int c = 0; c < 3; c++) {
    float a = uLiquidMm * uDisperse[c];
    float det = (1.0 + a * r.H.x) * (1.0 + a * r.H.y) - a * a * r.H.z * r.H.z;
    float eps = 0.035 + 0.3 * a * length(r.H) * footMm;
    I[c] = 1.0 / sqrt(det * det + eps * eps);
  }
  return F * 0.01 + (1.0 - F) * floorCol * I;
}

// The plate's face under a liquid: the ripples, the meniscus, the nut standing out of it.
vec3 shadeLiquid(int p, vec2 xi, vec2 sw, float px, bool edge, bool sheet) {
  float pxMm = px * uPlateMm;
  bool bolt = uBolts[p] == 1;
  vec2 q = postOffset(p, xi, sheet) * uPlateMm;
  Liquid L = liquidAt(p, xi, sw);
  vec2 mm = sw * uPlateMm;
  vec2 mg = vec2(0.0);
  vec3 mH = vec3(0.0);
  meniscus(p, xi, q, edge, bolt, mg, mH);

  // what lies under the layer: black steel (water), white enamel (caustics: lit by the small
  // light overhead); mercury hides it
  float g = 0.6 * vnoise(mm * 9.0, 11u) + 0.4 * vnoise(mm * 31.0, 12u);
  vec3 floorCol = uMedium == 3 ? vec3(0.70, 0.745, 0.79) * 0.05 * (0.97 + 0.06 * g)
                               : vec3(0.0032, 0.0032, 0.0035) * (0.75 + 0.5 * g) * 1.4;

  float lamPx = TAU / max(L.k, 1e-4) / max(pxMm, 1e-6);
  vec3 col = vec3(0.0);
  if (L.s <= 0.0 && dot(mg, mg) < 1e-8) {
    Ripple r;
    r.h = 0.0;
    r.g = vec2(0.0);
    r.H = vec3(0.0);
    col = liquidLight(r, mm, pxMm, floorCol);
  } else {
    // four sub-samples (a rotated grid)
    const vec2 SS[4] = vec2[4](vec2(0.125, 0.375), vec2(-0.375, 0.125), vec2(0.375, -0.125), vec2(-0.125, -0.375));
    vec3 sharp = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      vec2 dmm = SS[i] * pxMm;
      Ripple r = ripplesAt(L, mm, dmm);
      r.g += mg;
      r.H += mH;
      sharp += liquidLight(r, mm + dmm, 0.5 * pxMm, floorCol);
    }
    sharp *= 0.25;
    // ripples finer than the pixels: what they average to
    float w = smoothstep(1.6, 3.4, lamPx);
    vec3 rough = sharp;
    if (w < 1.0) {
      if (uMedium == 1) {
        // the mirror's spread of slopes (a disc of them, turned per pixel so it dithers)
        float rot = TAU * hash1(ivec2(gl_FragCoord.xy), 23u);
        rough = vec3(0.0);
        for (int i = 0; i < 8; i++) {
          float a = rot + float(i) * 2.39996;
          float rr = L.s * sqrt((float(i) + 0.5) / 8.0) * 1.1;
          Ripple r;
          r.h = 0.0;
          r.g = rr * vec2(cos(a), sin(a)) + mg;
          r.H = vec3(0.0);
          rough += liquidLight(r, mm, pxMm, floorCol);
        }
        rough *= 0.125;
      } else if (uMedium == 2) {
        // the share of slopes that reflect the ring (a Rayleigh spread of slope sizes)
        float sg = max(L.s * 0.7071, 1e-4);
        float a = tan(0.075);
        float b = tan(0.100);
        float share = exp(-a * a / (2.0 * sg * sg)) - exp(-b * b / (2.0 * sg * sg));
        rough = vec3(0.02 * RING * share) + 0.98 * floorCol;
      } else {
        rough = floorCol;   // the light focused and spread again: on average, as if calm
      }
    }
    col = mix(rough, sharp, w);
  }

  // the nut and bolt end stand out of the layer (the washer is under it)
  if (bolt) {
    float hc;
    float shadow = hardwareShadow(q, pxMm);
    vec3 hw = hardware(q, pxMm, shadow, 1.0, hc);
    float nc = smoothfall(-pxMm, pxMm, hexSdf(nutFrame(q), NUT_AF * 0.5));
    col = mix(col, hw, nc);
  }
  return col;
}

#endif

// The plate's face at plate coords xi on plate p, lit, in HDR (the edge's bevel included where
// edge is true). sw: where on the surface, for the steel's speckle and the grains' lattices: on a
// sheet the wall's own coords, so its squares share the sand but not grain for grain (each square
// has its own grains on the same figure); elsewhere xi.
vec3 shadeFace(int p, vec2 xi, vec2 sw, float px, bool edge, bool sheet) {
#if LIQUID
  return shadeLiquid(p, xi, sw, px, edge, sheet);
#endif
  float pxMm = px * uPlateMm;
  vec3 L = uLight;
  int shape = uShapes[p];
  float corner = uCornerMm / uPlateMm;
  vec4 rel = splatSample(uRelief, p, xi);
  float shadow = rel.x;
  float ao = rel.y;
  bool bolt = uBolts[p] == 1;
  vec2 dq = postOffset(p, xi, sheet);                  // the nearest post
  vec2 q = dq * uPlateMm;
  if (bolt) {
    shadow = min(shadow, hardwareShadow(q, pxMm));
    // where the plate (or the sand) meets the washer
    float rq = length(q);
    if (rq > WASHER_OUT - 0.1) ao *= 1.0 - 0.4 * exp(-(rq - WASHER_OUT + 0.1) / 0.8);
  }

  // black oxide steel, a fine speckle in its finish
  vec2 mm = sw * uPlateMm;
  float g = 0.6 * vnoise(mm * 9.0, 11u) + 0.4 * vnoise(mm * 31.0, 12u);
  vec3 base = vec3(0.0032, 0.0032, 0.0035) * (0.75 + 0.5 * g);
  vec3 N = vec3(0.0, 0.0, 1.0);
  vec3 plate = base * (uKey * L.z * shadow + uAmbient * ao) + ggx(N, vec3(0.04), 0.22 + 0.06 * g, shadow) + 0.04 * envAt(N) * ao;

  // the turned edge: bare steel rounded over (a quarter-round), its normal turning from up to
  // outward across it, so it catches a line of the key light and, opposite, the card. The lobe
  // widens by how far the normal turns within a pixel, so the line never sparkles.
  if (edge) {
    float e = plateEdge(shape, xi, corner);
    float bw = uBevelMm / uPlateMm;
    float bevel = smoothstep(-bw - 0.5 * px, -bw + 0.5 * px, e);
    if (bevel > 0.0) {
      float sT = clamp((e + bw) / bw, 0.0, 0.995);
      vec3 Nb = vec3(plateNormal(shape, xi, corner) * sT, sqrt(1.0 - sT * sT));
      float turn = vnoise(vec2(e * uPlateMm * 40.0, 0.5), 21u) - 0.5;
      Nb = normalize(Nb + vec3(0.0, 0.0, turn * 0.04));
      float dTheta = px / bw / max(Nb.z, 0.15);
      float a = sqrt(0.18 * 0.18 * 0.18 * 0.18 + 0.25 * dTheta * dTheta);
      vec3 steel = metal(Nb, vec3(0.56, 0.57, 0.59), sqrt(a), 1.0, 1.0);
      plate = mix(plate, steel, bevel);
    }
  }

  // salt. The pile: its smoothed slope (relief pass) for the macro normal, its shadow and AO.
  vec4 tr = splatSample(uTrail, p, xi);
  float aC = tr.r * uGrainArea;                        // grain area per plate area
  // the noise cap (a marked liberty): where the salt lies no thicker than an even sprinkle, it
  // hasn't gathered into a line yet, and it fades from the picture; lines stay as they are. Judged
  // by the pile's smoothed height against an even sprinkle's, so one grain's chance doesn't decide.
  float fly = uFlight;
  if (uClarity > 0.0) {
    float rel = splatSample(uHeight, p, xi).r / max(uMeanH[p], 1e-6);
    float lo = 1.5 * uClarity;
    aC *= smoothstep(lo, lo + 0.5 + uClarity, rel);
    fly *= pow(1.0 - min(uClarity, 1.0), 3.0);         // and the salt in flight thins out (a tenth at 0.55)
  }
  // moving salt dimmed (a marked liberty of the picture, uMoveLight < 1): where the salt keeps hopping,
  // the grains that touch down between hops are dimmed too, by the share of the salt there that moves
  // (the trail's), so only salt that has settled shines; it brightens as it settles
  float calm = 1.0;
  if (uMoveLight < 1.0) {
    float unrest = tr.g / max(tr.r + tr.g, 1e-6);
    calm = mix(1.0, uMoveLight, smoothstep(0.05, 0.6, unrest));
  }
  float covR = 1.0 - exp(-aC);                         // the plate covered by resting grains
  float deep = 1.0 - exp(-max(aC - 1.0, 0.0) * 1.5);   // salt showing between the top grains
  float covP = 1.0 - exp(-tr.b * uPowderArea);
  vec3 Ns = normalize(vec3(-rel.z, -rel.w, 1.0));
  float ndl = dot(Ns, L);
  vec3 pileLit = 0.5 * (uSalt + uSaltB) * (uKey * max(ndl, 0.0) * shadow + uAmbient * ao * (0.55 + 0.45 * Ns.z));
  vec3 under = mix(plate, pileLit * (0.62 * calm), deep);

  // the top grains: one per grain-sized cell of the surface, present with the local coverage;
  // its facet and tone come from the hash of the seeds resting in that splat texel, so they hold
  // still while the grains do and are re-drawn when grains hop in or out
  vec2 back = xi - sw;                                 // surface → plate coords (a sheet: whole squares)
  float cellPx = uGrainCell / px;                      // a grain's size in device px
  vec2 gp = sw / uGrainCell;
  ivec2 ci = ivec2(floor(gp));
  float best = 1e9;
  vec3 bestH = vec3(0.5);
  ivec2 bestC = ci;
  uint bestS = 0u;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      if (cellPx < 1.5 && (i != 0 || j != 0)) continue;   // sub-pixel grains: the cell under the pixel
      ivec2 c = ci + ivec2(i, j);
      vec2 cc = vec2(c) + 0.5;
      uint sd = pcg(floatBitsToUint(texelFetch(uTrail, splatTexel(p, cc * uGrainCell + back), 0).a));
      vec3 h = hash3(c, sd ^ 0x51u);
      if (h.z >= covR) continue;
      vec3 h2 = hash3(c, sd ^ 0xA7u);
      float r = cellPx < 1.5 ? 2.0 : 0.40 + 0.2 * h2.x;           // cells
      float d = length(gp - (cc + (h.xy - 0.5) * 0.55)) - r;
      if (d < best) { best = d; bestH = h2; bestC = c; bestS = sd; }
    }
  }
  float pc = px / uGrainCell;                          // a device px in cells
  float grain = best < 1e8 ? clamp(0.5 - best / max(pc, 1e-4), 0.0, 1.0) : 0.0;
  // the grain: its top tilted from the pile's surface at random, its own tone
  float ta = TAU * bestH.y;
  vec3 Nf = normalize(Ns + vec3(cos(ta), sin(ta), 0.0) * uGrainRelief * sqrt(bestH.z));
  float fdl = dot(Nf, L);
  float tone = 0.74 + 0.5 * bestH.x;
  float diffuse = mix(max(fdl, 0.0), max((fdl + 0.3) / 1.3, 0.0), 0.3);
  vec3 alb = mix(uSalt, uSaltB, hash3(bestC, bestS ^ 0x6Eu).x);   // this grain's own colour
  vec3 top = alb * tone * (uKey * diffuse * shadow + uAmbient * ao * (0.55 + 0.45 * Nf.z));
  // a glint: one of its crystal faces (within ~55° of the pile's normal) facing halfway between
  // the light and the camera
  vec3 hg = hash3(bestC, bestS ^ 0x3Cu);
  float cosT = 1.0 - hg.x * (1.0 - 0.57);
  float sinT = sqrt(max(1.0 - cosT * cosT, 0.0));
  vec3 T1 = normalize(cross(abs(Ns.z) < 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), Ns));
  vec3 T2 = cross(Ns, T1);
  vec3 nf = cosT * Ns + sinT * (cos(TAU * hg.y) * T1 + sin(TAU * hg.y) * T2);
  vec3 H = normalize(L + VIEWDIR);
  float lobe = pow(max(dot(nf, H), 0.0), uGlintSharp);
  top += alb * (uKey * uGlint * lobe * shadow);
  top *= calm;
  vec3 col = mix(under, top, grain);
  gCover = clamp(grain + (1.0 - grain) * deep, 0.0, 1.0);

  // powder: a fine matte dust, lit by the same light
  vec3 powder = uPowder * (uKey * max(ndl, 0.0) * shadow * 0.85 + uKey * 0.15 * L.z + uAmbient * ao);
  col = mix(col, powder, covP);
  gPowder = covP;

  // sand hopping or in flight: each grain where it is this step, a speck of salt on its own
  // lattice (offset half a cell from the resting grains'). Presence, facet and tone are re-drawn
  // every step, so dancing sand twinkles while resting sand holds still.
  {
    vec2 gm = gp + 0.5;
    ivec2 cm = ivec2(floor(gm));
    float bestM = 1e9;
    vec3 mH = vec3(0.5);
    ivec2 mC = cm;
    uint salt = uStepSalt * 0x9E3779B9u + 0x2Du;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        if (cellPx < 1.5 && (i != 0 || j != 0)) continue;
        ivec2 c = cm + ivec2(i, j);
        float m = texelFetch(uMove, splatTexel(p, vec2(c) * uGrainCell + back), 0).g;
        if (m <= 0.0) continue;
        vec3 h = hash3(c, salt);
        if (h.z >= (1.0 - exp(-m * uGrainArea)) * fly) continue;
        vec3 h2 = hash3(c, salt ^ 0x5Bu);
        float r = cellPx < 1.5 ? 2.0 : 0.40 + 0.2 * h2.x;
        float d = length(gm - (vec2(c) + 0.5 + (h.xy - 0.5) * 0.55)) - r;
        if (d < bestM) { bestM = d; mH = h2; mC = c; }
      }
    }
    if (bestM < 1e8) {
      float speck = clamp(0.5 - bestM / max(pc, 1e-4), 0.0, 1.0);
      // a tumbling grain: any facet up to ~50° from the plate's normal
      float ma = TAU * mH.y;
      vec3 Nm = normalize(vec3(cos(ma), sin(ma), 0.0) * 1.2 * sqrt(mH.z) + vec3(0.0, 0.0, 1.0));
      float mdl = dot(Nm, L);
      float mdiff = mix(max(mdl, 0.0), max((mdl + 0.3) / 1.3, 0.0), 0.3);
      vec3 flyAlb = mix(uSalt, uSaltB, mH.z);
      vec3 fly = flyAlb * (0.74 + 0.5 * mH.x) * (uKey * mdiff * shadow + uAmbient * ao * (0.55 + 0.45 * Nm.z)) * uMoveLight;
      vec3 hm = hash3(mC, salt ^ 0xC3u);
      float mc = 1.0 - hm.x * (1.0 - 0.57);
      float ms = sqrt(max(1.0 - mc * mc, 0.0));
      vec3 nm = vec3(ms * cos(TAU * hm.y), ms * sin(TAU * hm.y), mc);
      fly += flyAlb * (uKey * uGlint * pow(max(dot(nm, H), 0.0), uGlintSharp) * shadow) * (uMoveLight * uMoveLight);
      col = mix(col, fly, speck);
    }
  }

  // the bolt and washer at the drive point
  if (bolt) {
    float hc;
    vec3 hw = hardware(q, pxMm, shadow, ao, hc);
    col = mix(col, hw, hc);
  }
  return col;
}

// The share of the room's light the plate hides from a point of the table (xi, plate units) under or
// near it: the plate's view factor from there, the plate at height s. A square by its four corners
// (each the view factor of a rectangle with a corner overhead); a disc exactly.
float vfCorner(float A, float B) {
  float a = sqrt(1.0 + A * A);
  float b = sqrt(1.0 + B * B);
  return (A / a * atan(B / a) + B / b * atan(A / b)) * 0.15915494;
}
float plateCover(int shape, vec2 xi, float s) {
  if (shape == 1) {
    float r2 = dot(xi, xi);
    float c2 = s * s;
    float k = c2 + r2 + 0.25;
    return 0.5 * (1.0 - (c2 + r2 - 0.25) / sqrt(max(k * k - r2, 1e-12)));
  }
  vec2 lo = (vec2(-0.5) - xi) / s;
  vec2 hi = (vec2(0.5) - xi) / s;
  return vfCorner(hi.x, hi.y) - vfCorner(lo.x, hi.y) - vfCorner(hi.x, lo.y) + vfCorner(lo.x, lo.y);
}

// One plate on its ground: the surface under it, the plate's shadow there (the key light's, and the
// room's light it hides, which darkens the table softly round and under it), the plate with its edge.
vec3 onePlate(int p, vec2 xi, float px) {
  vec3 L = uLight;
  int shape = uShapes[p];
  float corner = uCornerMm / uPlateMm;
  float edge = plateEdge(shape, xi, corner);           // plate units, < 0 on the plate
  float stand = uStandMm / uPlateMm;
  vec2 shift = L.xy / max(L.z, 0.05) * stand;
  float pen = stand * tan(uLightSize) / max(L.z, 0.05) + px;
  float lit = smoothstep(-pen, pen, plateEdge(shape, xi + shift, corner));
  // the room's share fades out by 2.5 stands from the edge (it is a few hundredths there), so the
  // table meets the canvas cleared round the view without a step (SandShade.shadowReach)
  float cover = plateCover(shape, xi, stand) * (1.0 - smoothstep(1.5 * stand, 2.5 * stand, edge));
  vec3 ground = uGround * (uKey * L.z * lit + uAmbient * 4.0 * (1.0 - cover));
  float onPlate = smoothfall(-0.5 * px, 0.5 * px, edge);
  gPlate = onPlate;
  if (onPlate <= 0.0) return ground;
  vec3 face = shadeFace(p, xi, xi, px, true, false);
  gCover *= onPlate;
  gPowder *= onPlate;
  return mix(ground, face, onPlate);
}

// The print: which plate a square shows, and where in that plate's photo it is. n plates take
// turns in a block (1×1, 2×1, 3×1 or 2×2 squares); the rule places the block's photos:
//   repeat   as they are, block after block
//   mirror   each block mirrored across its edges, so lines meet their own reflections (chevrons)
//   turn     each square turned a quarter more than the last, round every 2×2 (a pinwheel)
//   scatter  each square turned and flipped at random (seeded by the square)
int tilePlate(ivec2 c, out ivec2 inBlock, out ivec2 block) {
  int n = clamp(uTilePlates, 1, 4);
  ivec2 b = n == 4 ? ivec2(2, 2) : ivec2(n, 1);
  block = ivec2(floor(vec2(c) / vec2(b)));
  inBlock = c - block * b;
  return inBlock.x + b.x * inBlock.y;
}
vec2 quarter(vec2 l, int k) {
  k = k & 3;
  return k == 0 ? l : k == 1 ? vec2(l.y, -l.x) : k == 2 ? -l : vec2(-l.y, l.x);
}

void main() {
  vec2 w = plateCoord();
  float px = pixelSize();
  vec3 col;
  if (uTiling == 0) {
    col = onePlate(uPlate, w, px);
  } else {
    vec2 v = mat2(uWallTurn.xy, uWallTurn.zw) * w;
    vec2 cf = floor(v + 0.5);
    ivec2 c = ivec2(cf);
    vec2 l = v - cf;                                   // where in its square, [−½, ½)
    if (uTiling == 1) {
      // the sheet's block (C squares a side) is the plate: plate units are blocks
      float C = float(clamp(uBlocks[uPlate], 1, 4));
      vec2 vb = v / C;
      col = shadeFace(uPlate, vb - floor(vb + 0.5), vb, px / C, false, true);
    } else if (uTogether == 1) {
      // every square the rig's picture: the plates in one exposure (lighten), the square's figure
      // mirrored, turned or scattered by the rule, cropped to the plate's face
      int n = clamp(uTilePlates, 1, 4);
      vec2 xi = l;
      if (uRule == 1) {
        ivec2 odd = c & 1;
        if (odd.x == 1) xi.x = -xi.x;
        if (odd.y == 1) xi.y = -xi.y;
      } else if (uRule == 2) {
        ivec2 m = c & 1;
        xi = quarter(l, m.y == 0 ? m.x : 3 - m.x);
      } else if (uRule == 3) {
        uint hc = pcg(uint(c.x + 65536) * 0x8DA6B343u ^ uint(c.y + 65536) * 0xD8163841u ^ 0x5Au);
        xi = quarter(l, int(hc & 3u));
        if ((hc & 4u) != 0u) xi.x = -xi.x;
      }
      col = vec3(0.0);
      float cover = 0.0;
      float powder = 0.0;
      for (int q = 0; q < 4; q++) {
        if (q >= n) break;
        vec3 cq = uShapes[q] == 0 ? shadeFace(q, xi * uCrop, xi * uCrop, px * uCrop, false, false) : onePlate(q, xi, px);
        col = max(col, cq);
        cover = max(cover, gCover);
        powder = max(powder, gPowder);
      }
      gCover = cover;
      gPowder = powder;
    } else {
      ivec2 inBlock;
      ivec2 block;
      int p = tilePlate(c, inBlock, block);
      int n = clamp(uTilePlates, 1, 4);
      ivec2 b = n == 4 ? ivec2(2, 2) : ivec2(n, 1);
      vec2 xi = l;
      if (uRule == 1) {
        // mirror the whole block across its edges: a square and its neighbour across a block's
        // edge are one plate, reflected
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
      if (uShapes[p] == 0) {
        // a square plate: the photo cropped to its face, so the squares meet without its edge
        float k = uCrop;
        col = shadeFace(p, xi * k, xi * k, px * k, false, false);
      } else {
        col = onePlate(p, xi, px);
      }
    }
  }

  if (uOut == 1) {
    // the mask for prints: the grains, the plate and the powder, without light or tone
    outColor = vec4(gCover, gPlate, gPowder, 1.0);
    return;
  }
  col *= uExposure;
  vec3 outc = srgbEncode(agx(col));
  outc += (hash1(ivec2(gl_FragCoord.xy), 91u) - 0.5) / 255.0;
  outColor = vec4(outc, 1.0);
}
`

export const SAND_FS = sandFs(false)
export const SAND_LIQUID_FS = sandFs(true)
