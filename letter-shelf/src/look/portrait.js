// The sender's face, printed for a stamp: full colour, mono, duotone, a halftone dot screen,
// a line engraving, a two-colour riso print slightly out of register, or a colour halftone — four
// screens of cyan, magenta, yellow and black dots, each at its own angle, as a colour photo is
// printed.

export const PORTRAIT_UNIFORMS = [
  ['mode', 1], // 0 colour, 1 mono, 2 duotone, 3 halftone, 4 engraving, 5 riso, 6 colour halftone
  ['colA', 3], // ink
  ['colB', 3], // paper
  ['contrast', 1],
  ['dotSize', 1], // pt
  ['angle', 1], // radians
  ['shift', 2], // riso misregistration, pt
]

export const PORTRAIT_MODES = ['color', 'mono', 'duotone', 'halftone', 'engraving', 'riso', 'cmyk']

const decl = PORTRAIT_UNIFORMS.map(([n, k]) => `uniform ${k === 1 ? 'float' : `float${k}`} ${n};`).join('\n')

export const PORTRAIT_SKSL = `
uniform shader photo;
${decl}

float lum(float3 c) { return dot(c, float3(0.299, 0.587, 0.114)); }
float tone(float2 p) {
  float l = lum(float3(photo.eval(p).rgb));
  return clamp((l - 0.5) * contrast + 0.5, 0.0, 1.0);
}
float2 rot(float2 q, float a) {
  float c = cos(a);
  float s = sin(a);
  return float2(c * q.x - s * q.y, s * q.x + c * q.y);
}
// how much ink a halftone cell puts at p, for a tone L (0 dark … 1 light)
float dots(float2 p, float L, float a) {
  float2 r = rot(p, a) / max(0.4, dotSize);
  float2 c = fract(r) - 0.5;
  float rad = sqrt(1.0 - L) * 0.64;
  return 1.0 - smoothstep(rad - 0.07, rad + 0.07, length(c));
}

// a screen's dot at p for an ink's coverage (0 none … 1 solid), the screen turned by a
float screen(float2 p, float cov, float a) {
  if (cov < 0.02) return 0.0;
  float2 r = rot(p, a) / max(0.4, dotSize);
  float2 c = fract(r) - 0.5;
  float rad = sqrt(cov / 3.14159) * 1.06;
  return 1.0 - smoothstep(rad - 0.08, rad + 0.08, length(c));
}
half4 main(float2 p) {
  half4 s = photo.eval(p);
  if (mode < 0.5) return s;
  if (mode > 5.5) {
    // colour halftone: the photo separated into cyan, magenta, yellow and black, each printed as
    // its own dot screen (15, 75, 0 and 45 degrees), the inks multiplying on the paper
    float3 rgb = clamp((float3(s.rgb) - 0.5) * contrast + 0.5, 0.0, 1.0);
    float k = 1.0 - max(rgb.r, max(rgb.g, rgb.b));
    float inv = 1.0 / max(0.001, 1.0 - k);
    float dc = screen(p, (1.0 - rgb.r - k) * inv, 0.2618);
    float dm = screen(p, (1.0 - rgb.g - k) * inv, 1.309);
    float dy = screen(p, (1.0 - rgb.b - k) * inv, 0.0);
    float dk = screen(p, k * 0.9, 0.7854);
    float3 c = colB;
    c *= mix(float3(1.0), float3(0.0, 0.63, 0.92), dc);
    c *= mix(float3(1.0), float3(0.93, 0.1, 0.55), dm);
    c *= mix(float3(1.0), float3(1.0, 0.92, 0.05), dy);
    c *= mix(float3(1.0), float3(0.14, 0.14, 0.16), dk);
    return half4(half3(c), 1.0);
  }
  float L = tone(p);
  if (mode < 1.5) return half4(half3(L), 1.0);
  if (mode < 2.5) return half4(half3(mix(colA, colB, L)), 1.0);
  if (mode < 3.5) return half4(half3(mix(colB, colA, dots(p, L, angle))), 1.0);
  if (mode < 4.5) {
    float2 r = rot(p, angle) / max(0.4, dotSize * 0.6);
    float line = fract(r.y + 0.18 * sin(r.x * 0.42));
    float w = (1.0 - L) * 0.92;
    float ink = 1.0 - smoothstep(w, w + 0.14, abs(line - 0.5) * 2.0);
    return half4(half3(mix(colB, colA, ink)), 1.0);
  }
  // riso: two inks, each its own screen, a little out of register; overlaps multiply
  float La = tone(p + shift);
  float Lb = tone(p - shift);
  float ia = dots(p + shift, La, angle);
  float ib = dots(p - shift, mix(Lb, 1.0, 0.35), angle + 0.52);
  float3 inkB = float3(0.98, 0.42, 0.52);
  float3 c = colB * mix(float3(1.0), colA, ia) * mix(float3(1.0), inkB, ib * 0.8);
  return half4(half3(c), 1.0);
}
`

export function compilePortrait(Skia) {
  const effect = Skia.RuntimeEffect.Make(PORTRAIT_SKSL)
  if (!effect) throw new Error('portrait shader failed to compile')
  return effect
}

export function packPortrait(v) {
  const out = []
  for (const [n, k] of PORTRAIT_UNIFORMS) {
    const x = v[n]
    if (k === 1) out.push(x)
    else for (let i = 0; i < k; i++) out.push(x[i])
  }
  return out
}
