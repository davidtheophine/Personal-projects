// An artwork printed as a stamp (posterArtworks.js): one runtime effect over the artwork's image,
// seven ways of printing it, each the way real stamps (and fine-art prints) are printed —
//   0 gravure       photogravure in full colour: continuous tone, rich darks, a fine screen of
//                   cells (about 150 to the inch) whose walls show only under a loupe
//   1 offset        lithography: cyan, magenta, yellow and black dots on rotated screens, a
//                   rosette as fine as a modern stamp's, colour-corrected so it prints the colour
//                   the picture is
//   2 screenprint   in its own five colours (analyse.js), each a flat plate of ink, their edges
//                   meeting softly, as screen inks do; the plates' inks can be any five
//   3 riso          two drums: a dark ink carries the drawing, a spot colour the tones; riso's
//                   fine, uneven grain, the drums a little out of register
//   4 duotone       continuous tone in two inks: a dark one carries the shadows, a tone ink the
//                   middle, the lights left to the paper
//   5 engraved      recess printing: lines cut across it, as thick as the tone is deep, crossing
//                   in the darks, in one ink — over a pale colour print if `under`
//   6 one ink       photogravure in a single deep ink (a classic one-colour stamp)
// Every structure is drawn at its true size (`cell` pt), and only as far as the pixels it lands
// on can show it (`pxpt`): smaller than a few pixels, a screen prints as the tone it makes — as a
// stamp looks at arm's length — so nothing aliases into moiré on a small stamp, and the big view
// shows what a loupe would.
// Every process starts the same (prep): its old paper cleaned toward the stamp's white, then its
// warmth, colour and contrast (an S-curve, so its lights and darks keep their detail), then fade
// (the darks lifted and the colour softened, as an old stamp's are) and tint. It prints onto the
// stamp's paper, multiplying, as ink does.

export const ART_PROCESSES = ['gravure', 'offset', 'screen', 'riso', 'duotone', 'engraved', 'oneink']

export const ART_UNIFORMS = [
  ['mode', 1],
  ['paper', 3], // the stamp's paper
  ['src', 3], // the artwork's own paper (its lightest)
  ['whiten', 1], // 0 its paper as it is … 1 cleaned to the stamp's
  ['sat', 1],
  ['contrast', 1],
  ['warm', 1], // −1 cool … 1 warm
  ['fade', 1], // 0 … 1: soft, old ink
  ['tint', 1], // 0 … 1: the whole washed toward ink A
  ['cell', 1], // the screen's (or the engraving's lines') pitch, pt
  ['shift', 2], // plates out of register, pt
  ['inkA', 3], // one ink, the engraving's, duotone's shadows, riso's drawing
  ['inkB', 3], // duotone's tone, riso's colour
  ['under', 1], // the engraving: how much of a pale colour print shows under its lines
  ['angle', 1], // the engraving's lines, radians
  ['pxpt', 1], // device pixels to the pt where it's drawn
  ['seed', 1], // its own grain
  ['key0', 3], // screenprint: its five colours as scanned (which plate a colour is)
  ['key1', 3],
  ['key2', 3],
  ['key3', 3],
  ['key4', 3],
  ['ink0', 3], // … and what each plate prints in
  ['ink1', 3],
  ['ink2', 3],
  ['ink3', 3],
  ['ink4', 3],
]

const decl = ART_UNIFORMS.map(([n, k]) => `uniform ${k === 1 ? 'float' : `float${k}`} ${n};`).join('\n')

export const ART_SKSL = `
uniform shader art;
${decl}

float lum(float3 c) { return dot(c, float3(0.2126, 0.7152, 0.0722)); }
float3 raw(float2 p) { return float3(art.eval(p).rgb); }
float hash(float2 p) { return fract(sin(dot(p, float2(127.1, 311.7))) * 43758.5453); }
float vnoise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  float2 w = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + float2(1.0, 0.0));
  float c = hash(i + float2(0.0, 1.0));
  float d = hash(i + float2(1.0, 1.0));
  return mix(mix(a, b, w.x), mix(c, d, w.x), w.y);
}
float2 rot(float2 q, float a) {
  float cs = cos(a);
  float sn = sin(a);
  return float2(cs * q.x - sn * q.y, sn * q.x + cs * q.y);
}
// how much of a structure pitch pt across the pixels can show: none under two pixels, all of it
// from five
float vis(float pitch) { return clamp((pitch * pxpt - 2.0) / 3.0, 0.0, 1.0); }

// contrast as an S-curve about the middle (k > 1), or toward grey (k < 1)
float3 scurve(float3 c, float k) {
  float3 s = c * c * (3.0 - 2.0 * c);
  if (k >= 1.0) return mix(c, s, clamp((k - 1.0) * 1.6, 0.0, 1.0));
  return mix(float3(0.5), c, k);
}
float3 prep(float3 c) {
  float3 w = mix(float3(1.0), max(src, float3(0.05)), whiten);
  c = clamp(c / w, 0.0, 1.0);
  c = clamp(c + float3(0.035, 0.01, -0.035) * warm, 0.0, 1.0);
  float l = lum(c);
  c = clamp(mix(float3(l), c, sat), 0.0, 1.0);
  c = scurve(c, contrast);
  // faded: the darks lift and the colour softens (no cast: an old ink, not a yellowed one)
  float fl = lum(c);
  c = mix(c, mix(float3(fl), c, 0.72) * 0.8 + 0.17, fade);
  c = mix(c, mix(inkA, float3(1.0), lum(c)), tint);
  return clamp(c, 0.0, 1.0);
}

// a gravure cell's walls at p: 1 on a wall, 0 in a cell (a 45-degree screen, pitch pt)
float walls(float2 p, float pitch) {
  float2 f = abs(fract(rot(p, 0.7854) / pitch) - 0.5);
  return smoothstep(0.36, 0.5, max(f.x, f.y));
}
// how much the walls show at a depth d (0 paper … 1 solid): most in the middle tones; in the
// lights there's little ink to show them, in the deepest darks the cells flood over them
float wallShow(float d) { return smoothstep(0.05, 0.4, d) * (1.0 - smoothstep(0.78, 1.0, d)); }

// a halftone dot covering cov of its cell: the round spot that joins into a checkerboard at half
// and opens into holes past it; a little soft at its edge, where the ink spreads into the paper
float halftone(float2 p, float cov, float a, float pitch) {
  if (cov <= 0.001) return 0.0;
  if (cov >= 0.999) return 1.0;
  float2 q = rot(p, a) / pitch;
  float s = 0.5 * (cos(6.2831853 * q.x) + cos(6.2831853 * q.y));
  float z = 1.0 - 2.0 * cov;
  float t = z * (0.5505 + z * z * (0.6915 - 0.2457 * z * z));
  float aa = clamp(2.2 / (pitch * pxpt), 0.2, 1.6);
  return smoothstep(t - aa, t + aa, s);
}

// riso's grain: an organic noise about 0.16 pt across (its two octaves), for ink to be laid
// through where it's lower than the ink's cover
float grain(float2 p, float g, float s) {
  return 0.62 * vnoise(p / g + s) + 0.38 * vnoise(p / (g * 0.47) + s * 1.7 + 11.0);
}

half4 main(float2 p) {
  // --- gravure, and one ink -------------------------------------------------------------------
  if (mode < 0.5 || mode > 5.5) {
    float3 c = prep(raw(p));
    float pitch = max(0.2, cell);
    float w = walls(p, pitch) * vis(pitch);
    float d = 1.0 - lum(c);
    if (mode > 5.5) {
      // the picture in one ink's depths, a little deeper than its tone (an ink film, not a tint)
      float cov = clamp(pow(d, 0.9) * 1.05, 0.0, 1.0);
      cov *= 1.0 - 0.18 * w * wallShow(cov);
      return half4(half3(paper * (1.0 - cov * (1.0 - inkA))), 1.0);
    }
    float3 ink = mix(c, float3(1.0), 0.18 * w * wallShow(d));
    // a gravure's film of ink: rich, its darks deep
    return half4(half3(paper * mix(float3(0.035), float3(1.0), ink)), 1.0);
  }
  // --- offset ---------------------------------------------------------------------------------
  if (mode < 1.5) {
    float3 t = mix(float3(0.05), float3(1.0), prep(raw(p)));
    // separated with black taking the grey (GCR), the rest in cyan, magenta and yellow
    float k = 1.0 - max(t.r, max(t.g, t.b));
    float inv = 1.0 / max(0.001, 1.0 - k);
    float cc = clamp((1.0 - t.r - k) * inv, 0.0, 1.0);
    float cm = clamp((1.0 - t.g - k) * inv, 0.0, 1.0);
    float cy = clamp((1.0 - t.b - k) * inv, 0.0, 1.0);
    float pitch = max(0.2, cell);
    float v = vis(pitch);
    if (v < 0.01) return half4(half3(paper * t), 1.0);
    float3 C = float3(0.0, 0.62, 0.92);
    float3 M = float3(0.90, 0.10, 0.52);
    float3 Y = float3(1.0, 0.90, 0.05);
    float3 K = float3(0.12, 0.12, 0.13);
    float2 r = shift * 0.12;
    float dc = halftone(p + r, cc, 0.2618, pitch);
    float dm = halftone(p - r, cm, 1.309, pitch);
    float dy = halftone(p, cy, 0.0, pitch);
    float dk = halftone(p, k, 0.7854, pitch);
    float3 h = (1.0 - dc * (1.0 - C)) * (1.0 - dm * (1.0 - M)) * (1.0 - dy * (1.0 - Y)) * (1.0 - dk * (1.0 - K));
    // what those inks make, on average, for these covers: the dots corrected to print the colour
    // the picture is (no cast), the screen only as far as the pixels resolve it, and a little of
    // the ink's spread between the dots
    float3 mean = (1.0 - cc * (1.0 - C)) * (1.0 - cm * (1.0 - M)) * (1.0 - cy * (1.0 - Y)) * (1.0 - k * (1.0 - K));
    float3 dots = clamp(h * t / max(mean, float3(0.03)), 0.0, 1.0);
    return half4(half3(paper * mix(t, dots, v * 0.6)), 1.0);
  }
  // --- screenprint ----------------------------------------------------------------------------
  if (mode < 2.5) {
    float3 s0 = raw(p);
    float3 s1 = raw(p + shift * 0.35);
    // each plate where the picture is nearest its colour, the plates' edges meeting softly
    float d0 = distance(s0, key0);
    float d1 = distance(s1, key1);
    float d2 = distance(s0, key2);
    float d3 = distance(s1, key3);
    float d4 = distance(s0, key4);
    float m = min(min(min(d0, d1), min(d2, d3)), d4);
    float tau = 0.045;
    float w0 = exp((m - d0) / tau);
    float w1 = exp((m - d1) / tau);
    float w2 = exp((m - d2) / tau);
    float w3 = exp((m - d3) / tau);
    float w4 = exp((m - d4) / tau);
    float3 col = (w0 * ink0 + w1 * ink1 + w2 * ink2 + w3 * ink3 + w4 * ink4) / (w0 + w1 + w2 + w3 + w4);
    // a thick film of ink, flat, the screen's mesh faint in it under a loupe
    float mesh = walls(p, 0.22) * vis(0.22) * 0.05;
    return half4(half3(paper * mix(col, float3(1.0), mesh)), 1.0);
  }
  // --- riso -----------------------------------------------------------------------------------
  if (mode < 3.5) {
    float3 cA = prep(raw(p + shift));
    float3 cB = prep(raw(p - shift));
    // the drawing in ink A (the darks); the tones in ink B
    float covA = smoothstep(0.34, 0.96, 1.0 - lum(cA));
    float covB = clamp(pow(1.0 - lum(cB), 0.85) * 0.92, 0.0, 1.0);
    float g = 0.16;
    float v = vis(g * 2.0) * 0.7;
    float aa = clamp(1.3 / (g * pxpt), 0.04, 0.5);
    float nA = grain(p, g, seed);
    float nB = grain(p, g, seed + 37.0);
    float gA = 1.0 - smoothstep(covA - aa, covA + aa, nA);
    float gB = 1.0 - smoothstep(covB - aa, covB + aa, nB);
    // a drum's ink is never quite even: lighter in broad soft patches
    float starveA = 0.9 + 0.1 * vnoise(p * 0.09 + seed * 3.0);
    float starveB = 0.88 + 0.12 * vnoise(p * 0.07 + seed * 5.0 + 3.0);
    float a = mix(covA, gA, v) * starveA;
    float b = mix(covB, gB, v) * starveB;
    float3 o = paper * mix(float3(1.0), inkB, b) * mix(float3(1.0), inkA, a);
    return half4(half3(o), 1.0);
  }
  // --- duotone --------------------------------------------------------------------------------
  if (mode < 4.5) {
    float3 c = prep(raw(p));
    float d = 1.0 - lum(c);
    float pitch = max(0.2, cell);
    float w = walls(p, pitch) * vis(pitch);
    // the dark ink in the shadows, the tone ink through the middle
    float kD = pow(smoothstep(0.22, 1.0, d), 1.3);
    float kT = clamp(pow(d, 0.82) * 0.95, 0.0, 1.0);
    kT *= 1.0 - 0.16 * w * wallShow(kT);
    float3 o = paper * (1.0 - kT * (1.0 - inkB)) * (1.0 - kD * (1.0 - inkA));
    return half4(half3(o), 1.0);
  }
  // --- engraved -------------------------------------------------------------------------------
  float3 c = prep(raw(p));
  float d = 1.0 - lum(c);
  float pitch = max(0.25, cell);
  float v = vis(pitch);
  // the engraver's lines across it at its angle, meandering a little as a cut line does
  float2 q = rot(p, angle) / pitch;
  float wave = 0.22 * sin(q.x * 0.21 + 1.4 * vnoise(q * 0.06 + seed));
  float f = abs(fract(q.y + wave) - 0.5) * 2.0;
  // thin in the lights, wide in the darks: paper shows between the lines through the middle tones
  float w1 = clamp(pow(d, 1.25) * 1.08, 0.0, 1.0);
  float aa = clamp(1.3 / (pitch * pxpt), 0.06, 1.0);
  float lines = 1.0 - smoothstep(w1 - aa, w1 + aa, f);
  // crossed in the deepest darks
  float2 q2 = rot(p, angle + 1.0472) / pitch;
  float f2 = abs(fract(q2.y + wave * 0.6) - 0.5) * 2.0;
  float w2 = clamp((d - 0.7) * 2.4, 0.0, 0.8);
  float crossed = w2 > 0.005 ? 1.0 - smoothstep(w2 - aa, w2 + aa, f2) : 0.0;
  // from afar, the lines are the tone they make
  float ink = mix(clamp(pow(d, 1.25) * 1.08, 0.0, 1.0), max(lines, crossed), v);
  float3 base = mix(float3(1.0), mix(float3(1.0), c, 0.6), under);
  return half4(half3(paper * base * (1.0 - ink * (1.0 - inkA))), 1.0);
}
`

export function compileArtPrint(Skia) {
  const effect = Skia.RuntimeEffect.Make(ART_SKSL)
  if (!effect) throw new Error('art print shader failed to compile')
  return effect
}

/** The effect's uniforms, in its order, from { mode, paper: [r,g,b], … }. */
export function packArtPrint(v) {
  const out = []
  for (const [n, k] of ART_UNIFORMS) {
    const x = v[n]
    if (k === 1) out.push(Number(x) || 0)
    else for (let i = 0; i < k; i++) out.push(Number(x && x[i]) || 0)
  }
  return out
}

const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
const cl = (v) => Math.min(1, Math.max(0, v))

/** The shader's own first steps (prep), on one colour (rgb 0–1): for inks that match the print. */
export function prepColour(c, { src = [1, 1, 1], whiten = 0, sat = 1, contrast = 1, warm = 0, fade = 0, tint = 0, inkA = [0, 0, 0] } = {}) {
  let o = c.map((v, i) => cl(v / Math.max(0.05, 1 + (Math.max(0.05, src[i]) - 1) * whiten)))
  o = [cl(o[0] + 0.035 * warm), cl(o[1] + 0.01 * warm), cl(o[2] - 0.035 * warm)]
  const l = lum(o)
  o = o.map((v) => cl(l + (v - l) * sat))
  if (contrast >= 1) {
    const t = cl((contrast - 1) * 1.6)
    o = o.map((v) => v + (v * v * (3 - 2 * v) - v) * t)
  } else o = o.map((v) => 0.5 + (v - 0.5) * contrast)
  const fl = lum(o)
  o = o.map((v) => v + ((fl + (v - fl) * 0.72) * 0.8 + 0.17 - v) * fade)
  const tl = lum(o)
  o = o.map((v, i) => v + (inkA[i] + (1 - inkA[i]) * tl - v) * tint)
  return o.map(cl)
}
