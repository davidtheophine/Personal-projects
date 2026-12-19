// Shared GLSL: hashing (integer PCG; never fract(sin)), noise, Fresnel, the light rig and the
// output transform. three.js prepends `#version 300 es` and highp precision (glslVersion GLSL3).
//
// RULE: never reverse smoothstep's edges (smoothstep(b, a, x) with b > a). It's undefined in
// GLSL: Chrome computes the inverted ramp, iPhone GPUs return garbage. Use smoothfall().

export const COMMON = /* glsl */ `
const float PI = 3.14159265359;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float smoothfall(float a, float b, float x) { return 1.0 - smoothstep(a, b, x); }
float wrapPi(float a) { return a - 6.28318530718 * floor((a + PI) / 6.28318530718); }

uvec3 pcg3d(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
vec3 hash33(vec3 p) {
  uvec3 h = pcg3d(uvec3(ivec3(floor(p)) + ivec3(1 << 20)));
  return vec3(h) * (1.0 / 4294967296.0);
}
vec4 hash42(vec2 p) {
  uvec3 h = pcg3d(uvec3(ivec2(floor(p)) + ivec2(1 << 20), 7u));
  uvec3 k = pcg3d(h + 101u);
  return vec4(vec3(h), float(k.x)) * (1.0 / 4294967296.0);
}

// Value noise in 3D (quintic fade). Anything textured in a volume uses 3D noise: 2D noise on a
// surface-plane basis striped across the bottle three times in v1.
float vnoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = p - i;
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = hash33(i).x;
  float b = hash33(i + vec3(1.0, 0.0, 0.0)).x;
  float c = hash33(i + vec3(0.0, 1.0, 0.0)).x;
  float d = hash33(i + vec3(1.0, 1.0, 0.0)).x;
  float e = hash33(i + vec3(0.0, 0.0, 1.0)).x;
  float g = hash33(i + vec3(1.0, 0.0, 1.0)).x;
  float h = hash33(i + vec3(0.0, 1.0, 1.0)).x;
  float k = hash33(i + vec3(1.0, 1.0, 1.0)).x;
  return mix(mix(mix(a, b, u.x), mix(c, d, u.x), u.y), mix(mix(e, g, u.x), mix(h, k, u.x), u.y), u.z);
}

// Exact dielectric Fresnel for unpolarised light. cosi = cos of the incident angle (0..1).
float fresnelD(float cosi, float n1, float n2) {
  cosi = sat(cosi);
  float eta = n1 / n2;
  float s2 = eta * eta * (1.0 - cosi * cosi);
  if (s2 >= 1.0) return 1.0;
  float cost = sqrt(1.0 - s2);
  float rs = (n1 * cosi - n2 * cost) / (n1 * cosi + n2 * cost);
  float rp = (n1 * cost - n2 * cosi) / (n1 * cost + n2 * cosi);
  return 0.5 * (rs * rs + rp * rp);
}

// ---------------------------------------------------------------------------------------------
// The light rig: glass photographed on black, symmetric about the lens so every bearing of the
// needle looks right. Rig space: +z toward the camera.
//   card  a hidden card straight behind (~11 deg): only light through the beer reaches the lens
//   rim   a ring behind (16 deg-34 deg): thin bright edges just inside both silhouettes
//   key   a soft ring around the lens (20 deg-50 deg): the long gloss bands along the body
//   top   a wide softbox above: the one asymmetric light, its highlight glides as it turns
// ---------------------------------------------------------------------------------------------
uniform vec4 uRigI;    // key, rim, glow (card), top
uniform vec3 uRigWarm; // colour of the lights
uniform vec3 uRigCard; // colour of the card
uniform mat3 uB2R;     // bottle-space direction -> rig space

vec3 rig(vec3 d, float blur, float cardW) {
  float cz = clamp(d.z, -1.0, 1.0);
  float aB = acos(-cz);
  float aF = PI - aB;
  float w = 0.025 + blur;
  float spread = 1.0 / (1.0 + 5.0 * blur);
  // a wide, flat-topped card (~34 deg): the whole beer body sees it and falls off smoothly toward
  // the sides (a narrow card lit only the middle quarter and left the rest striped)
  float card = exp(-pow(aB / (0.22 + w), 2.0));
  float rim = smoothstep(0.26 - w, 0.31 + w, aB) * smoothfall(0.54 - w, 0.62 + w, aB);
  // the key: a bright, fairly narrow ring around the lens (22 deg-36 deg): two gloss streaks
  float key = smoothstep(0.4 - w, 0.43 + w, aF) * smoothfall(0.55 - w, 0.6 + w, aF);
  // light from the upper left: the rings are brighter on that side, so the highlights differ
  // left to right and travel as the needle turns (every bearing still reads)
  float side = smoothstep(-0.6, 0.9, dot(normalize(d.xy + vec2(1e-5, 0.0)), vec2(-0.45, 0.89)));
  key *= 0.6 + 0.4 * side;
  rim *= 0.76 + 0.24 * side;
  vec3 td = normalize(vec3(d.x * 0.42, d.y, d.z));
  float ta = acos(clamp(dot(td, vec3(0.0, 0.8, 0.6)), -1.0, 1.0));
  float top = smoothfall(0.2 - w, 0.36 + w, ta);
  // through the beer the rim would band the body: the card carries it there
  float rimW = cardW > 0.99 ? 0.0 : 1.0;
  vec3 L = vec3(0.0009, 0.0009, 0.001);
  L += uRigCard * (card * uRigI.z * 3.3 * cardW);
  L += uRigWarm * (rim * uRigI.y * 3.4 * spread * rimW);
  L += uRigWarm * (key * uRigI.x * 5.5 * spread * spread);
  L += uRigWarm * (top * uRigI.w * 2.5 * spread);
  return L;
}
// Only the top softbox: the single catchlight on a water bead.
vec3 rigTop(vec3 d, float blur) {
  float w = 0.025 + blur;
  vec3 td = normalize(vec3(d.x * 0.42, d.y, d.z));
  float ta = acos(clamp(dot(td, vec3(0.0, 0.8, 0.6)), -1.0, 1.0));
  return uRigWarm * (smoothfall(0.2 - w, 0.36 + w, ta) * uRigI.w * 2.5 + 0.0) + uRigWarm * 0.0;
}

// The card is cut to the beer, as photographers cut theirs to the liquid: rays that never passed
// through beer see only a faint leak of it, so empty glass reads as clear glass on black.
uniform float uCardLeak;
vec3 envB(vec3 dB, float blur) { return rig(normalize(uB2R * dB), blur, 1.0); }

// What a matte surface facing n receives from the rig (irradiance, roughly): the key ring
// around the lens, the top box, a little of the rim behind, a whisper of studio fill.
vec3 rigDiffuseB(vec3 nB) {
  vec3 n = normalize(uB2R * nB);
  float key = sat(n.z * 0.85 + 0.15);
  float top = sat(dot(n, vec3(0.0, 0.8, 0.6)) * 0.9 + 0.1);
  float rim = sat(-n.z * 0.7 + 0.1);
  return uRigWarm * (key * uRigI.x * 0.62 + top * uRigI.w * 0.55 + rim * uRigI.y * 0.12) + vec3(0.012);
}
vec3 envC(vec3 dB, float blur, float cardW) { return rig(normalize(uB2R * dB), blur, cardW); }
vec3 rigTopB(vec3 dB, float blur) { return rigTop(normalize(uB2R * dB), blur); }

// ---------------------------------------------------------------------------------------------
// Output: linear HDR -> AgX (punchy look) -> sRGB. Every custom shader ends here, glass, beer and
// cap alike (v1 tonemapped some materials and not others).
// ---------------------------------------------------------------------------------------------
uniform float uExposure;

vec3 agxCurve(vec3 x) {
  vec3 x2 = x * x;
  vec3 x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
vec3 outputColor(vec3 c) {
  const mat3 inM = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051,
                        0.0784335999999992, 0.878468636469772, 0.0784336,
                        0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const mat3 outM = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438,
                         -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
                         -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  const float lo = -12.47393;
  const float hi = 4.026069;
  c = max(c * uExposure, vec3(1e-10));
  c = inM * c;
  c = clamp(log2(c), lo, hi);
  c = (c - lo) / (hi - lo);
  c = agxCurve(c);
  // "punchy": a touch more contrast and saturation
  c = pow(max(c, vec3(0.0)), vec3(1.25));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = l + (c - l) * 1.3;
  c = outM * c;
  c = clamp(c, 0.0, 1.0);
  c = pow(c, vec3(2.2));
  // linear -> sRGB
  vec3 lowc = c * 12.92;
  vec3 highc = 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055;
  return mix(lowc, highc, step(vec3(0.0031308), c));
}
`
