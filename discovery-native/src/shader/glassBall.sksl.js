import { GLASS } from '../config.js'

// SkSL for a glass ball with an album cover inside it. Plain string (no Skia import) so the
// tests can compile it with CanvasKit in Node; glassBall.js compiles it for the app.
//
// Drawn in the ball's own units: the ball is the unit circle at the origin (the grid scales
// and moves the canvas to each cover), and `image` is the cover mapped onto [-1, 1]². The cover
// lies on a plane through the ball's middle and is seen through the front surface: refraction
// magnifies its middle and squeezes it toward the rim, with a slightly different bend per
// colour (chromatic aberration, strongest at the rim). The rim also mirrors a soft studio
// (Fresnel): a bright floor below, a bright horizon behind (it lights the sides, so even a
// black cover keeps its outline on the black grid) and a soft box in front and above. A glint
// sits where `light` reflects, and the glass darkens toward the edge, where it's thickest.
//
// The player's cover squares off as it grows out of the ball, and the glass takes the same
// shape on the way: a square with rounded corners whose edge curves down like the ball's rim
// (over the corner radius) around a flat middle, so it thins into a glass tile and then into
// plain art without ever showing a round lens inside a squarer cover.
//
//   ior         index of refraction (1 = flat glass, 1.45 ≈ real glass)
//   aberration  chromatic aberration: how far the colours split in the bend, as a fraction of it
//               (0 = none; 0.35 = blue bends 35% more than green and red 35% less)
//   coverZoom   how much of the cover fills the ball (higher = closer in)
//   fresnel     strength of the rim's reflection
//   highlight   strength of the glint
//   absorb      darkening toward the rim
//   light       direction to the light on screen (x right, y down), -1..1
//   amount      how much glass: 1 = the full ball (the grid), 0 = the plain cover, corners and
//               all. The player's cover grows out of the ball and flattens on the way, so in
//               between the glass itself weakens (no crossfade, so nothing doubles up).
//   corner      the glass's outline: its corner radius as a fraction of its half-width, 1 = the
//               round ball (the grid), toward 0 = a square
export const GLASS_BALL_SKSL = `
uniform shader image;
uniform float ior;
uniform float aberration;
uniform float coverZoom;
uniform float fresnel;
uniform float highlight;
uniform float absorb;
uniform float2 light;
uniform float amount;
uniform float corner;

// GLSL's refract(), written out
float3 refr(float3 I, float3 N, float eta) {
  float c = dot(N, I);
  float k = 1.0 - eta * eta * (1.0 - c * c);
  if (k < 0.0) {
    return float3(0.0);
  }
  return eta * I - (eta * c + sqrt(k)) * N;
}

// where the view ray through the surface point over p (normal N, height h above the cover)
// lands on the cover plane, for index n
float2 hitFor(float2 p, float3 N, float h, float n) {
  float3 T = refr(float3(0.0, 0.0, -1.0), N, 1.0 / n);
  return p + T.xy * (h / max(-T.z, 0.0001));
}

float3 cover(float2 hit) {
  return float3(image.eval(hit / coverZoom).rgb);
}

float3 studio(float3 d) {
  float floorLight = smoothstep(0.05, 0.6, d.y);
  float horizon = (1.0 - smoothstep(0.0, 0.22, abs(d.y))) * smoothstep(0.1, -0.4, d.z);
  float box = smoothstep(0.35, 0.85, -d.y) * smoothstep(-0.2, 0.5, d.z);
  return float3(0.12 + 0.9 * floorLight + 0.7 * horizon + 5.0 * box);
}

half4 main(float2 xy) {
  if (amount <= 0.0) {
    return half4(half3(cover(xy)), 1.0); // no glass: the cover as it is
  }
  float n = mix(1.0, ior, amount);
  float split = (n - 1.0) * aberration;
  // the outline: a square of half-width 1 with corners of radius r (the unit circle at r = 1),
  // its signed distance d (negative inside) and the outward direction from it
  float r = max(corner, 0.01);
  float2 q = abs(xy) - 1.0 + r;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  float2 outward = float2(0.0, sign(xy.y));
  if (q.x > 0.0 && q.y > 0.0) {
    outward = sign(xy) * normalize(q);
  } else if (q.x > q.y) {
    outward = float2(sign(xy.x), 0.0);
  }
  float2 p = xy - outward * max(d + 0.001 * r, 0.0); // the anti-aliased edge pixels take the rim's colour
  // how far out along the curved edge: 0 on the flat middle (the ball's centre), 1 at the rim;
  // the surface tilts that far, and its height above the cover follows the rim's curve
  float e = clamp(1.0 + d / r, 0.0, 0.999);
  float z = sqrt(1.0 - e * e);
  float3 N = float3(outward * e, z);
  float h = r * z;
  float3 col = float3(
    cover(hitFor(p, N, h, n - split)).r,
    cover(hitFor(p, N, h, n)).g,
    cover(hitFor(p, N, h, n + split)).b);
  col *= 1.0 - absorb * amount * (1.0 - z) * (1.0 - z);
  float f0 = (n - 1.0) / (n + 1.0);
  f0 *= f0;
  float F = f0 + (1.0 - f0) * pow(1.0 - z, 5.0);
  float3 R = float3(0.0, 0.0, -1.0) + 2.0 * z * N; // the view ray reflected off the surface
  col = mix(col, studio(R), F * fresnel * amount);
  float3 L = normalize(float3(light, 1.0));
  col += pow(max(dot(R, L), 0.0), 120.0) * highlight * amount;
  return half4(half3(clamp(col, 0.0, 1.0)), 1.0);
}
`

// The uniforms in declaration order, for makeShaderWithChildren, from the live TUNING.
export function glassBallUniforms(t, amount = 1, corner = 1) {
  return [t.ior, t.aberration, 1, t.fresnel, t.glint, t.depth, GLASS.light[0], GLASS.light[1], amount, corner]
}

// The same, by name, for a <Shader uniforms> (the player's cover).
export function glassBallUniformsByName(t, amount, corner) {
  'worklet'
  return {
    ior: t.ior,
    aberration: t.aberration,
    coverZoom: 1,
    fresnel: t.fresnel,
    highlight: t.glint,
    absorb: t.depth,
    light: GLASS.light,
    amount,
    corner,
  }
}
