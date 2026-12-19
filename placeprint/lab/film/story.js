// The film's story: how a print is made, drawn by the print's own shader (src/render/shaders.js
// STRANDS) with a few lines added for the film alone. The product's shader is untouched: the film
// patches a copy of it at fixed places (each must be there exactly once, or this throws), so when the
// print changes, the film's prints change with it.
//
// What the film adds, all in world units of print widths (x east, y north, z up; the print's middle
// at 0, so it spans ±0.5 across and ±0.75 up):
//   the eye     a perspective camera; the ray through each pixel meets the ground as a plaster
//               block, the levels' own relief (app/levels-art.js groundArt), with walls to its base
//   the ground  lit and lined as the levels' plaster is (app/Levels.jsx RELIEF), rising from flat
//   the wind    its own lines (where the strands will run) streaming over it, then bent by the hills
//               (the strands' field unbent, blended into the print's own)
//   the strands laid along those lines from upwind, each a little ahead of the next, the finer
//               ones after; the plaster gives way to the sheet as they come
//   the colour  the warm and cold air the wind brings, then the colourway rising with the ground
//   the print   pressed flat under the eye, as the print itself is drawn (uFilm 1 with everything
//               home draws the very print the release page does)
import { STRANDS, VERT } from '../src/render/shaders.js'
import { lightFor, lightUniforms, paramsFor } from '../src/render/params.js'

// --- the film's lines, added to a copy of the print's shader ---
const FILM = `
// --- the film (film/story.js) ---
uniform int uFilm;              // 1: drawn through the film's eye
uniform vec3 uCamPos;           // the eye (print widths)
uniform vec3 uCamRight, uCamUp, uCamFwd;
uniform vec2 uCamTan;           // tan(half the fov) × (aspect, 1)
uniform float uRise;            // the relief: 0 flat … 1 the levels' own height
uniform float uTall;            // its whole height at 1 (print widths)
uniform float uBase;            // the block under it (print widths)
uniform sampler2D uGT;          // the ground under the print, 0..1 of its range (art coords)
uniform vec2 uGTn;
uniform vec4 uGM;               // its lowest (m), its range (m), a line every (m), how much the plaster's light steepens it
uniform vec3 uPlasterL;         // the plaster's light: raking from the eye's upper left, as a model's on a turntable
uniform vec3 uReliefL;          // the sheet's relief's: the same, until it's pressed flat and lit by the print's sun
uniform vec3 uLitC, uShadeC, uLineC;  // the plaster's colours (linear, as three has them)
uniform sampler2D uSF0, uSD0;   // the strands' field unbent: the wind's own stream lines
uniform float uBend;            // 0 the wind's lines … 1 bent by the hills (the print's)
uniform vec4 uWindL;            // the wind's lines: how strong, how far apart (css px), how fast they flow, how far they've flowed
uniform vec3 uWindIn;           // and coming in from upwind: their heads' front (along the wind), how far they straggle, the tip
uniform vec4 uForm;             // the strands laid: the front (along the wind), each one's lead, the finer ones' lag, the tip
uniform vec2 uChromaH;          // the colourway's colour, risen to this height (0..1 of the ground) over this much
uniform vec4 uTintF;            // the warm and cold air: its front (along the wind), how soft, how strong, and how much the wind's lines show it (× the air's change)
uniform vec4 uWire;             // the wind's lines as polished wire: how wide (css px), how sharp its glint, how dark its shadow, how much of the air's warmth bleeds into the plaster
uniform vec4 uWireM;            // its metal: how light (OKLab L), how silver where it runs across the light and how sharply, (spare)
uniform vec4 uWireE;            // its top's half width (0..1 of it) and edge, how much lighter the warmth makes it, how strongly the warmth colours it
uniform vec2 uWireS;            // its fine waviness: how much it turns (rad), how many to a dash
uniform vec4 uWireR;            // the light running along it: how bright, how many to a field unit, how much faster than the wire flows, how sharp
uniform float uFlash;           // how bright each strand flashes as it's laid
uniform vec3 uFilmL;            // the light the strands and the wind's lines shine with: the hour's sun, swung round as the story goes, home by the print
uniform float uEye;             // 1 the film's eye, 0 the print's own
uniform vec2 uFocus;            // in focus this far off (print widths), and how soft away from it
uniform float uMarkA;           // the star
uniform float uShadeA;          // the relief's own light on the sheet
uniform float uSheetA;          // the sheet itself (0: only the plaster, whatever's laid)
uniform float uFineCap;         // close in, no finer strands than this set (0: the print's own, uLines across): each a thread
uniform vec4 uCloud;            // the clouds the wind brings: their front (along the wind), how ragged it is, the front they're combed behind, how far they've drifted (field units)
uniform vec4 uCloudK;           // how much of them there is (0: none, the lines come alone), how high they come in (print widths), how long their combing takes (along), the wind's stream lines' slope across it (F.r a field unit)
uniform vec2 uCloudF;           // the stream lines' value at the field's middle, how far the clouds' shapes follow them (0 the wind's straight way … 1 its stream lines)
uniform vec4 uCloudS;           // how big (masses a field unit), how far combing draws them out (field units), how wide a combed streak is (of the lines' gap), how far ahead of its line's head it thins into it
uniform vec2 uWindW;            // the wind's way across the print (east, north)
uniform vec3 uDepth;            // close in, the ground beyond the eye's mark falls away into the room: from this many times its distance, to this many, at most this much

int gKind = 0;                  // what the eye meets: 0 nothing (the page), 1 the top, 2 a side
float gLaidSoft = 0.0;          // how softly a strand's laid edge comes, along the wind (field units: a pixel's worth, more out of focus)
float gLaidBlur = 0.0;          // how far out of focus the strands are here: 0 each laid on its own … 1 their fronts blurred into one
vec3 gP = vec3(0.0);            // where (print widths)
vec3 gN = vec3(0.0, 0.0, 1.0);  // a side's way out
float gDist = 1.0;              // how far off

vec2 filmArtOf(vec2 p) { return vec2(p.x + 0.5, p.y / 1.5 + 0.5); }
float filmGround(vec2 p) {      // the ground's height here (print widths), as drawn now
  return uRise * uTall * bl1(uGT, filmArtOf(p), uGTn);
}

// the ray through this pixel to the relief: in where it meets the block, then marched over the ground
// to where it first passes under it, and halved down to the point
vec2 filmArt() {
  if (uFilm == 0) return artCoord();
  vec2 ndc = gl_FragCoord.xy / uRes * 2.0 - 1.0;
  vec3 dir = normalize(uCamFwd + ndc.x * uCamTan.x * uCamRight + ndc.y * uCamTan.y * uCamUp);
  vec3 dd = vec3(abs(dir.x) < 1e-7 ? 1e-7 : dir.x, abs(dir.y) < 1e-7 ? 1e-7 : dir.y, abs(dir.z) < 1e-7 ? -1e-7 : dir.z);
  vec3 ro = uCamPos;
  float top = uRise * uTall;
  vec3 lo = vec3(-0.5, -0.75, -uBase - 1e-4);
  vec3 hi = vec3(0.5, 0.75, top + 1e-4);
  vec3 ta = (lo - ro) / dd;
  vec3 tb = (hi - ro) / dd;
  vec3 tn = min(ta, tb);
  vec3 tf = max(ta, tb);
  float tin = max(max(tn.x, tn.y), tn.z);
  float tout = min(min(tf.x, tf.y), tf.z);
  bool box = tout > max(tin, 0.0);
  float t0 = max(tin, 0.0);
  float t1 = max(tout, t0);
  vec3 pe = ro + dir * t0;
  // in through a side under the ground there: that side
  bool side = box && tin > 0.0 && tin != tn.z && pe.z < filmGround(pe.xy);
  float tPrev = t0, tLo = t0, tHi = t1;
  bool found = false;
  for (int i = 1; i <= 48; i++) {
    float t = mix(t0, t1, float(i) / 48.0);
    vec3 p = ro + dir * t;
    if (!found && p.z < filmGround(p.xy)) {
      found = true;
      tLo = tPrev;
      tHi = t;
    }
    tPrev = t;
  }
  // (halved finely: the finest strands are 1/6400 of the print apart, and a point found any coarser
  // shifts them by a strand or more, in arcs that ring like moiré as the eye moves)
  for (int i = 0; i < 16; i++) {
    float tm = 0.5 * (tLo + tHi);
    vec3 p = ro + dir * tm;
    if (p.z < filmGround(p.xy)) tHi = tm;
    else tLo = tm;
  }
  float th = side ? t0 : found ? 0.5 * (tLo + tHi) : t1;
  gP = ro + dir * th;
  gDist = th;
  gKind = !box ? 0 : side ? 2 : found ? 1 : 0;
  if (side) gN = tin == tn.x ? vec3(-sign(dd.x), 0.0, 0.0) : vec3(0.0, -sign(dd.y), 0.0);
  return filmArtOf(gP.xy);
}

// the plaster, lit and lined as the levels' is (linear, then as the screen has it)
vec3 filmLin2s(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-7)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}
// the screen's colour in OKLab (okToRgb's way back)
vec3 filmToOk(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  vec3 l = mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
  vec3 q = pow(max(vec3(
    0.4122214708 * l.r + 0.5363325363 * l.g + 0.0514459929 * l.b,
    0.2119034982 * l.r + 0.6806995451 * l.g + 0.1073969566 * l.b,
    0.0883024619 * l.r + 0.2817188376 * l.g + 0.6299787005 * l.b), vec3(0.0)), vec3(1.0 / 3.0));
  return vec3(
    0.2104542553 * q.x + 0.7936177850 * q.y - 0.0040720468 * q.z,
    1.9779984951 * q.x - 2.4285922050 * q.y + 0.4505937099 * q.z,
    0.0259040371 * q.x + 0.7827717662 * q.y - 0.8086757660 * q.z);
}
// the wind's lines have come this far here (their heads straggle about the front, so they arrive as
// streaks, not a wall), 0..1
float filmWindIn(float along) { return smoothstep(-0.06, 0.06, uWindIn.x - 0.5 * uWindIn.y - along); }
vec3 filmPlasterLit(vec3 N) {
  float t = 0.8 + 1.3 * (max(dot(N, uPlasterL), 0.0) - uPlasterL.z);
  return mix(uShadeC, uLitC, clamp(t, 0.0, 1.0));
}
vec3 filmContours(vec3 col, float m, float a) {
  float f = m / uGM.z;
  float w = max(fwidth(f), 1e-5);
  float d = abs(fract(f + 0.5) - 0.5) / w;
  float k = floor(f + 0.5);
  float major = 1.0 - step(0.5, abs(k - 5.0 * floor(k / 5.0 + 0.5)));
  float width = mix(0.55, 1.0, major);
  float line = (1.0 - smoothstep(width - 0.5, width + 0.6, d)) * mix(0.45, 0.8, major);
  line *= 1.0 - mix(smoothstep(0.1, 0.22, w), smoothstep(0.5, 1.1, w), major);
  line *= smoothstep(uGM.x + 0.35 * uGM.z, uGM.x + 0.6 * uGM.z, m);
  return mix(col, uLineC, line * a);
}
// the top: its light from the ground's own slope (a B-spline, so it's smooth), the sea flat and darker;
// its contours (cA of them) give way to the wind's lines as they come
vec3 filmPlaster(vec2 a, out vec2 grad, float cA) {
  vec4 gu, gv;
  float h = bs4d(uGT, a, uGTn, gu, gv).r;
  grad = uRise * uTall * vec2(gu.r, gv.r / 1.5);                 // dz/dx, dz/dy (print widths)
  vec3 N = normalize(vec3(-grad * uGM.w, 1.0));
  float m = uGM.x + clamp(h, 0.0, 1.0) * uGM.y;
  float wm = max(fwidth(m), 0.02);
  float wet = 1.0 - smoothstep(0.5 - wm, 0.5 + wm, m);
  vec3 col = mix(filmPlasterLit(N), mix(filmPlasterLit(vec3(0.0, 0.0, 1.0)), uShadeC, 0.2), wet);
  return filmContours(col, m, cA);
}
// a side: its light, and the lines at the heights they cross it (as strata)
vec3 filmSide() {
  float k = uRise * uTall / max(uGM.y, 1e-3);                     // print widths a metre
  float m = uGM.x + gP.z / max(k, 1e-9);
  return filmContours(filmPlasterLit(gN), uRise > 1e-3 ? m : uGM.x - 1e6, 1.0);
}
// how much of this pixel the block covers: soft where its outline meets the page (a top's edge where
// the side beyond it faces away, a side's foot, a side's edge where the next side faces away)
float filmCover() {
  vec2 gx = vec2(dFdx(gP.x), dFdy(gP.x));
  vec2 gy = vec2(dFdx(gP.y), dFdy(gP.y));
  vec2 gz = vec2(dFdx(gP.z), dFdy(gP.z));
  float px = max(length(gx), 1e-7), py = max(length(gy), 1e-7), pz = max(length(gz), 1e-7);
  // (a side faces the eye if the eye's beyond it)
  bool eEast = uCamPos.x > 0.5, eWest = uCamPos.x < -0.5, eNorth = uCamPos.y > 0.75, eSouth = uCamPos.y < -0.75;
  float c = 1.0;
  if (gKind == 1) {
    if (!(gP.x > 0.0 ? eEast : eWest)) c = min(c, (0.5 - abs(gP.x)) / px + 0.5);
    if (!(gP.y > 0.0 ? eNorth : eSouth)) c = min(c, (0.75 - abs(gP.y)) / py + 0.5);
  } else if (gKind == 2) {
    c = min(c, (gP.z + uBase) / pz + 0.5);
    if (abs(gN.x) > 0.5) {
      if (!(gP.y > 0.0 ? eNorth : eSouth)) c = min(c, (0.75 - abs(gP.y)) / py + 0.5);
    } else {
      if (!(gP.x > 0.0 ? eEast : eWest)) c = min(c, (0.5 - abs(gP.x)) / px + 0.5);
    }
  }
  return gKind == 0 ? 0.0 : clamp(c, 0.0, 1.0);
}

// the wind's own lines: level lines of where the strands run, about uWindL.y css px apart however
// close the eye is (finer ones growing in as it nears), each streaming downwind in long dashes at the
// wind's speed there, drawn in from upwind (each line's head a little ahead of or behind the front).
// → how much of the nearest line there is (its dash and head; out of focus it spreads and fades, as a
// blurred one does, rather than thickening), and where it is: d its middle (device px across it, + the
// way f grows), hw half its width, headK how near its head
float filmWind(float f, vec2 g, float along, float px, float blur, float speed, out float d, out float hw, out float headK, out vec3 wob, out vec3 c0) {
  float sp = 1.0 / max(length(g), 1e-7);
  float n = log2(sp / (uWindL.y * px));
  float n0 = floor(n);
  float grow = smoothstep(0.0, 1.0, fract(n));
  float dAlong = fwidth(along);
  hw = 0.5 * uWire.x * px * blur;
  d = 1e4;
  headK = 0.0;
  wob = vec3(0.0);
  c0 = vec3(1e4, -1.0, 1e4);
  float best = -1.0, v = 0.0;
  for (int j = 0; j < 2; j++) {
    float o = n0 + float(j);
    float m = exp2(o);
    float fo = f * m;
    float dj = (fract(fo + 0.5) - 0.5) / max(length(g) * m, 1e-7);
    // (the same line keeps its dashes in either set: named by where it is in the finest)
    float id = floor(fo + 0.5) * exp2(12.0 - o);
    float r = hk(id, 71.0);
    float freq = mix(9.0, 16.0, r);
    float ph = along * freq - uWindL.w * mix(0.7, 1.3, hk(id, 72.0)) * speed;
    float dash = smoothstep(0.42, 0.6, noise(vec2(ph, r * 113.0)));
    // (where its dashes would come closer than a few px, seen far off and edge on, they even out to
    // their mean: no zipper)
    dash = mix(dash, 0.5, smoothstep(0.12, 0.4, dAlong * freq));
    // its head: in from upwind, gleaming as it runs
    float head = uWindIn.x - uWindIn.y * hk(id, 73.0) - along;
    float come = smoothstep(0.0, uWindIn.z, head);
    float vj = dash * come * (j == 0 ? 1.0 : grow);
    // (the coarser set's line: where the clouds are combed onto, how far behind its head, its gap)
    if (j == 0) c0 = vec3(dj, head, 1.0 / max(length(g) * m, 1e-7));
    // (the line this pixel belongs to: the nearer, as much as it shows; its shadow reaches past it)
    float score = vj * (1.0 - smoothstep(hw, 5.0 * hw, abs(dj)));
    if (score > best) {
      best = score;
      v = vj;
      d = dj;
      headK = (1.0 - smoothstep(0.0, 4.0 * uWindIn.z, head)) * come;
      // (its fine waviness, streaming with it: where it, seen far off, would come closer than a few px,
      // it lies straight)
      wob = vec3(ph * uWireS.y, r, 1.0 - smoothstep(0.1, 0.3, dAlong * freq * uWireS.y));
    }
  }
  return v;
}

// the clouds: soft masses carried in on the wind, in its own frame (q: along it, and across it by its
// stream lines, field units), so where the hills push the wind aside they squeeze and part as its
// lines do; drifting downwind with it
float filmFbm(vec2 p, int oct) {
  float s = 0.0, a = 0.5, w = 0.0;
  for (int i = 0; i < 5; i++) {
    if (i >= oct) break;
    s += a * noise(p);
    w += a;
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + vec2(5.2, 1.3);
    a *= 0.5;
  }
  return s / w;
}
float filmCloudN(vec2 q, int oct) {
  return filmFbm((q - vec2(uCloud.w, 0.0)) * uCloudS.x + vec2(13.0, 7.0), oct);
}
// a step on the ground (print widths) in the wind's frame, here (gA: the stream lines' slope, field units)
vec2 filmFlowStep(vec2 dxy, vec2 gA) {
  vec2 du = 0.6133 * dxy;
  return vec2(dot(du, uWindDir), dot(gA, du));
}

// a strand laid yet? It comes in from upwind as the front passes it, each a little ahead of the
// next, the finer ones after, with a soft tip
float filmLaid(float k, float o, float salt, float along) {
  if (uFilm == 0) return 1.0;
  // (out of focus, neighbouring strands' fronts blur into one: each one's own lead gives way to their
  // average and the front grows as soft as they're spread, so a far band never tears into scraps)
  float lead = uForm.x - uForm.y * mix(hk(k, salt + 7.0), 0.5, gLaidBlur) - uForm.z * clamp((o + 3.0) / 8.0, 0.0, 1.0);
  float w = uForm.w + 1.5 * gLaidSoft + 0.5 * uForm.y * gLaidBlur;
  return smoothstep(-w, w, lead - along);
}

// the strands laid here on average: their front, as soft as their leads are spread
float filmLaidMean(float along) {
  if (uFilm == 0) return 1.0;
  float w = uForm.w + 1.5 * gLaidSoft + 0.5 * uForm.y;
  return smoothstep(-w, w, uForm.x - 0.5 * uForm.y - along);
}

void main() {`

// [anchor, what goes there]. Each anchor must be in the print's shader exactly once
const PATCHES = [
  ['void main() {', FILM],
  ['  vec2 a = artCoord();', '  vec2 a = filmArt();'],
  [
    '  vec2 fuv = youLens(fuv0);',
    `  vec2 fuv = uFilm == 1 ? mix(fuv0, youLens(fuv0), uMarkA) : youLens(fuv0);`,
  ],
  [
    '  vec4 D = bs4d(uSD, fuv, uSFn, dU, dV);',
    `  vec4 D = bs4d(uSD, fuv, uSFn, dU, dV);
  if (uFilm == 1 && uBend < 0.9999) {
    // the hills' push, coming: the wind's own lines blended into the bent ones
    vec4 dU0, dV0;
    vec4 F0 = bs4(uSF0, fuv, uSFn);
    vec4 D0 = bs4d(uSD0, fuv, uSFn, dU0, dV0);
    F = mix(F0, F, uBend);
    D = mix(D0, D, uBend);
    dU = mix(dU0, dU, uBend);
    dV = mix(dV0, dV, uBend);
  }
  float fAlong = dot(fuv - 0.5, uWindDir);
  float fAlongW = fwidth(fAlong);
  // the film's eye: the field's uv across the screen (the print's own eye has them square to it)
  mat2 fJ = mat2(dFdx(fuv), dFdy(fuv));
  float fDet = determinant(fJ);
  mat2 fJt = abs(fDet) > 1e-20 ? inverse(transpose(fJ)) : mat2(1.0);`,
  ],
  [
    '  float px = uDpr;',
    `  float px = uDpr;
  if (uFilm == 1) {
    // out of focus away from the eye's mark; and softer where the ground's seen nearly edge on
    vec3 eyeTo = normalize(gP - uCamPos);
    float edgeOn = 1.0 - smoothstep(0.08, 0.3, abs(eyeTo.z));
    // (no softer than so far: past it, a far ridge's strands would merge into blots)
    px *= min(1.0 + uFocus.y * abs(gDist - uFocus.x) / max(uFocus.x, 1e-3), 5.0) * (1.0 + 1.5 * edgeOn);
    gLaidSoft = fAlongW * px / uDpr;
    gLaidBlur = smoothstep(3.0, 7.0, px / uDpr);
  }`,
  ],
  [
    '  float pxF = 1.0 / pxPerUV;',
    `  vec2 fx0 = dFdx(fuv0), fy0 = dFdy(fuv0);
  float pxF = uFilm == 1 ? max(length(fx0), length(fy0)) : 1.0 / pxPerUV;`,
  ],
  [
    '  vec2 T = vec2(-g.y, g.x) / gl;',
    `  vec2 T = vec2(-g.y, g.x) / gl;
  vec2 gF = uFilm == 1 ? fJt * g : g;      // f's slope on the ground's own axes
  vec2 Tw = normalize(vec2(-gF.y, gF.x) + 1e-12);`,
  ],
  [
    '  vec3 ok = rampOK(uColourMode == 1 ? D.r : uColourMode == 3 ? 0.62 * F.g + 0.38 * D.r : F.g);',
    `  vec3 ok = rampOK(uColourMode == 1 ? D.r : uColourMode == 3 ? 0.62 * F.g + 0.38 * D.r : F.g);
  if (uFilm == 1) ok.yz *= smoothstep(0.0, 1.0, (uChromaH.x - F.g) / max(uChromaH.y, 1e-3) + 0.5);`,
  ],
  [
    '    float amt = smoothstep(0.0, 1.0, b) * (uColourMode == 2 ? 0.5 : 0.4);',
    `    float amt = smoothstep(0.0, 1.0, b) * (uColourMode == 2 ? 0.5 : 0.4);
    if (uFilm == 1) amt *= uTintF.z * (1.0 - smoothstep(uTintF.x - uTintF.y, uTintF.x + uTintF.y, fAlong)) * uSheetA;`,
  ],
  [
    '  vec2 slope = vec2(dFdx(F.b), dFdy(F.b)) * (uRes.y * uView.z) * uRelief;',
    `  vec2 grad = vec2(0.0);
  // (the ground's contours give way to the wind's lines where they've come)
  float cA = 1.0 - 0.7 * filmWindIn(fAlong) * uWindL.x;
  vec3 plaster = filmLin2s(filmPlaster(a, grad, cA));
  vec2 dFb = vec2(dFdx(F.b), dFdy(F.b));
  vec2 slope = uFilm == 1 ? 0.92 * (fJt * dFb) * uRelief + grad : dFb * (uRes.y * uView.z) * uRelief;`,
  ],
  ['  vec3 Hh = normalize(uLight + V);', '  vec3 Hh = normalize((uFilm == 1 ? uFilmL : uLight) + V);'],
  [
    '  vec3 V = normalize(vec3(0.5 + uTilt.x * 2.2, 0.5 + uTilt.y * 2.2, 1.25) - vec3(fuv, 0.0));',
    `  vec3 V = normalize(vec3(0.5 + uTilt.x * 2.2, 0.5 + uTilt.y * 2.2, 1.25) - vec3(fuv, 0.0));
  if (uFilm == 1) V = normalize(mix(V, normalize(uCamPos - gP), uEye));`,
  ],
  ['  vec2 B = g / gl;', '  vec2 B = uFilm == 1 ? normalize(gF + 1e-12) : g / gl;'],
  [
    '    float pick = step(1.0 - share, r4);',
    `    float pick = step(1.0 - share, r4);
    float laid = filmLaid(k, o, salt, along);
    laidW += vis * laid;
    flashW += vis * 4.0 * laid * (1.0 - laid);
    visW += vis;
    vis *= laid;`,
  ],
  ['  float seen = 0.0;', '  float seen = 0.0;\n  float laidW = 0.0, visW = 0.0, flashW = 0.0;'],
  [
    '  float peak = mix(2.2, 3.0, crisp) * px;',
    `  float peak = mix(2.2, 3.0, crisp) * px;
  // (close in the film keeps to the print's own strands, so each shows as a thread: the set at the cap leads)
  if (uFilm == 1) peak = max(peak, min(sp * exp2(-uFineCap), 40.0 * px));`,
  ],
  [
    '    float vis = smoothstep(1.6 * px, peak, so) * pow(min(1.0, peak / so), fall);',
    `    float vis = smoothstep(1.6 * px, peak, so) * pow(min(1.0, peak / so), fall);
    if (uFilm == 1) vis *= 1.0 - smoothstep(uFineCap, uFineCap + 1.0, o);`,
  ],
  [
    '  vec3 T3 = normalize(vec3(T, dot(slope, T)));',
    '  vec3 T3 = uFilm == 1 ? normalize(vec3(Tw, dot(slope, Tw))) : normalize(vec3(T, dot(slope, T)));',
  ],
  [
    '  float amt = (0.12 + 0.16 * crisp) * uWidth * pile * ease;',
    `  float amt = (0.12 + 0.16 * crisp) * uWidth * pile * ease;
  float lw = 1.0;
  vec3 filmInk = vec3(0.6, 0.0, 0.0);   // (the print's own colour here, OKLab: the wind's wires are made of it)
  if (uFilm == 1) {
    // where the strands are laid the sheet is, lit by the relief under it; elsewhere the plaster
    // (where they're too fine to show, far off or out of focus, the sheet comes as their front does on
    // average: else it would show bare plaster there, in scraps where a coarse set just shows)
    lw = clamp((laidW + 0.05 * filmLaidMean(along)) / (visW + 0.05), 0.0, 1.0) * uSheetA;
    vec3 Nr = normalize(vec3(-grad, 1.0));
    float lt = clamp(0.9 * (max(dot(Nr, uReliefL), 0.0) - max(uReliefL.z, 0.25)), -0.45, 0.3) * uShadeA;
    // the relief's light, in the colourway's own terms: into the shade its colours deepen toward its
    // deepest (as the ramp does, so a slope never greys or browns), toward the light a little paler,
    // short of white (so the strands still show at the top)
    vec3 lab = filmToOk(col);
    filmInk = lab;
    if (lt < 0.0) {
      // (gently: the sheet's small hills, lit raking, would otherwise read as stains)
      float k = -lt / 0.45;
      lab.x *= 1.0 - 0.2 * k;
      lab.yz = mix(lab.yz, uRampOK[0].yz * 1.1, 0.35 * k);
    } else {
      lab.x = mix(lab.x, min(lab.x + 0.07, 0.93), lt / 0.3);
    }
    col = mix(plaster, okToRgb(lab), lw);
    // (each strand flashes as it's laid: its front a bright band of its own colour, so the colour comes
    // in shining, strand by strand)
    float fl = clamp(flashW / (visW + 0.05), 0.0, 1.0) * uFlash * uSheetA;
    col = mix(col, okToRgb(vec3(0.96, lab.yz * 0.55)), fl);
  }`,
  ],
  [
    '  vec3 shine = Lc * glint * (0.3 + 1.1 * kkG) * mix(0.55, 1.0, uSheen) * ease;',
    `  vec3 shine = Lc * glint * (0.3 + 1.1 * kkG) * mix(0.55, 1.0, uSheen) * ease;
  // (the film's sheen on the laid strands only, and less where the sheet's already near white)
  if (uFilm == 1) sheen *= lw * (1.0 - 0.6 * smoothstep(0.78, 0.96, max(col.r, max(col.g, col.b))));`,
  ],
  [
    '  col = youMark(col, fuv0, pxF, Ty, base, tone, Hh);\n  outColor = vec4(col, 1.0);',
    `  if (uFilm == 1) {
    col = mix(col, youMark(col, fuv0, pxF, Ty, base, tone, Hh), uMarkA);
    // the wind's lines over the plaster, going as the strands come
    float speed = length(bl4(uWind, fuv, vec2(uFn)).xy);
    float wd = 1e4, whw = 1.0, wHead = 0.0;
    vec3 wWob = vec3(0.0);
    float wBlur = px / uDpr;
    vec3 wC0 = vec3(1e4, -1.0, 1e4);
    float wOn = filmWind(f, g, fAlong, uDpr, wBlur, speed / max(uWindL.z, 0.1), wd, whw, wHead, wWob, wC0);
    float whw0 = whw;
    // (a wire ends as a wire does, tapering to its tip, rather than fading: as its dash or its head
    // comes and goes it narrows, and only its finest tip fades)
    float wTaper = pow(clamp(wOn, 0.0, 1.0), 0.6);
    whw *= wTaper;
    float wv = smoothstep(0.0, 0.25, wOn) * uWindL.x / wBlur * (1.0 - lw);
    // they carry the air's warmth: where the wind brings warmer air the print's warm colour, colder its
    // cold one (the tints the strands will have), bleeding in from upwind behind their heads
    float carried = smoothstep(0.0, 1.0, clamp(abs(D.g) * uTintF.w, 0.0, 1.0)) * uTintF.z * (1.0 - smoothstep(uTintF.x - uTintF.y, uTintF.x + uTintF.y, fAlong));
    vec3 tOK = D.g > 0.0 ? uWarmOK : uColdOK;
    float cw = clamp(carried, 0.0, 1.0);
    // the clouds the wind brings, ahead of its lines: carried in from upwind as a bank, high, their
    // shadows on the plaster under them; as the hills push the wind they squeeze and part with it; then,
    // behind a second front, combed: drawn out along its lines and down onto them in streaks, each
    // thinning into its line as the line's head comes, and gone into it behind
    float cA = 0.0;
    vec3 cC = vec3(1.0);
    if (uCloudK.x > 0.0 && gKind == 1) {
      float m = smoothstep(0.0, uCloudK.z, uCloud.z - fAlong);
      float h = uCloudK.y * (1.0 - 0.85 * smoothstep(0.0, 0.7, m));
      // (across: partway between the wind's straight way and its stream lines, so the hills' push shows in
      // them without drawing them out into curtains where the air's slow)
      vec2 perp = vec2(-uWindDir.y, uWindDir.x);
      float kF = uCloudF.y;
      vec2 gA = mix(perp, gF / (uLines * uCloudK.w), kF);
      vec2 q0 = vec2(fAlong, mix(dot(fuv - 0.5, perp), (F.r - uCloudF.x) / uCloudK.w, kF));
      vec3 eyeTo = normalize(gP - uCamPos);
      vec2 qv = q0 + filmFlowStep(-eyeTo.xy * (h / max(-eyeTo.z, 0.08)), gA);   // (where the eye sees it, that high)
      float n = filmCloudN(qv, 5);
      // (combed: each streak carries what was upwind of it along its line, drawn out the further it's combed)
      float ns = n;
      float mk = smoothstep(0.0, 0.6, m);
      if (m > 1e-3) {
        float len = uCloudS.y * m;
        ns = 0.0;
        for (int k = 0; k < 7; k++) ns += filmCloudN(qv - vec2(len * float(k) / 6.0, 0.0), 3);
        ns /= 7.0;
      }
      float nn = mix(n, ns, mk);
      float thick = smoothstep(mix(0.43, 0.33, mk), mix(0.6, 0.53, mk), nn);
      // (in from upwind as whole masses: the front's ragged by their own shapes)
      float come = smoothstep(0.0, 0.1, uCloud.x - qv.x + uCloud.y * (n - 0.5));
      // their tops lit as the plaster is (raking, from the eye's upper left): white where they face it,
      // a soft grey where they turn away, so they show as forms over the plaster; a combed streak rounded
      // across like a thread
      float e = 0.02;
      float n3 = filmCloudN(qv, 3);
      vec2 gn = vec2(filmCloudN(qv + filmFlowStep(vec2(e, 0.0), gA), 3) - n3, filmCloudN(qv + filmFlowStep(vec2(0.0, e), gA), 3) - n3) / e;
      vec3 Nc = normalize(vec3(-gn * 0.075, 1.0));
      // (its streak: about the coarser set's line, the whole gap at first, narrowing as it's combed, then
      // to the wire's width just ahead of its head)
      float sp = wC0.z;
      float cond = smoothstep(-uCloudS.w, 0.0, wC0.y);
      float bw = mix(mix(0.8 * sp, uCloudS.z * sp * mix(0.45, 1.0, thick), smoothstep(0.15, 1.0, m)), max(1.4 * whw0, uDpr), cond);
      float band = mix(1.0, 1.0 - smoothstep(0.25 * bw, bw, abs(wC0.x)), mk);
      vec2 acr = normalize(gF + 1e-12);   // (the way f grows, on the ground)
      vec3 Nt = normalize(vec3(acr * clamp(wC0.x / max(bw, 1e-3), -1.0, 1.0) * 0.45, 1.0));
      float lit = clamp(0.74 + 2.0 * (max(dot(mix(Nc, Nt, smoothstep(0.3, 1.0, m)), uPlasterL), 0.0) - uPlasterL.z), 0.0, 1.0);
      lit = mix(lit, 0.6 + 0.4 * lit, smoothstep(0.4, 1.0, m));   // (a streak's a wisp: whiter, barely shaded)
      // their shadows on the plaster, away from the light, as high as they are
      float sh = 0.0;
      if (h > 1e-4 && m < 0.6) {
        vec2 dS = uPlasterL.xy * (h / max(uPlasterL.z, 0.2));
        vec2 qs = q0 + filmFlowStep(dS, gA);
        float nS = filmCloudN(qs, 4);
        sh = smoothstep(0.4, 0.64, nS) * smoothstep(0.0, 0.1, uCloud.x - qs.x + uCloud.y * (nS - 0.5)) * (1.0 - smoothstep(0.0, 0.6, m));
      }
      float gone = 1.0 - smoothstep(0.0, 0.08, wC0.y);
      cA = mix(thick, sqrt(thick), mk) * band * come * gone * uCloudK.x * 0.96;
      cC = mix(vec3(0.7, 0.71, 0.735), vec3(1.0), lit);
      col *= 1.0 - 0.34 * sh * uCloudK.x;
    }
    if (uWire.w > 0.0) {
      // (and a breath of it into the plaster under them)
      vec3 pl = filmToOk(col);
      col = mix(col, okToRgb(vec3(pl.x, pl.yz + tOK.yz * 0.45)), uWire.w * cw * (1.0 - lw));
    }
    if (wv > 1e-4) {
      // each is dark polished wire lying on the plaster: its top mirrors the dark room, so it stands out
      // against the plaster, and its edges stay dark; where it runs square across the light it turns
      // silver along its top, brightest at a white glint. The light swings a little as the eye comes in,
      // so the glints run along the wires as a polished thing's do when it's turned. It casts a fine
      // shadow away from the sun. The air's warmth colours the metal; the light it shines with stays white
      vec3 Ns = normalize(vec3(-grad, 1.0));
      vec3 Tg = normalize(vec3(Tw, dot(grad, Tw)));
      vec3 Bg = normalize(cross(Ns, Tg));            // (across it, the way f falls)
      // (it isn't quite straight: a fine waviness along it breaks its shine into glints, which come and
      // go as the light and the eye move)
      float wa = uWireS.x * wWob.z * 2.0 * (noise(vec2(wWob.x, wWob.y * 57.0 + 3.0)) - 0.5);
      vec3 Tq = Tg * cos(wa) + Bg * sin(wa);
      float wx = clamp(wd / max(whw, 1e-3), -1.0, 1.0);
      float rim = smoothstep(0.45, 1.0, abs(wx));
      float core = 1.0 - smoothstep(uWireE.x, uWireE.x + uWireE.y, abs(wx));
      vec3 Ve = normalize(uCamPos - gP);
      vec2 abw = mix(vec2(-0.004, -0.018), tOK.yz * uWireE.w, cw);
      vec3 wire = okToRgb(vec3((uWireM.x + uWireE.z * cw) * (1.0 - 0.45 * rim), abw));
      // (coloured metal: the print's own colour where it lies, deeper and richer, so it shows on the
      // plaster; the air's warmth still bleeding into it)
      vec2 inkAB = mix(filmInk.yz * 1.5, tOK.yz * uWireE.w * 1.2, 0.45 * cw);
      float inkL = clamp(filmInk.x - 0.14, 0.36, 0.6);
      wire = mix(wire, clamp(okToRgb(vec3(inkL * (1.0 - 0.3 * rim), inkAB)), 0.0, 1.0), uWireM.w);
      vec3 Hw = normalize(uFilmL + Ve);
      float th = dot(Tq, Hw);
      float kw = sqrt(max(0.0, 1.0 - th * th));      // (how square across the light it runs)
      float lit = smoothstep(0.0, 0.25, dot(Ns, Hw));
      // (its sheen in the metal's own colour, as coloured metal's is; the glint at its heart white)
      float sheenK = pow(kw, uWireM.z) * uWireM.y * lit * core;
      float glintK = (pow(kw, uWire.y) * 1.4 * lit * smoothstep(0.3, 0.8, wTaper) + 0.9 * wHead) * core;   // (its tips too fine to glint)
      // (light running down it, quicker than it flows, as along a polished wire turned in the hand)
      float run = 0.5 + 0.5 * cos(6.2832 * (uWireR.y * (fAlong - uWindL.w * uWireR.z) + 7.0 * wWob.y));
      float runK = clamp(uWireR.x * pow(run, uWireR.w) * (0.4 + 0.6 * lit) * smoothstep(0.3, 0.8, wTaper), 0.0, 1.0);
      vec3 sheenC = mix(vec3(0.86, 0.88, 0.92), okToRgb(vec3(0.8, tOK.yz * 0.7)), cw);
      sheenC = mix(sheenC, clamp(okToRgb(vec3(0.86, inkAB * 0.75)), 0.0, 1.0), uWireM.w);
      wire = 1.0 - (1.0 - wire) * (1.0 - clamp(sheenK, 0.0, 1.0) * sheenC);
      wire = 1.0 - (1.0 - wire) * (1.0 - clamp(glintK, 0.0, 1.0));
      // (the running light across the whole wire: its colour brightening to white at its heart)
      wire = mix(wire, mix(sheenC, vec3(1.0), core), runK * (1.0 - 0.6 * rim));
      float sB = dot(uPlasterL, Bg);
      float sl = whw * clamp(2.2 * abs(sB) / max(uPlasterL.z, 0.15), 0.0, 3.0);
      float u = (sB > 0.0 ? 1.0 : -1.0) * wd;
      float shadow = (1.0 - smoothstep(whw + 0.35 * sl, whw + sl + 0.75 * uDpr, u)) * step(0.0, u) * uWire.z;
      float cov = clamp(min(whw + 0.5 - abs(wd), 2.0 * whw), 0.0, 1.0);   // (a tip finer than a pixel covers only its share)
      col *= 1.0 - shadow * wv;
      col = mix(col, wire, cov * wv);
    }
    col = mix(col, cC, cA);
    vec3 sideC = filmLin2s(filmSide());
    // close in, the ground beyond the eye's mark falls away into the room's dark, as a model's does
    // under a lamp close over it
    float dk = uDepth.z * smoothstep(uDepth.x, uDepth.y, gDist / max(uFocus.x, 1e-3));
    vec3 room = vec3(0.078, 0.078, 0.086);
    col = mix(col, room, dk);
    sideC = mix(sideC, room, dk);
    float cover = filmCover();
    col = gKind == 2 ? sideC : col;
    outColor = vec4(col * cover, cover);
  } else {
    col = youMark(col, fuv0, pxF, Ty, base, tone, Hh);
    outColor = vec4(col, 1.0);
  }`,
  ],
]

function patched() {
  let src = STRANDS
  for (const [at, to] of PATCHES) {
    const n = src.split(at).length - 1
    if (n !== 1) throw new Error(`film/story.js: the print's shader has “${at.trim().slice(0, 60)}” ${n} times, not once (shaders.js has changed: move the patch)`)
    src = src.replace(at, () => to)
  }
  return src
}
export const FILM_STRANDS = patched()

/** compile the film's strands into an engine, in place of the print's own (Engine.program, with its source) */
function useFilmProgram(eng) {
  const gl = eng.gl
  const make = (type, src) => {
    const s = gl.createShader(type)
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s)
      const lines = src.split('\n')
      const m = /ERROR: \d+:(\d+)/.exec(log || '')
      throw new Error(`film strands: ${log}${m ? `\n  at: ${lines[Number(m[1]) - 1]}` : ''}`)
    }
    return s
  }
  const p = gl.createProgram()
  gl.attachShader(p, make(gl.VERTEX_SHADER, VERT))
  gl.attachShader(p, make(gl.FRAGMENT_SHADER, FILM_STRANDS))
  gl.bindAttribLocation(p, 0, 'aPos')
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`film strands: ${gl.getProgramInfoLog(p)}`)
  const uniforms = {}
  const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS)
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(p, i)
    uniforms[info.name.replace(/\[0\]$/, '')] = { loc: gl.getUniformLocation(p, info.name), type: info.type, size: info.size }
  }
  eng.programs.strands = { p, uniforms }
  return eng.programs.strands
}

// --- the eye: looking at T from el above the ground, from the heading hd (0: looking north), d away ---
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export function eyeOf({ T, el, hd, d, fov }, aspect) {
  const ce = Math.cos(el)
  const se = Math.sin(el)
  const ch = Math.cos(hd)
  const sh = Math.sin(hd)
  const fwd = [ce * sh, ce * ch, -se]
  const pos = sub(T, fwd.map((c) => c * d))
  const right = [ch, -sh, 0]
  const up = cross(right, fwd)
  const t = Math.tan(fov / 2)
  return { pos, fwd, right, up, tan: [t * aspect, t] }
}
/** the heading that has a way (east, north) run left to right across the screen */
export const headingAcross = (w) => Math.atan2(-w[1], w[0])

const lin = (hex) => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const v = c / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
}
// the levels' plaster (app/Levels.jsx THEMES.dark)
// (its shade a little lighter than theirs, so a slope away from the light stays plaster, not a stain)
const PLASTER = { lit: '#F4F4F4', shade: '#66696F', line: '#2B2E35' }
const RAD = Math.PI / 180
const mix = (a, b, k) => a + (b - a) * k

/**
 * The story's own engine, on its canvas. d: the print's design (with its snap); scene; art: the
 * levels' art for it (its ground and its light). → { draw(state, { width, height, dpr }) }
 */
export function makeStory(eng, d, scene, art) {
  const gl = eng.gl
  const prog = useFilmProgram(eng)
  const g = art.ground
  eng.texture('uGT', g.tex.w, g.tex.h, g.tex.data, 1)
  // the strands' field with the hills' push taken out: the wind's own lines
  const flat = paramsFor({ ...d, ground: 0 }, scene, { width: 8, height: 8, dpr: 1 }).textures
  eng.texture('uSF0', flat.uSF.n, flat.uSF.n, flat.uSF.data, 4)
  eng.texture('uSD0', flat.uSD.n, flat.uSD.n, flat.uSD.data, 4)
  const windEarly = [Math.cos(scene.fields.windDir), Math.sin(scene.fields.windDir)]
  // (how fast its stream lines' value grows across the wind, a field unit: so the clouds, carried in its
  // frame, keep their shapes until the hills push them)
  const flowK = (() => {
    // (its middling slope over the print: the wind's own stream lines aren't quite even)
    const n = flat.uSF.n
    const D = flat.uSF.data
    const r = (i, j) => D[(j * n + i) * 4]
    const g = []
    const lo = Math.floor(n * 0.2)
    const hi = Math.ceil(n * 0.8)
    for (let j = lo; j < hi; j += 2)
      for (let i = lo; i < hi; i += 2) {
        const dx = ((r(i + 1, j) - r(i - 1, j)) * n) / 2
        const dy = ((r(i, j + 1) - r(i, j - 1)) * n) / 2
        g.push(Math.hypot(dx, dy))
      }
    g.sort((p, q) => p - q)
    const k = Math.max(g[g.length >> 1] || 1, 1e-3)
    // (which way it grows across the wind, and its value at the middle)
    const i = n >> 1
    const way = Math.sign((r(i + 2, i) - r(i - 2, i)) * -windEarly[1] + (r(i, i + 2) - r(i, i - 2)) * windEarly[0]) || 1
    const mid = D[(i * n + i) * 4]
    return [k * way, mid]
  })()
  // how much warmer or colder the air the wind brings is, across the print (the tint's |D.g|): its
  // spread, so the wind's lines can show it at a strength that reads
  const sd = paramsFor(d, scene, { width: 8, height: 8, dpr: 1 }).textures.uSD.data
  const ad = []
  for (let i = 1; i < sd.length; i += 4) ad.push(Math.abs(sd[i]))
  ad.sort((p, q) => p - q)
  const at = (k) => ad[Math.min(ad.length - 1, Math.floor(k * (ad.length - 1)))]
  const advect = { p25: at(0.25), p50: at(0.5), p75: at(0.75), p90: at(0.9), max: at(1) }
  const fields = scene.fields
  const L = art.light3
  const alt = Math.max(14, Math.min(58, L.alt)) * RAD
  const az = L.az * RAD
  const plasterL = [Math.sin(az) * Math.cos(alt), Math.cos(az) * Math.cos(alt), Math.sin(alt)]
  const wind = [Math.cos(fields.windDir), Math.sin(fields.windDir)]
  const U = prog.uniforms
  const set = (name, v) => {
    const u = U[name]
    if (!u) return
    if (u.type === gl.INT) gl.uniform1i(u.loc, v)
    else if (u.type === gl.FLOAT) gl.uniform1f(u.loc, v)
    else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.loc, v)
    else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.loc, v)
    else if (u.type === gl.FLOAT_VEC4) gl.uniform4fv(u.loc, v)
  }
  const fixed = () => {
    set('uFilm', 1)
    set('uTall', g.tall)
    set('uGTn', [g.tex.w, g.tex.h])
    set('uGM', [g.lo, g.hi - g.lo, g.step, 1.4])
    set('uLitC', lin(PLASTER.lit))
    set('uShadeC', lin(PLASTER.shade))
    set('uLineC', lin(PLASTER.line))
  }
  const speedMid = (fields.speed && fields.speed.mid) || 5
  const WHOLE = { x: 0.5, y: 0.5, zoom: 1 }

  /** draw the story at a state (script.js storyAt) into the engine's canvas */
  function draw(s, { width, height, dpr }) {
    const e = eyeOf(s.cam, width / height)
    gl.useProgram(prog.p)
    fixed()
    set('uCamPos', e.pos)
    set('uCamRight', e.right)
    set('uCamUp', e.up)
    set('uCamFwd', e.fwd)
    set('uCamTan', e.tan)
    set('uRise', s.rise)
    set('uBase', s.base)
    set('uBend', s.bend)
    set('uWindL', [s.wind, s.windApart, speedMid, s.flow])
    set('uWindIn', s.windIn)
    set('uForm', s.form)
    set('uChromaH', s.chroma)
    set('uTintF', s.tint)
    set('uWire', s.wire)
    set('uWireM', s.wireM)
    set('uWireE', s.wireE)
    set('uFilmL', s.light)
    set('uPlasterL', s.plasterL)
    set('uReliefL', s.reliefL)
    set('uWireS', s.wireS)
    set('uWireR', s.wireR)
    set('uFlash', s.flash)
    set('uEye', s.eye)
    set('uFocus', s.focus)
    set('uMarkA', s.mark)
    set('uShadeA', s.shade)
    set('uSheetA', s.sheet)
    set('uFineCap', s.fine)
    set('uCloud', s.cloud)
    set('uCloudK', [s.cloudK[0], s.cloudK[1], s.cloudK[2], flowK[0]])
    set('uCloudF', [flowK[1], s.cloudK[3]])
    set('uCloudS', s.cloudS)
    set('uWindW', wind)
    set('uDepth', s.depth)
    // (the strands' shine, lifted through the story, the print's own by the time it lands)
    const k = s.shine.k
    const lifted = k > 0 ? { ...d, sheen: mix(d.sheen ?? 0.6, s.shine.sheen, k), polish: mix(d.polish ?? 0.7, s.shine.polish, k), glints: mix(d.glints ?? 0.5, s.shine.glints, k) } : d
    return eng.draw(lifted, scene, { width, height, dpr, view: WHOLE, tilt: [0, 0] })
  }
  // the light the print's strands shine with (its sheen's: lightUniforms holds it 4–40° up)
  const sun = lightUniforms(lightFor(d)).uLight
  return { draw, wind, plasterL, sun, ground: g, speedMid, advect, flowK }
}
