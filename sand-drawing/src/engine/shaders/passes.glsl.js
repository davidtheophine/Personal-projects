// The small passes: stamping strokes, collapsing them, baking the terrain, the sim, the derive
// pass that turns heights into normals/shadows, the present blit, and the startup probe.
//
// State texture (RGBA16F, 1 texel per pt, row 0 = top of the beach):
//   r  carve ceiling: grooves of the stroke in progress (written with MIN, 1000 = none)
//   g  wet age: 0 = just under water ... 1 = dried back to the base wetness
//   b  foam left on the sand after a backwash (bubbles pop as it falls)
//   a  accumulated height: berms and collapsed grooves (written with ADD)
// The sand's height relative to the undisturbed beach is min(r, a).

import { COMMON, FS_HEADER, VS_HEADER } from './common.glsl.js'
import { SWASH } from './swash.glsl.js'

export const NO_CARVE = 1000.0

// ---- stamp: one quad per primitive, blended MIN (r) / ADD (a) -------------------------------
export const STAMP_VS = `${VS_HEADER}
in vec2 a_pos;
in vec4 a_seg;
in vec4 a_prm;
uniform vec2 u_world;
out vec2 v_p;
flat out vec4 v_seg;
flat out vec4 v_prm;
void main() {
  v_p = a_pos;
  v_seg = a_seg;
  v_prm = a_prm;
  gl_Position = vec4(a_pos / u_world * 2.0 - 1.0, 0.0, 1.0);
}
`

export const STAMP_FS = `${FS_HEADER}
in vec2 v_p;
flat in vec4 v_seg;
flat in vec4 v_prm;
uniform vec4 u_wetP;       // base wetness, toward-sea, shoreline y (pt), beach height (pt)
out vec4 o;
// groove cross-section: 1 on the floor, 0 at the rim; wet sand keeps a flat floor and steep walls
float groove(float x, float sharp) {
  float inner = mix(0.04, 0.58, sharp);
  return 1.0 - smoothstep(inner, 1.0, x);
}
// the ridge of sand pushed aside, peaking just outside the groove
float ridge(float x) {
  float t = (x - 1.16) / 0.44;
  return exp(-t * t);
}
void main() {
  // wet sand holds a crisp wall; dry sand slumps to its angle of repose
  float seaT = clamp(1.0 - (v_p.y - u_wetP.z) / (u_wetP.w * 0.85), 0.0, 1.0);
  float wet = clamp(u_wetP.x + u_wetP.y * seaT * seaT, 0.0, 1.0);
  float sharp = smoothstep(0.12, 0.75, wet);
  vec2 a = v_seg.xy;
  vec2 b = v_seg.zw;
  float r = v_prm.x;
  float depth = v_prm.y;
  float berm = v_prm.z;
  float mode = v_prm.w;
  float carve = ${NO_CARVE.toFixed(1)};
  float add = 0.0;
  if (mode < 0.5) {
    vec2 ab = b - a;
    float L = length(ab);
    vec2 dir = L > 1e-4 ? ab / L : vec2(1.0, 0.0);
    vec2 ap = v_p - a;
    float t = dot(ap, dir);
    float lat = abs(dir.x * ap.y - dir.y * ap.x);
    float d = length(ap - dir * clamp(t, 0.0, L));
    float g = groove(d / r, sharp);
    if (g > 0.0) carve = -depth * g;
    // a window that telescopes across consecutive segments, so the berm along a polyline is seamless
    float s = r * 0.6;
    float win = smoothstep(-s, s, t) - smoothstep(-s, s, t - L);
    add = berm * ridge(lat / r) * win;
  } else if (mode < 1.5) {
    float d = length(v_p - a);
    float g = groove(d / r, sharp * 0.55);   // a fingertip press is rounder than a drag
    if (g > 0.0) carve = -depth * g;
    add = berm * ridge(d / r);
  } else {
    float d = length(v_p - a) / r;
    add = berm * exp(-d * d * 1.8);
  }
  o = vec4(carve, 0.0, 0.0, add);
}
`

// ---- whole-texture passes --------------------------------------------------------------------
export const INIT_FS = `${FS_HEADER}
out vec4 o;
void main() { o = vec4(${NO_CARVE.toFixed(1)}, 1.0, 0.0, 0.0); }
`

// bake the finished stroke into the accumulated height, so later strokes cut through old berms
// and push sand into old grooves
export const COLLAPSE_FS = `${FS_HEADER}
uniform sampler2D u_src;
uniform vec2 u_texel;
out vec4 o;
void main() {
  vec4 s = texture(u_src, gl_FragCoord.xy * u_texel);
  o = vec4(${NO_CARVE.toFixed(1)}, s.g, s.b, min(s.r, s.a));
}
`

// the undisturbed beach: wind/wave ripples with gentle stoss and steep lee sides, plus broad swells
export const BAKE_FS = `${FS_HEADER}
${COMMON}
uniform vec2 u_world;
uniform vec2 u_texel;
uniform vec3 u_ripple;     // height (pt), wavelength (pt), angle (rad)
out vec4 o;
float baseHeight(vec2 p) {
  vec2 dir = vec2(cos(u_ripple.z), sin(u_ripple.z));
  vec2 q = vec2(dot(p, dir), dot(p, vec2(-dir.y, dir.x)));
  float lam = max(u_ripple.y, 10.0);
  float warp = noise(q / (lam * 2.3), 11u) * lam * 0.38 + noise(q / (lam * 0.8), 12u) * lam * 0.07;
  float s = fract((q.x + warp) / lam);
  float prof = s < 0.68 ? smoothstep(0.0, 0.68, s) : 1.0 - smoothstep(0.68, 1.0, s);
  float amp = u_ripple.x * (0.7 + 0.6 * noise(q / (lam * 3.1), 13u));
  float h = (prof - 0.5) * amp;
  h += noise(p / 380.0, 14u) * 5.0 + noise(p / 60.0, 15u) * 0.6;
  return h;
}
void main() {
  vec2 p = gl_FragCoord.xy * u_texel * u_world;
  o = vec4(baseHeight(p), 0.0, 0.0, 1.0);
}
`

// the sim: wet the sand under the water, let the water carry and smooth it, dry it afterwards
export const SIM_FS = `${FS_HEADER}
${COMMON}
uniform sampler2D u_src;
uniform sampler2D u_base;
uniform vec2 u_world;
uniform vec2 u_texel;
uniform float u_dt;          // s, this frame (erosion)
uniform float u_ageStep;     // s, drying tick (0 on frames between ticks)
uniform float u_dryTime;
uniform float u_erase;
uniform float u_linger;
uniform float u_active;      // a wave is running
${SWASH}
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy * u_texel;
  vec2 p = uv * u_world;
  vec4 s = texture(u_src, uv);
  float h = min(s.r, s.a);
  float base = texture(u_base, uv).r;
  Swash w = swash(p, base + h, max(0.0, -h));
  vec4 outS = s;
  if (w.depth > 0.05) {
    outS.g = 0.0;
    // the reset waits for the wave itself: water running ahead along a groove fills it first
    if (u_active > 0.5 && w.sheetBehind > 0.0) {
      // A hard reset: wherever the water reaches, the sand settles straight back to the untouched
      // beach. Nothing is carried or smeared along with the flow (that made droopy clumps), it
      // just sinks away evenly, gone in about 0.45 s / Erase.
      float hn = h * exp(-u_dt * 15.0 * u_erase);
      if (abs(hn) < 0.06) hn = 0.0;
      outS.r = ${NO_CARVE.toFixed(1)};
      outS.a = hn;
      // foam left behind as the water drains, only if Foam > Linger is on: the incoming water
      // picks up the old foam, the draining water leaves fresh foam in loose patches
      float fd = foamDensity(p, w);
      float patchR = smoothstep(0.1, 0.6, noise(vec2(p.x / 45.0, (p.y - w.shift * 0.55) / 30.0), 33u) + 0.25);
      float keep = mix(exp(-u_dt * 4.0), 1.0, w.ebb);
      outS.b = u_linger > 0.0 ? max(s.b * keep, smoothstep(0.5, 0.9, fd) * w.ebb * patchR) : 0.0;
    }
  } else if (u_ageStep > 0.0) {
    // dries evenly back to the base look (no blotches)
    outS.g = min(1.0, s.g + u_ageStep / max(u_dryTime, 0.5));
    outS.b = u_linger > 0.0 ? max(0.0, s.b - u_ageStep / u_linger) : 0.0;
  }
  o = outS;
}
`

// heights -> slope, height, cavity AO (derive A) and sun shadow, groove direction, floor (B)
const HEIGHT = `
uniform sampler2D u_state;
uniform sampler2D u_base;
uniform vec2 u_world;
uniform vec2 u_texel;
float deformAt(vec2 p) { vec4 s = texture(u_state, p / u_world); return min(s.r, s.a); }
float heightAt(vec2 p) { return texture(u_base, p / u_world).r + deformAt(p); }
`

export const DERIVE_A_FS = `${FS_HEADER}
${HEIGHT}
out vec4 o;
void main() {
  vec2 p = gl_FragCoord.xy * u_texel * u_world;
  float h = heightAt(p);
  float e = 1.0;
  vec2 g = vec2(heightAt(p + vec2(e, 0.0)) - heightAt(p - vec2(e, 0.0)),
                heightAt(p + vec2(0.0, e)) - heightAt(p - vec2(0.0, e))) / (2.0 * e);
  float a1 = 0.0;
  float a2 = 0.0;
  for (int i = 0; i < 8; i++) {
    float t = float(i) * 0.7853982;
    vec2 d = vec2(cos(t), sin(t));
    a1 += heightAt(p + d * 7.0);
    a2 += heightAt(p + d * 18.0);
  }
  a1 /= 8.0;
  a2 /= 8.0;
  float cav = clamp((a1 - h) / 9.0, 0.0, 1.0) * 0.55 + clamp((a2 - h) / 16.0, 0.0, 1.0) * 0.45;
  o = vec4(g, h, 1.0 - cav * 0.85);
}
`

export const DERIVE_B_FS = `${FS_HEADER}
${HEIGHT}
uniform vec3 u_sunDir;
uniform float u_soft;
uniform float u_depthRef;
out vec4 o;
void main() {
  vec2 p = gl_FragCoord.xy * u_texel * u_world;
  float h0 = heightAt(p) + 0.35;
  vec2 sd = normalize(u_sunDir.xy + vec2(1e-5));
  float tanE = u_sunDir.z / max(length(u_sunDir.xy), 1e-4);
  float maxDist = clamp(46.0 / max(tanE, 0.04), 24.0, 260.0);
  float soft = mix(0.04, 0.5, u_soft);
  float sh = 1.0;
  for (int i = 1; i <= 16; i++) {
    float f = float(i) / 16.0;
    float t = maxDist * f * f * 0.65 + maxDist * f * 0.35;
    float ray = h0 + t * tanE;
    float hi = heightAt(p + sd * t);
    sh = min(sh, clamp(0.5 + (ray - hi) / (t * soft + 0.6), 0.0, 1.0));
  }
  sh = sh * sh * (3.0 - 2.0 * sh);
  // across-groove direction from a wide difference of the deformation alone
  vec2 cg = vec2(deformAt(p + vec2(6.0, 0.0)) - deformAt(p - vec2(6.0, 0.0)),
                 deformAt(p + vec2(0.0, 6.0)) - deformAt(p - vec2(0.0, 6.0)));
  vec2 cross = dot(cg, cg) > 1e-4 ? normalize(cg) : vec2(0.0);
  float floorM = clamp(-deformAt(p) / max(u_depthRef, 1.0), 0.0, 1.0);
  o = vec4(sh, cross, floorM);
}
`

// ---- present: the offscreen frame to the screen (GL's default framebuffer is bottom-up) -------
export const PRESENT_FS = `${FS_HEADER}
uniform sampler2D u_img;
uniform vec2 u_screen;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / u_screen;
  o = vec4(texture(u_img, vec2(uv.x, 1.0 - uv.y)).rgb, 1.0);
}
`

// ---- probe: constant colour (for the blend test) and a 16F -> 8-bit readback ----------------
export const SOLID_FS = `${FS_HEADER}
uniform vec4 u_color;
out vec4 o;
void main() { o = u_color; }
`

export const ENCODE_FS = `${FS_HEADER}
uniform sampler2D u_src;
uniform vec2 u_texel;
uniform vec4 u_scale;
out vec4 o;
void main() { o = clamp(texture(u_src, gl_FragCoord.xy * u_texel) * u_scale, 0.0, 1.0); }
`

// dev: the state as an 8-bit image for readback (height mapped to 0.5 +- 40 pt)
export const DEBUG_STATE_FS = `${FS_HEADER}
uniform sampler2D u_src;
uniform vec2 u_texel;
out vec4 o;
void main() {
  vec4 s = texture(u_src, gl_FragCoord.xy * u_texel);
  o = vec4(clamp(0.5 + min(s.r, s.a) / 80.0, 0.0, 1.0), clamp(s.g, 0.0, 1.0), clamp(s.b, 0.0, 1.0), 1.0);
}
`

// dev: where the water's outer edge is along the shore, one pixel per column (y + 1024 in pt,
// at 1/16 pt, in r/g: the edge can be up to 1024 pt above the top of the screen). With p.y = 0 on flat sand, swash().behind is the edge's y. scripts/
// edge-trace.mjs steps the sea by hand and reads this every step to measure how smooth it is.
export const EDGE_FS = `${FS_HEADER}
${COMMON}
${SWASH}
uniform float u_colPt;
out vec4 o;
void main() {
  Swash w = swash(vec2(gl_FragCoord.x * u_colPt, 0.0), 0.0, 0.0);
  float v = floor(clamp(w.behind + 1024.0, 0.0, 4095.0) * 16.0 + 0.5);
  float hi = floor(v / 256.0);
  o = vec4(hi / 255.0, (v - hi * 256.0) / 255.0, 0.0, 1.0);
}
`
