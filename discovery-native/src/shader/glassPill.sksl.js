// SkSL for the FAB's glass: an image filter over the covers behind the pill. Plain string
// (no Skia import) so the tests can compile it with CanvasKit in Node.
//
// Like iOS glass, the pill is clear in the middle and bends the view behind it at its rounded
// rim: near the edge each point looks further in along the rim's normal, so a cover sliding
// under the pill visibly curves at its edge, with a faint colour split. The view is lightly
// frosted and dimmed so the label stays legible, and a hairline catches the light along the
// top-left (and faintly the bottom-right) of the rim.
//
//   frosted     child: the covers behind, lightly blurred
//   sharp       child: the same, unblurred (what shows where the glass has faded out)
//   rect        the pill: x, y, width, height, in points
//   bezel       how far in from the edge the rim curves, points
//   bend        how far the rim pulls the view inward at the very edge, points
//   aberration  the colour split of that bend (0 = none)
//   opacity     how much the glass fills in toward a dark grey: 0 = clear, 1 = solid (for legible
//               white text over bright covers)
//   fade        0 = no glass (the covers show through untouched) … 1 = full
//   unit        the canvas's units per point (the grid draws the glass in device pixels), so the
//               hairline stays the same width however it's drawn
export const GLASS_PILL_SKSL = `
uniform shader frosted;
uniform shader sharp;
uniform float4 rect;
uniform float bezel;
uniform float bend;
uniform float aberration;
uniform float opacity;
uniform float fade;
uniform float unit;

// distance to a pill (rounded rectangle) of half size h and corner radius r; negative inside
float sdPill(float2 p, float2 h, float r) {
  float2 q = abs(p) - h + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

half4 main(float2 xy) {
  float2 h = rect.zw * 0.5;
  float2 p = xy - (rect.xy + h);
  float r = h.y;
  float d = sdPill(p, h, r);
  // the rim's outward normal, from the distance field's slope
  float2 g = float2(
    sdPill(p + float2(0.5, 0.0), h, r) - sdPill(p - float2(0.5, 0.0), h, r),
    sdPill(p + float2(0.0, 0.5), h, r) - sdPill(p - float2(0.0, 0.5), h, r));
  float2 n = g / max(length(g), 0.0001);
  // a rounded glass edge: 1 at the rim, easing to 0 one bezel in
  float k = 1.0 - clamp(-d / bezel, 0.0, 1.0);
  float lens = k * k;
  float2 off = -n * (bend * lens);
  float3 col = float3(
    frosted.eval(xy + off * (1.0 + aberration)).r,
    frosted.eval(xy + off).g,
    frosted.eval(xy + off * (1.0 - aberration)).b);
  col = mix(col, float3(0.11, 0.11, 0.12), opacity);
  float lit = max(dot(n, float2(-0.6, -0.8)), 0.0) + 0.45 * max(dot(n, float2(0.6, 0.8)), 0.0);
  float hair = 1.0 - smoothstep(0.0, 1.5 * unit, -d);
  col += hair * (0.1 + 0.55 * lit) + 0.07 * lens * lit;
  float3 back = float3(sharp.eval(xy).rgb);
  return half4(half3(mix(back, clamp(col, 0.0, 1.0), fade)), 1.0);
}
`
