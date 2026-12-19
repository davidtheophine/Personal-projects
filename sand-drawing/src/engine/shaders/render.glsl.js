// The frame: sand (grain by grain), wetness, the drawing's clumps and streaks, then the water,
// its foam and glitter and what it leaves behind, then the driftwood stick on top. Cloud shadows
// drift over all of it. Renders into an offscreen target where row 0 is the top of the beach;
// PRESENT_FS flips it onto the screen.

import { COMMON, FS_HEADER } from './common.glsl.js'
import { SWASH } from './swash.glsl.js'

export const RENDER_FS = `${FS_HEADER}
${COMMON}
uniform sampler2D u_state;
uniform sampler2D u_d1;       // slope.xy, height, cavity AO
uniform sampler2D u_d2;       // sun shadow, across-groove dir.xy, groove floor
uniform vec2 u_world;
uniform float u_pxPt;         // pt per render pixel
uniform vec3 u_sunDir;
uniform vec3 u_sunCol;
uniform vec3 u_skyZen;
uniform vec3 u_skyHor;
uniform float u_skyAmt;
uniform vec3 u_sandCol;       // linear albedo
uniform vec4 u_grain;         // size (pt), speckle, sparkle, clumps
uniform vec4 u_wet;           // wetness, toward-sea, sheen, puddles
uniform vec3 u_draw;          // depth (pt), berm height (pt), crumbs
uniform vec4 u_water;         // clarity, turbidity, refraction, caustics
uniform vec3 u_waterTint;     // linear
uniform float u_glitter;
uniform vec3 u_cam;           // virtual camera (pt)
uniform float u_exposure;
uniform float u_dryTime;
uniform float u_shadowSoft;
uniform vec4 u_cloud;         // cover 0..1, size (pt), drift offset xy (pt)
uniform vec4 u_stickA;        // the stick seen from above: tip xy, butt xy (pt)
uniform vec4 u_stickB;        // tip height, butt height (pt above the sand), tip radius, butt radius
uniform vec4 u_stickC;        // shown 0..1, wetness, seed, length (pt)
uniform vec4 u_learn;         // grain layers on/off: cracks, domes, colours, glints (all 1 in the app)
${SWASH}
out vec4 o;

vec3 skyColor(vec3 d, float sunVis) {
  float up = clamp(d.z, 0.0, 1.0);
  vec3 c = mix(u_skyHor, u_skyZen, pow(up, 0.55));
  // soft clouds, so rippled water has something to shimmer with
  vec2 cq = d.xy / max(d.z, 0.15) * 2.2 + vec2(u_clock * 0.004, 0.0);
  float cl = smoothstep(-0.15, 0.6, noise(cq, 111u) * 0.7 + noise(cq * 2.7, 112u) * 0.35);
  c = mix(c, mix(u_skyHor, vec3(dot(u_skyHor, vec3(0.33))), 0.4) * 1.25, cl * 0.55);
  float sd = max(dot(d, u_sunDir), 0.0);
  c += u_sunCol * (pow(sd, 900.0) * 30.0 * sunVis + pow(sd, 16.0) * 0.16 * (0.3 + 0.7 * sunVis));
  return c * (0.25 + 0.75 * u_skyAmt);
}

// ---- cloud shadows -----------------------------------------------------------------------------
// Clouds drifting between the sun and the beach: a few octaves of noise, thresholded by the
// cover, with edges as soft as a cloud's penumbra (hundreds of pt). Returns the share of direct
// sun that gets through (a thin cloud still lets some by).
float cloudSun(vec2 p) {
  if (u_cloud.x <= 0.001) return 1.0;
  vec2 q = (p + u_cloud.zw) / u_cloud.y;
  float n = noise(q, 121u) * 0.62 + noise(q * 2.03 + vec2(5.2, 1.3), 122u) * 0.27
          + noise(q * 4.1 + vec2(1.7, 9.2), 123u) * 0.11;
  float thr = mix(0.42, -0.42, u_cloud.x);
  return 1.0 - 0.72 * smoothstep(thr - 0.16, thr + 0.16, n);
}

// ---- the driftwood stick -----------------------------------------------------------------------
// radius along the axis (t = 0 at the tip): a blunt broken tip thickening to the butt, uneven,
// with a couple of knots
float stickR(float t) {
  float r = mix(u_stickB.z, u_stickB.w, pow(t, 0.8));
  r *= 0.52 + 0.48 * smoothstep(0.0, 0.06, t);
  float s = u_stickC.z;
  float a1 = (t - (0.3 + 0.4 * fract(s * 0.618))) / 0.022;
  float a2 = (t - (0.55 + 0.3 * fract(s * 0.382 + 0.5))) / 0.03;
  float uneven = noise(vec2(t * 9.0 + s, s * 0.37), 146u) * 0.16 + noise(vec2(t * 31.0 + s * 2.0, 1.7), 147u) * 0.06;
  return r * (1.0 + 0.16 * exp(-a1 * a1) + 0.1 * exp(-a2 * a2) + uneven);
}
// stickR never exceeds this (knots and unevenness on top of the butt radius): lets the stick's
// functions skip the noise for the many pixels nowhere near it
float stickRmax() { return 1.45 * u_stickB.w; }
// the axis bows sideways a few pt and kinks where an old branch was: driftwood is never straight
float stickBow(float t) {
  float s = u_stickC.z;
  float kt = 0.35 + 0.3 * fract(s * 0.29);
  return (fract(s * 0.173) - 0.5) * 10.0 * 4.0 * t * (1.0 - t)
       + (fract(s * 0.71) - 0.5) * 5.0 * smoothstep(kt - 0.08, kt + 0.08, t);
}

struct StickAx { float dist; float t; vec2 d; vec2 n; };
// seen from above: the nearest point of the (bowed) axis to q
StickAx stickAxis2D(vec2 q) {
  vec2 a = u_stickA.xy;
  vec2 ab = u_stickA.zw - a;
  float L2 = max(dot(ab, ab), 1e-4);
  StickAx s;
  s.t = clamp(dot(q - a, ab) / L2, 0.0, 1.0);
  s.n = vec2(-ab.y, ab.x) * inversesqrt(L2);
  s.d = q - (a + ab * s.t + s.n * stickBow(s.t));
  s.dist = length(s.d);
  return s;
}

// how much sun the stick leaves at ground point p (1 = all of it): the ray from p toward the sun
// is blocked where it passes within the stick's radius of its axis (closest approach of the ray
// and the axis, in 3D). The penumbra widens with the height the ray passes the stick at, so a
// held stick's long shadow is crisp at the tip and soft toward the hand.
float stickShadow(vec2 p) {
  if (u_stickC.x <= 0.0) return 1.0;
  vec3 P1 = vec3(p, 0.0);
  vec3 u = vec3(u_sunDir.xy / max(u_sunDir.z, 0.08), 1.0);
  vec3 P2 = vec3(u_stickA.xy, u_stickB.x);
  vec3 v = vec3(u_stickA.zw - u_stickA.xy, u_stickB.y - u_stickB.x);
  vec3 w0 = P1 - P2;
  float a = dot(u, u);
  float b = dot(u, v);
  float c = max(dot(v, v), 1e-4);
  float d = dot(u, w0);
  float e = dot(v, w0);
  float t = clamp((a * e - b * d) / max(a * c - b * b, 1e-4), 0.0, 1.0);
  float s = max((b * t - d) / a, 0.0);
  t = clamp((e + b * s) / c, 0.0, 1.0);
  vec2 n = vec2(-v.y, v.x) * inversesqrt(max(dot(v.xy, v.xy), 1e-4));
  vec3 A = P2 + v * t + vec3(n * stickBow(t), 0.0);
  s = max(dot(A - P1, u) / a, 0.0);
  float dist = length(P1 + u * s - A);
  float soft = 0.5 + s * (0.012 + 0.035 * u_shadowSoft);
  if (dist > stickRmax() + soft) return 1.0;
  float r = stickR(t);
  return 1.0 - smoothfall(r - soft, r + soft, dist) * 0.9 * u_stickC.x;
}

// the skylight a stick lying on the sand (or the tip, where it touches) hides from the sand
// right beside it
float stickAO(vec2 p) {
  if (u_stickC.x <= 0.0) return 1.0;
  StickAx ax = stickAxis2D(p);
  if (ax.dist > 2.4 * stickRmax() + 3.0) return 1.0;
  float r = stickR(ax.t);
  float gap = mix(u_stickB.x, u_stickB.y, ax.t) - r;
  float near = smoothfall(0.0, r * 1.4 + 3.0, ax.dist - r);
  return 1.0 - 0.45 * near * exp(-max(gap, 0.0) / 6.0) * u_stickC.x;
}

// the stick itself: bleached driftwood with grain, cracks and the odd scrap of bark, a paler
// broken tip, darker and glossy when wet. Drawn over everything (it floats). rgb + coverage.
vec4 shadeStick(vec2 p, vec3 V, float sunVis, out float edge) {
  edge = 1e4;
  if (u_stickC.x <= 0.0) return vec4(0.0);
  StickAx ax = stickAxis2D(p);
  float aa = 0.7 * u_pxPt;
  // far from it: no stick here, and too far for the meniscus to matter
  if (ax.dist > stickRmax() + 12.0) return vec4(0.0);
  float t = ax.t;
  float r = stickR(t);
  edge = ax.dist - r;
  float cover = smoothfall(r - aa, r + aa, ax.dist) * u_stickC.x;
  if (cover <= 0.0) return vec4(0.0);
  // a capsule's normal from above, tipped to lie across the axis where the stick is held up
  vec2 dd = ax.d / max(r, 1e-3);
  float dd2 = min(dot(dd, dd), 1.0);
  vec3 N = vec3(dd, sqrt(1.0 - dd2));
  vec2 ab = u_stickA.zw - u_stickA.xy;
  vec3 D = normalize(vec3(ab, u_stickB.y - u_stickB.x) + vec3(0.0, 0.0, 1e-5));
  N = normalize(N - D * dot(N, D) * smoothstep(0.05, 0.3, D.z) + vec3(0.0, 0.0, 1e-4));

  float s = t * u_stickC.w;                                       // pt along the stick
  float around = asin(clamp(dot(ax.d, ax.n) / max(r, 1e-3), -1.0, 1.0)) * r;   // pt around it
  float seed = u_stickC.z;
  // fibres running along the stick, raised a hair: the low sun picks them out
  vec3 fib = noised(vec2(s / 6.0, around / 0.3 + seed), 142u);
  vec3 Ta = normalize(cross(D, N) + vec3(1e-5));
  N = normalize(N - Ta * (fib.z / 0.3) * 0.06 - D * (fib.y / 6.0) * 0.06);
  // bleached driftwood: silver-beige, weathered in patches, the odd scrap of bark, a paler broken tip
  float weather = clamp(noise(vec2(s / 30.0 + seed, around / 5.0), 144u) * 0.5 + 0.5, 0.0, 1.0);
  vec3 alb = mix(vec3(0.34, 0.31, 0.27), vec3(0.56, 0.52, 0.46), weather);
  float grain = noise(vec2(s / 55.0 + seed * 1.7, around / 0.75), 141u);
  alb *= 0.93 + 0.12 * grain + 0.05 * fib.x;
  float crack = smoothfall(0.0, 0.05, abs(noise(vec2(s / 80.0 + seed * 3.1, around / 2.2), 143u))) * smoothstep(0.1, 0.25, t);
  float bark = smoothstep(0.4, 0.52, noise(vec2(s / 18.0 + 4.0 + seed, around / 3.0), 145u));
  alb = mix(alb, vec3(0.16, 0.11, 0.07), bark * 0.7);
  alb = mix(alb, vec3(0.6, 0.5, 0.36), smoothfall(0.02, 0.07, t) * 0.75);
  alb *= 1.0 - 0.5 * crack;
  float wet = u_stickC.y;
  alb *= mix(1.0, 0.52, wet);

  vec3 L = u_sunDir;
  float NdL = max(dot(N, L), 0.0);
  float lying = 1.0 - smoothstep(3.0, 30.0, mix(u_stickB.x, u_stickB.y, t) - r);
  float ao = mix(1.0, 0.6 + 0.4 * N.z, lying) * (1.0 - 0.4 * crack);
  // a side-facing surface sees half sky, half sunlit sand: the sand bounces warm light up into
  // the shaded underside (so it isn't the sky's blue)
  float side = clamp(1.0 - N.z, 0.0, 1.0);
  vec3 sky = mix(u_skyHor, u_skyZen, N.z * 0.5 + 0.5) * u_skyAmt * (1.0 - 0.5 * side);
  vec3 bounce = u_sandCol * (u_sunCol * max(L.z, 0.2) * sunVis + sky) * 0.55 * side;
  vec3 col = alb * (u_sunCol * NdL * sunVis + (sky + bounce) * ao);
  vec3 H = normalize(L + V);
  float rough = mix(0.7, 0.2, wet);
  float a2 = rough * rough * rough * rough;
  float NdH = max(dot(N, H), 0.0);
  float dn = NdH * NdH * (a2 - 1.0) + 1.0;
  float F = fresnel(max(dot(H, V), 0.0), 0.03);
  col += u_sunCol * (a2 / (3.14159 * dn * dn)) * F * NdL * sunVis * mix(0.12, 1.0, wet) * 0.3;
  col += skyColor(reflect(-V, N), sunVis) * fresnel(max(dot(N, V), 0.0), 0.03) * wet * 0.5;
  return vec4(col, cover);
}

// ---- sun glitter ---------------------------------------------------------------------------------
// Wavelets too small to see are tiny tilted mirrors: each flashes the sun at you for a blink when
// its tilt lines the sun up with your eye. One candidate facet per 1.9 pt cell (the nearest four
// cells are checked), carried with the water and re-tilting every 0.1-0.3 s. Choppier water tilts
// them further, so the churned-up edge glitters most; tilting the phone moves the sparkles.
float sparkle(vec2 q, vec3 nW, vec3 H, float rough) {
  const float CS = 1.9;
  vec2 g = q / CS;
  vec2 fl = floor(g);
  ivec2 base = ivec2(fl) - ivec2(1) + ivec2(step(vec2(0.5), g - fl));
  vec2 macro = -nW.xy / max(nW.z, 0.2);
  float rad = max(0.42, 0.9 * u_pxPt);
  float acc = 0.0;
  for (int j = 0; j < 2; j++) {
    for (int i = 0; i < 2; i++) {
      ivec2 c = base + ivec2(i, j);
      vec3 h0 = hash3(c, 131u);
      float ph = u_clock / (0.1 + 0.2 * h0.z) + h0.x * 17.0;
      float ep = floor(ph);
      uint salt = uint(ep) * 2654435761u;
      vec3 h1 = hash3(c, salt + 132u);
      vec3 h2 = hash3(c, salt + 133u);
      vec2 at = (vec2(c) + 0.5 + (h1.xy - 0.5) * 0.7) * CS;
      float d = length(q - at);
      // a gaussian tilt (Box-Muller)
      vec2 tilt = sqrt(-2.0 * log(max(h2.x, 1e-6))) * vec2(cos(6.2831853 * h2.y), sin(6.2831853 * h2.y)) * rough;
      vec3 nf = normalize(vec3(-(macro + tilt), 1.0));
      float hit = pow(max(dot(nf, H), 0.0), 500.0);
      float env = sin(3.14159265 * (ph - ep));
      float core = smoothfall(0.0, rad, d);
      float halo = smoothfall(0.0, 2.2, d);
      acc += hit * env * env * (0.4 + 1.2 * h1.z * h1.z) * (core * core + 0.035 * halo * halo);
    }
  }
  return min(acc, 3.0);
}

vec3 pbrNeutral(vec3 color) {
  const float startCompression = 0.76;
  const float desaturation = 0.15;
  float x = min(color.r, min(color.g, color.b));
  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  color -= offset;
  float peak = max(color.r, max(color.g, color.b));
  if (peak < startCompression) return color;
  const float d = 1.0 - startCompression;
  float newPeak = 1.0 - d * d / (peak + d - startCompression);
  color *= newPeak / peak;
  float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
  return mix(color, vec3(newPeak), g);
}

// caustics: the ripples focus sunlight into wobbling bright threads on the sand (ridged, warped
// noise; a Voronoi web here reads as cracked mud)
float caustics(vec2 p) {
  vec2 q = p / 24.0;
  vec2 warp = vec2(noise(q * 0.55 + vec2(u_clock * 0.07, 0.0), 101u), noise(q * 0.55 + vec2(0.0, -u_clock * 0.06), 103u)) * 1.3;
  float a = 1.0 - abs(noise(q + warp + vec2(u_clock * 0.13, u_clock * 0.04), 102u) * 2.2);
  float b = 1.0 - abs(noise(q * 1.8 - warp * 0.7 + vec2(-u_clock * 0.09, u_clock * 0.11), 104u) * 2.2);
  return pow(clamp(a, 0.0, 1.0), 9.0) * 0.6 + pow(clamp(b, 0.0, 1.0), 12.0) * 0.4;
}

// sunVis: how much direct sun gets here (cloud and stick shadows); skyVis: skylight (the stick's AO)
vec3 shadeSand(vec2 p, vec3 V, float underwater, float wetLine, float pxPt, float sunVis, float skyVis) {
  vec2 uv = p / u_world;
  vec4 st = texture(u_state, uv);
  vec4 d1 = texture(u_d1, uv);
  vec4 d2 = texture(u_d2, uv);
  float carved = step(st.r, st.a - 0.01);
  float berm = (1.0 - carved) * clamp(st.a / max(u_draw.y, 0.6), 0.0, 1.6);
  float floorM = d2.w;

  // ---- wetness -------------------------------------------------------------------------------
  float seaT = clamp(1.0 - (p.y - u_seaY) / (u_world.y * 0.85), 0.0, 1.0);
  float wBase = clamp(u_wet.x + u_wet.y * seaT * seaT, 0.0, 1.0);
  // sand the wave left behind: a glossy film for a moment, then a richer, slightly darker sand
  // that fades back to the base look over the dry time. Never as dark as a shadow.
  float age = st.g;
  float wWave = (1.0 - smoothstep(0.0, 1.0, age)) * 0.62;
  float wet = max(max(wBase, wWave), max(wetLine * 0.3, underwater));
  float freshSpan = clamp(1.6 / max(u_dryTime, 0.5), 0.02, 1.0);
  float fresh = (1.0 - smoothstep(0.0, freshSpan, age)) * (1.0 - underwater);
  float film = clamp(max(smoothstep(0.72, 1.0, wet), max(fresh, wetLine * (1.0 - underwater))) * max(u_wet.z, 0.3), 0.0, 1.0);
  float puddle = smoothstep(0.3, 0.75, floorM) * smoothstep(0.5, 0.92, wet) * u_wet.w;
  puddle = max(puddle, smoothstep(0.5, 0.9, 1.0 - d1.w) * smoothstep(0.78, 1.0, wet) * u_wet.w * 0.6);
  puddle *= 1.0 - underwater;

  // ---- grains: each one a little lit dome ----------------------------------------------------
  float gs = u_grain.x;
  float detail = smoothstep(0.7, 2.0, gs / pxPt);
  Cell c = voronoi(p / gs, 51u, 0.92);
  vec3 gr = c.rnd;
  vec2 grainSlope = (c.to * (0.75 + 0.5 * gr.z) + (gr.xy - 0.5) * 0.4) * detail * u_learn.y;
  float crevice = mix(1.0, 0.7 + 0.3 * smoothstep(0.0, 0.22, c.f2 - c.f1), detail * u_learn.x);

  // mid-scale relief: tiny lumps and pits the low sun picks out (the 'Clumps' slider)
  vec3 m1 = noised(p / 7.0, 54u);
  vec3 m2 = noised(p / 19.0 + 3.7, 55u);
  vec2 lumpSlope = (m1.yz * (0.55 / 7.0) * 2.2 + m2.yz * (1.1 / 19.0) * 2.0) * u_grain.w;

  vec3 base = u_sandCol;
  vec3 col = base * (0.9 + 0.2 * (gr.x - 0.5));
  col *= mix(vec3(1.0), vec3(1.05, 0.97, 0.91), step(0.74, gr.y));      // feldspar, a touch pinker
  col *= mix(vec3(1.0), vec3(0.95, 0.97, 1.02), step(gr.y, 0.1));       // greyer quartz
  float darkG = step(1.0 - 0.1 * u_grain.y, gr.z);
  col = mix(col, base * vec3(0.3, 0.27, 0.25), darkG * min(1.0, u_grain.y * 1.6));   // dark minerals
  float shell = step(0.9975 - 0.004 * u_grain.y, fract(gr.x * 7.13 + gr.y * 3.71));
  col = mix(col, min(base * 1.6, vec3(0.8)), shell * 0.6);                           // shell bits
  col = mix(base, col, mix(0.35, 1.0, detail) * u_learn.z);
  col *= 1.0 + fbm3(p / 140.0, 52u) * 0.16 + m2.x * 0.05;

  // ---- wet clumps on the berms, crumbs tumbling in at the walls ------------------------------
  vec2 clumpSlope = vec2(0.0);
  float clumpShade = 1.0;
  float wallM = clamp(length(d1.xy) * 1.2, 0.0, 1.0) * (1.0 - floorM * 0.6);
  float crumbZone = clamp(berm * 1.3 + wallM * 0.35 * step(0.05, floorM + berm), 0.0, 1.0) * u_draw.z;
  if (crumbZone > 0.02) {
    float cs = 5.2;
    Cell k = voronoi(p / cs, 61u, 0.9);
    float present = step(1.0 - crumbZone * 0.85, k.rnd.z);
    float R = 0.32 + 0.22 * k.rnd.x;
    float x = clamp(k.f1 / R, 0.0, 1.0);
    float hgt = present * (0.5 + 0.7 * k.rnd.y) * cs * 0.55;
    clumpSlope = (k.to / max(k.f1, 1e-3)) * (2.0 * x / R) * (hgt / cs) * step(x, 0.999);
    // each clump throws a short hard shadow away from the sun
    vec2 sd = normalize(u_sunDir.xy + vec2(1e-5));
    float tanE = u_sunDir.z / max(length(u_sunDir.xy), 1e-3);
    float reach = min(hgt / max(tanE, 0.15), cs * 0.9) * 0.6;
    Cell k2 = voronoi((p + sd * reach) / cs, 61u, 0.9);
    float present2 = step(1.0 - crumbZone * 0.85, k2.rnd.z);
    float x2 = clamp(k2.f1 / (0.32 + 0.22 * k2.rnd.x), 0.0, 1.0);
    float occl = present2 * step(x2, 0.9) * (1.0 - present * step(x, 0.95));
    clumpShade = 1.0 - occl * 0.55;
    col *= mix(1.0, 0.92 + 0.16 * k.rnd.y, present);
  }

  // ---- drag marks along the groove floor ------------------------------------------------------
  vec2 streakSlope = vec2(0.0);
  // the groove direction is only trustworthy where neighbouring texels agree (bilinear
  // blending of opposite directions shortens the vector), so streaks fade where grooves crowd
  float dirConf = smoothstep(0.6, 0.95, length(d2.yz));
  if (floorM > 0.04 && dirConf > 0.0) {
    vec2 cd = normalize(d2.yz);
    vec2 al = vec2(-cd.y, cd.x);
    vec2 q = vec2(dot(p, al) / 26.0, dot(p, cd) / 1.7);
    vec3 sn = noised(q, 71u);
    streakSlope = (sn.y / 26.0 * al + sn.z / 1.7 * cd) * floorM * 0.28 * dirConf;
  }

  // ---- normal ---------------------------------------------------------------------------------
  float flatten = clamp(film * 0.8 + puddle, 0.0, 1.0);
  vec2 micro = (grainSlope * 0.55 + lumpSlope) * (1.0 - flatten) + clumpSlope + streakSlope * (1.0 - puddle);
  vec2 slope = d1.xy * (1.0 - puddle * 0.9) + micro;
  vec3 N = normalize(vec3(-slope, 1.0));

  // wet sand is darker and a little richer: water fills the gaps between grains, so less light
  // scatters back out
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  vec3 alb = mix(vec3(lum), col, 1.0 + 0.3 * wet) * mix(1.0, 0.52, wet);
  alb = max(alb, vec3(0.0)) * (1.0 - puddle * 0.1);

  // ---- light ----------------------------------------------------------------------------------
  vec3 L = u_sunDir;
  // under water, light scattered in the water softens the shadows
  float shadow = mix(d2.x * clumpShade, 1.0, underwater * 0.45) * sunVis;
  float NdL = max(dot(N, L), 0.0);
  float NdV = max(dot(N, V), 0.02);
  // rough-surface diffuse (Oren-Nayar, sigma ~ 0.6): sand's flat, chalky falloff
  float s = dot(L, V) - NdL * NdV;
  float tt = s > 0.0 ? max(NdL, NdV) : 1.0;
  float on = NdL * (0.74 + 0.36 * s / tt);
  float ao = mix(1.0, d1.w, 0.75 - 0.35 * underwater) * crevice * skyVis;
  vec3 skyAmb = mix(u_skyHor, u_skyZen, N.z * 0.5 + 0.5) * u_skyAmt * ao;
  vec3 multi = mix(alb, alb * alb * 1.7, 0.3);   // light bounced among grains: richer shadows
  vec3 diffuse = alb * u_sunCol * on * shadow + multi * skyAmb + multi * u_sunCol * 0.1 * ao * mix(0.2, 1.0, sunVis);

  // a film on sand is never a perfect mirror; standing water in a puddle nearly is
  float rough = mix(mix(0.9, 0.4, wet), 0.2, film);
  rough = mix(rough, 0.09, puddle);
  vec3 H = normalize(L + V);
  float NdH = max(dot(N, H), 0.0);
  float a2 = rough * rough * rough * rough;
  float dn = NdH * NdH * (a2 - 1.0) + 1.0;
  float D = a2 / (3.14159 * dn * dn);
  float F = fresnel(max(dot(H, V), 0.0), 0.02);
  vec3 spec = u_sunCol * D * F * NdL * shadow * (0.08 + 0.92 * wet) * (0.3 + u_wet.z) * 0.25;
  vec3 Rv = reflect(-V, N);
  vec3 refl = skyColor(Rv, sunVis) * fresnel(NdV, 0.02) * (film * 0.6 + puddle) * 1.2;
  // a water film over rounded grains: each grain top is a tiny curved mirror, so wet sand glistens
  vec3 Nf = normalize(vec3(-(d1.xy + grainSlope * 0.9), 1.0));
  float nhf = max(dot(Nf, H), 0.0);
  float wetGlint = pow(nhf, 1800.0) * 9.0 * step(0.55, gr.z) * film * (1.0 - puddle) * shadow * detail * u_wet.z * u_learn.w;

  // glints: the odd quartz facet that lines up between the sun and your eye
  vec3 fh = hash3(ivec2(gr.xy * 65535.0), 57u);
  vec3 fn = normalize(vec3((fh.xy - 0.5) * 1.7, 1.0));
  float chance = step(1.0 - 0.03 * min(u_grain.z, 1.5), fh.z);
  float glint = pow(max(dot(fn, H), 0.0), 1100.0) * chance * u_grain.z * shadow * 70.0 * detail * (1.0 - flatten * 0.6) * u_learn.w;

  return diffuse + spec + refl + u_sunCol * (glint + wetGlint);
}

void main() {
  vec2 p = gl_FragCoord.xy * u_pxPt;
  vec2 uv = p / u_world;
  vec4 d1 = texture(u_d1, uv);
  vec4 st0 = texture(u_state, uv);
  Swash w = swash(p, d1.z, max(0.0, -min(st0.r, st0.a)));
  float fd = foamDensity(p, w);
  vec3 V = normalize(u_cam - vec3(p, 0.0));
  vec3 L = u_sunDir;
  float under = w.depth > 0.0 ? 1.0 : 0.0;
  // direct sun: through the drifting clouds, minus the stick's shadow; skylight: minus its AO
  float cloudVis = cloudSun(p);
  float sunVis = cloudVis * stickShadow(p);
  float skyVis = stickAO(p);

  // ---- the water's surface: flowing ripples, and the bead along the edge -----------------------
  vec3 nW = vec3(0.0, 0.0, 1.0);
  vec2 ps = p;
  if (under > 0.0) {
    // draining water is combed into flow lines running down the beach
    vec2 q = vec2(p.x, (p.y - w.shift * 0.85) / (1.0 + 1.6 * w.ebb));
    vec3 n1 = noised(q / 42.0 + vec2(0.0, u_clock * 0.12), 41u);
    vec3 n2 = noised(q / 14.0 + vec2(u_clock * 0.23, -u_clock * 0.1), 42u);
    vec3 n3 = noised(q / 5.5 + vec2(-u_clock * 0.4, u_clock * 0.3), 43u);
    vec2 slope = n1.yz * (5.0 / 42.0) + n2.yz * (1.6 / 14.0) + n3.yz * (0.35 / 5.5);
    float energy = 0.35 + 0.65 * clamp(abs(w.flow) / 320.0, 0.0, 1.0);
    slope *= clamp(w.depth / 14.0, 0.0, 1.0) * energy;
    slope += w.beadSlope;
    nW = normalize(vec3(-slope, 1.0));
    ps = p + nW.xy * min(w.depth, 40.0) * u_water.z * 0.9;
  }

  vec3 col = shadeSand(ps, V, under, w.wetLine, u_pxPt, sunVis, skyVis);

  if (under > 0.0) {
    float depth = w.depth;
    float energy = w.energy;
    // a few mm of sea water is nearly clear: its colour comes from what's churned up in it
    vec3 sigma = (vec3(1.0) - u_waterTint) * mix(0.014, 0.0025, u_water.x);
    vec3 T = exp(-sigma * depth);
    float ca = caustics(ps) * u_water.w * smoothstep(1.0, 10.0, depth) * exp(-depth / 120.0);
    col *= 1.0 + ca * 1.6 * max(L.z, 0.25) * sunVis;
    // churned-up sand and bubbles: patchy, carried with the flow, thickest right behind the edge
    float murkN = noise(vec2(p.x, p.y - w.shift * 0.9) / vec2(70.0, 45.0), 113u) * 0.5 + 0.5;
    float turb = (1.0 - exp(-depth * 0.02)) * u_water.y * (0.3 + 0.55 * energy * murkN + 0.5 * w.rim);
    vec3 skyFill = mix(u_skyHor, u_skyZen, 0.6) * (0.35 + 0.65 * u_skyAmt);
    vec3 milk = vec3(0.78, 0.8, 0.8) * (u_sunCol * 0.3 * max(L.z, 0.2) * mix(0.3, 1.0, sunVis) + skyFill * 0.8);
    vec3 seen = mix(col * T, milk, turb);
    // the surface: a rippled sky reflection that shimmers, and sun glitter
    float Fw = fresnel(max(dot(nW, V), 0.0), 0.02);
    vec3 refl = skyColor(reflect(-V, nW), sunVis);
    float sheen = clamp(Fw * 2.4 + 0.035, 0.0, 1.0);
    vec3 Hw = normalize(L + V);
    float nh = max(dot(nW, Hw), 0.0);
    float glit = pow(nh, 900.0) * 40.0 + pow(nh, 120.0) * 0.6;
    col = mix(seen, refl, sheen) + u_sunCol * glit * u_glitter * smoothstep(0.5, 4.0, depth) * sunVis;
    // glitter: sparkles riding the water, thickest in the churned-up water behind the edge
    float rough = 0.32 + 0.2 * energy + 0.25 * w.rim;
    float glitAmt = smoothstep(0.3, 3.0, depth) * (0.45 + 0.55 * clamp(energy + w.rim, 0.0, 1.0));
    if (glitAmt * sunVis * u_glitter > 0.001) {
      float sp = sparkle(vec2(p.x, p.y - w.shift * 0.9), nW, Hw, rough);
      col += u_sunCol * sp * 8.0 * u_glitter * sunVis * glitAmt;
    }

    // bubbles riding in the water near the edge
    if (u_foamP.z > 0.0) {
      Cell bb = voronoi(vec2(p.x, p.y - w.shift * 0.9) / 4.5, 91u, 0.85);
      float near = clamp(w.rim * 1.4 + fd * 0.35, 0.0, 1.0);
      float present = step(1.0 - 0.3 * u_foamP.z * near, bb.rnd.z);
      float br = 0.18 + 0.22 * bb.rnd.x;
      float ring = smoothfall(br - 0.05, br, bb.f1) * smoothstep(br - 0.16, br - 0.08, bb.f1);
      float core = smoothfall(0.0, br * 0.45, length(bb.to + vec2(0.06, 0.06)));
      col = mix(col, vec3(0.92), ring * present * 0.55) + core * present * 0.3 * u_sunCol * sunVis;
    }
  }

  // ---- foam: a sheet full of bubble holes; dense at the edge, lacy and streaky behind it --------
  if (fd > 0.01) {
    float sc = u_foamP.y;
    // foam lies in bands parallel to the water's edge, so stretch it along x, not down the flow
    // in the backwash the foam is dragged out into long streaks pointing back to the sea
    vec2 q = vec2(p.x * (0.72 + 0.5 * w.ebb), (p.y - w.shift) / (1.0 + 1.4 * w.ebb));
    vec2 wp = vec2(noise(q / 46.0, 81u), noise(q / 46.0 + 7.3, 82u)) * 18.0
            + vec2(noise(q / 12.0, 85u), noise(q / 12.0 + 3.1, 86u)) * 3.5;
    vec2 fq = q + wp;
    float k = fd;
    float patchN = noise(fq / 26.0, 88u) * 0.6 + noise(fq / 8.0, 89u) * 0.3;
    float sheet = smoothstep(0.22, 0.5, k + patchN * (1.0 - k));
    Cell a = voronoi(fq / sc, 83u, 1.0);
    float rA = mix(0.7, 0.2, k) * (0.55 + 0.6 * a.rnd.x);
    float holeA = smoothstep(rA - 0.12, rA + 0.06, a.f1);
    Cell b = voronoi(fq / (sc * 0.38), 84u, 1.0);
    float rB = mix(0.6, 0.16, k) * (0.5 + 0.7 * b.rnd.y);
    float holeB = smoothstep(rB - 0.1, rB + 0.05, b.f1);
    float lace = sheet * holeA * mix(1.0, holeB, 0.9);
    float strands = (1.0 - smoothstep(0.0, 0.06 + 0.06 * k, a.f2 - a.f1)) * smoothstep(0.1, 0.45, k);
    lace = max(lace, strands * 0.7 * sheet * k);
    // relief: puffy lumps, and each hole's rim curving down into it
    vec3 puff = noised(fq / 21.0, 87u);
    float edgeA = holeA * (1.0 - holeA) * 4.0;
    vec2 fslope = puff.yz * 1.1 * k - (a.to / max(a.f1, 1e-3)) * edgeA * 0.8;
    vec3 fN = normalize(vec3(-fslope, 1.0));
    float fl = max(dot(fN, L), 0.0);
    vec3 foamCol = vec3(0.9, 0.92, 0.94)
                 * (u_sunCol * (0.22 + 0.78 * fl) * 0.8 * mix(0.25, 1.0, sunVis) + mix(u_skyHor, u_skyZen, 0.6) * (0.4 + 0.7 * u_skyAmt));
    // foam is translucent: it scatters a little light away from what's under it, no hard shadow
    col *= 1.0 - 0.1 * k * (1.0 - lace);
    // the very edge: a thin bright lip where the water's rounded front catches the light
    float lipW = 1.6 + 1.6 * (0.5 + 0.5 * noise(vec2(p.x / 19.0, u_clock * 0.4), 35u));
    // (a draining film has no rolled lip: it just thins away)
    // a fast edge is a blur of its own motion, not a crisp line
    lipW += min(w.speed * 0.004, 6.0);
    float lip = smoothstep(0.0, 0.8, w.behind) * (1.0 - smoothstep(0.8, 0.8 + lipW, w.behind)) * (1.0 - smoothstep(0.0, 0.6, w.drain));
    // foam is a froth of bubbles, not paint: even thick foam lets a little through, unevenly
    float froth = lace * smoothstep(0.05, 0.75, k) * (0.5 + 0.38 * k) * (0.78 + 0.22 * smoothstep(-0.3, 0.3, puff.x));
    float thick = clamp(max(froth, lip * 0.92), 0.0, 1.0);
    col = mix(col, foamCol, thick);
    // a glossy highlight along the crest of the rim
    float crest = smoothstep(0.55, 0.95, w.rim) * smoothstep(0.0, 0.25, w.behind);
    col += u_sunCol * crest * 0.15 * u_glitter * sunVis;
  }

  // ---- foam left on the sand after the backwash: clusters of bubbles that pop one by one -----
  float resid = texture(u_state, uv).b;
  if (resid > 0.01 && under == 0.0) {
    float clusterN = noise(p / 22.0, 96u) * 0.7 + noise(p / 7.0, 97u) * 0.35;
    float cl = smoothstep(0.5, 0.72, clusterN + 0.2 + resid * 0.45);
    if (cl > 0.01) {
      Cell rb = voronoi(p / 3.4, 95u, 0.85);
      float alive = step(rb.rnd.z, resid * 1.15) * cl;
      float br = 0.22 + 0.3 * rb.rnd.x;
      float bubble = smoothfall(br - 0.12, br, rb.f1) * alive;
      float ring = bubble * smoothstep(br * 0.35, br * 0.9, rb.f1);
      vec2 sdir = normalize(u_sunDir.xy + vec2(1e-5));
      float hl = smoothfall(0.0, br * 0.3, length(rb.to - sdir * br * 0.35)) * alive;
      vec3 fcol = vec3(0.86, 0.88, 0.9) * (u_sunCol * 0.45 + mix(u_skyHor, u_skyZen, 0.5) * 0.7);
      col = mix(col, fcol, bubble * 0.35 + ring * 0.4);
      col += hl * 0.6 * u_sunCol * max(L.z, 0.2) * sunVis;
    }
  }

  // ---- the stick, on top of everything: it lies on the sand or floats on the water ------------
  float edge;
  vec4 sk = shadeStick(p, V, cloudVis, edge);
  // floating, it's ringed by a thin bright meniscus where the water climbs its side
  if (under > 0.0 && edge > 0.0) col += mix(u_skyHor, u_skyZen, 0.5) * u_skyAmt * 0.22 * exp(-edge / 1.6) * u_stickC.x;
  col = mix(col, sk.rgb, sk.a);

  col *= u_exposure;
  col = pbrNeutral(max(col, vec3(0.0)));
  col = pow(col, vec3(1.0 / 2.2));
  col += (hash3(ivec2(gl_FragCoord.xy), 99u).x - 0.5) / 255.0;
  o = vec4(col, 1.0);
}
`
