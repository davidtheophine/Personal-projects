// The paper itself: one runtime shader that builds a sheet's surface the way paper is made —
// its formation (the cloudy unevenness of the pulp), individual fibres, specks, the tooth of
// its felt, laid and chain lines or a linen emboss, a deckled edge on handmade sheets — then
// sticks the stamp on, prints the ink into it, and lights the lot.
//
// Only finishes that paper really comes in: uncoated (matte), silk, gloss, metallic (mica
// coated) and pearlescent. Any paper takes any finish, colour and ink.
//
// Children:
//   ink    the text and postmarks (premultiplied), printed INTO the paper by the ink style
//   decal  things stuck ON the paper (stamps, seals, tape), composited over it
//   geom   the sheet's large-scale light from its folds (red channel), multiplied in last
//   emboss a blind emboss or deboss (alpha = height, softened like a die's edge)
//   pen    what's written by hand (premultiplied): it soaks into the paper like ink, but it's
//          never pressed, foiled or typed, whatever the print did
// A stamp is its own small piece of paper: its whole design is the ink layer, and with
// maskByInk the piece takes that layer's shape (perforations and all).
// Coordinates are paper points. `sheetMap` maps a draw's own y to the sheet's v, so the
// outside of a folded card and the back of the open sheet share one surface; `sheetSize`
// places the sheet's real edges (for the deckle).
//
// The uniforms are declared from UNIFORMS, so the shader and the packer can never disagree
// about their order (look.test.mjs compiles it and checks the count).

export const UNIFORMS = [
  ['sheetMap', 2], // v = sheetMap.y + sheetMap.x · y
  ['seed', 1],
  ['shade', 1], // overall brightness
  ['tilt', 1], // the piece's heading, radians: moves sheen and glints as a card turns
  ['sheetSize', 2], // (W, L)
  ['paperA', 3], // base colour
  ['paperB', 3], // formation and fibre colour
  ['fleckC', 3], // speck colour
  ['grain', 1], // fine tonal grain
  ['tooth', 1], // relief of the surface
  ['toothScale', 1], // pt: how coarse the tooth is
  ['formation', 1], // cloudiness of the pulp
  ['fibres', 1], // how many fibres show
  ['fibreLen', 1], // pt
  ['fibreAngle', 1], // radians
  ['fibreAlign', 1], // 0 every way … 1 all along fibreAngle
  ['fibreLight', 1], // −1 darker than the sheet … 1 lighter
  ['laid', 1],
  ['laidGap', 1], // pt
  ['chain', 1],
  ['flecks', 1],
  ['linen', 1],
  ['deckle', 1], // torn, feathered edges on the sheet's outer sides
  ['relief', 1],
  ['lightDir', 3],
  ['finish', 1], // 0 uncoated, 1 silk, 2 gloss, 3 metallic, 4 pearl
  ['sheen', 1],
  ['rough', 1],
  ['sparkle', 1], // mica flakes catching the light
  ['metalC', 3], // metallic coating's colour
  ['inkMode', 1], // 0 print, 1 letterpress, 2 foil, 3 blind emboss, 4 typewriter
  ['inkBleed', 1],
  ['deboss', 1],
  ['foilC', 3],
  ['reliefDepth', 1], // the relief layer: + embossed (raised), − debossed (pressed in)
  ['foxing', 1], // brown age spots
  ['foxC', 3],
  ['opacity', 1], // 1 opaque stock … ~0.5 glassine
  ['crinkle', 1], // glassine's soft creases
  ['inkFade', 1], // 0 fresh … ink that has faded with age
  ['maskByInk', 1], // 1: the piece is the ink layer's shape (a stamp: its paper, perforations and all)
  ['falloff', 1], // how much brighter the side toward the light is than the far side (0 even)
  ['reliefDie', 1], // 1: the relief layer is a die's (flat-topped, crisp-shouldered); 0: its alpha is the height
  ['pillow', 1], // pt the piece bulges where it wraps round what's inside it (an envelope round its letter)
  ['aniso', 1], // pt of the piece one screen pixel spans down it, seen edge-on (0: seen square on)
]

const decl = UNIFORMS.map(([n, k]) => `uniform ${k === 1 ? 'float' : `float${k}`} ${n};`).join('\n')

export const MATERIAL_SKSL = `
uniform shader ink;
uniform shader decal;
uniform shader geom;
uniform shader emboss;
uniform shader pen;
${decl}

// --- noise (hash without sine, quintic gradient noise, rotated fbm)
float hash21(float2 p) {
  float3 p3 = fract(float3(p.x, p.y, p.x) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float2 hash22(float2 p) {
  float3 p3 = fract(float3(p.x, p.y, p.x) * float3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
float gnoise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  float2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float va = dot(hash22(i) * 2.0 - 1.0, f);
  float vb = dot(hash22(i + float2(1.0, 0.0)) * 2.0 - 1.0, f - float2(1.0, 0.0));
  float vc = dot(hash22(i + float2(0.0, 1.0)) * 2.0 - 1.0, f - float2(0.0, 1.0));
  float vd = dot(hash22(i + float2(1.0, 1.0)) * 2.0 - 1.0, f - float2(1.0, 1.0));
  return 1.4 * mix(mix(va, vb, u.x), mix(vc, vd, u.x), u.y);
}
float fbm(float2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int k = 0; k < 5; k++) {
    s += a * gnoise(p);
    p = float2(1.6 * p.x - 1.2 * p.y, 1.2 * p.x + 1.6 * p.y) + float2(7.3, 2.9);
    a *= 0.5;
  }
  return s;
}

// --- fibres: one curved strand per (lucky) cell, found in the 3×3 cells around p
float fibreLayer(float2 q, float len, float width, float density, float spread, float s) {
  float cell = max(0.6, len * 0.75);
  float2 g = q / cell;
  float2 id = floor(g);
  float acc = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      float2 c = id + float2(float(i), float(j));
      if (hash21(c + s + 9.9) > density) continue;
      float2 o = c + hash22(c + s);
      float a = fibreAngle + (hash21(c + s + 3.7) - 0.5) * 3.14159 * spread;
      float2 dir = float2(cos(a), sin(a));
      float2 nrm = float2(-dir.y, dir.x);
      float hl = 0.5 * len / cell * (0.6 + 0.8 * hash21(c + s + 1.9));
      float2 d = g - o;
      float along = dot(d, dir);
      float t = clamp(along, -hl, hl);
      float bend = (hash21(c + s + 8.1) - 0.5) * 0.6 * hl;
      float across = dot(d, nrm) - bend * (1.0 - (t * t) / (hl * hl));
      float gap = along - t;
      float dist = sqrt(gap * gap + across * across) * cell;
      float w = width * (0.6 + 0.8 * hash21(c + s + 4.4));
      float line = 1.0 - smoothstep(w * 0.35, w, dist);
      float ends = 1.0 - smoothstep(0.62 * hl, hl, abs(t));
      acc = max(acc, line * ends * (0.45 + 0.55 * hash21(c + s + 6.6)));
    }
  }
  return acc;
}

// --- specks: small irregular inclusions (grow > 1: the same specks, larger and softer)
float specks(float2 q, float cell, float density, float s, float grow) {
  float2 g = q / cell;
  float2 id = floor(g);
  float acc = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      float2 c = id + float2(float(i), float(j));
      if (hash21(c + s) > density) continue;
      float2 o = c + hash22(c + s + 2.3);
      float r = (0.06 + 0.16 * hash21(c + s + 5.1)) * grow;
      float2 d = g - o;
      d.x *= 1.0 + 1.2 * hash21(c + s + 7.0);
      acc = max(acc, 1.0 - smoothstep(r * (0.55 / grow), r, length(d)));
    }
  }
  return acc;
}

// --- the surface's height, from the tooth, the laid ribs, the weave and raised fibres
float heightAt(float2 q, float fib) {
  float sc = max(0.3, toothScale);
  float t = fbm(q / sc + seed * 13.0);
  // coarse papers (watercolour) have craters and hills rather than fine grit
  float crater = 1.0 - abs(fbm(q / (sc * 2.2) + seed * 5.0 + 3.0));
  float h = tooth * (0.55 * t + 0.45 * smoothstep(0.0, 1.0, sc / 2.2) * (crater - 0.5));
  float wav = 0.25 * gnoise(q * 0.05 + seed);
  h += laid * 0.22 * (0.5 + 0.5 * cos(6.2832 * (q.y + wav) / max(0.4, laidGap)));
  float cx = fract(q.x / 25.0 + 0.05 * gnoise(q * 0.02)) - 0.5;
  h += chain * 0.35 * exp(-cx * cx * 2200.0);
  float wx = 0.5 + 0.5 * sin(q.x * 2.4 + 1.6 * gnoise(q * 0.25 + 1.0));
  float wy = 0.5 + 0.5 * sin(q.y * 2.4 + 1.6 * gnoise(q * 0.25 + 7.0));
  h += linen * 0.28 * (wx * wy + 0.25 * gnoise(q * 1.1));
  h += 0.18 * fib;
  if (crinkle > 0.0) {
    // glassine's creases: long soft ridges where the sheet was once bent, a few finer ones
    float2 cw = q + 14.0 * float2(gnoise(q * 0.011 + seed), gnoise(q * 0.011 + seed + 3.0));
    float r1 = 1.0 - smoothstep(0.0, 0.16, abs(gnoise(cw * 0.016 + seed * 2.0)));
    float r2 = 1.0 - smoothstep(0.0, 0.1, abs(gnoise(cw * 0.042 + seed * 3.0 + 7.0)));
    h += crinkle * (0.9 * r1 + 0.35 * r2 * (0.5 + 0.5 * gnoise(q * 0.03 + 2.0)));
  }
  return h;
}

// a die's shoulder: flat on top, flat at the floor, a short rounded slope between
float die(float a) {
  return smoothstep(0.12, 0.88, a);
}

half4 main(float2 p) {
  // a stamp's paper is only where its design is: nothing to do outside it
  float shapeA = 1.0;
  if (maskByInk > 0.5) {
    shapeA = float(ink.eval(p).a);
    if (shapeA < 0.002) return half4(0.0);
  }
  float2 q = float2(p.x, sheetMap.y + sheetMap.x * p.y);

  // --- formation: the pulp lies unevenly, in soft clouds
  float2 warp = float2(fbm(q * 0.028 + seed), fbm(q * 0.028 + seed + 5.2));
  float form = fbm(q * 0.055 + 2.2 * warp);
  float3 col = mix(paperA, paperB, clamp(formation * (0.5 + 0.75 * form), 0.0, 1.0));
  col *= 1.0 + grain * 0.055 * gnoise(q * 3.3 + seed * 3.0);

  // --- fibres: lighter and darker strands, and a finer short layer
  float fl = clamp(fibreLight, -1.0, 1.0);
  float spread = 1.0 - clamp(fibreAlign, 0.0, 1.0);
  float light = fibreLayer(q, fibreLen, 0.26, 0.55, spread, seed * 3.1);
  float dark = fibreLayer(q, fibreLen * 0.8, 0.22, 0.5, spread, seed * 5.7 + 31.0);
  float fine = fibreLayer(q, max(0.6, fibreLen * 0.35), 0.14, 0.6, 1.0, seed * 2.3 + 57.0);
  float fib = clamp(fibres, 0.0, 1.2);
  col = mix(col, mix(col, float3(1.0), 0.55), fib * light * (0.5 + 0.5 * fl));
  col = mix(col, paperB * 0.72, fib * dark * (0.5 - 0.5 * fl));
  col = mix(col, mix(col, paperB * 0.85, 0.5), fib * 0.6 * fine);

  // --- specks
  float sp = specks(q, 3.2, flecks * 0.09, seed * 9.0 + 1.0, 1.0);
  col = mix(col, fleckC, 0.85 * sp);
  if (foxing > 0.0) {
    // age: the sheet yellows in from its exposed edges, soft tide-mark blooms, and foxing's
    // rust spots, which come in clusters with a faint halo
    float edgeD = min(min(q.x, sheetSize.x - q.x), min(q.y, sheetSize.y - q.y));
    float tone = 1.0 - smoothstep(0.0, 10.0 + 9.0 * (0.5 + 0.5 * fbm(q * 0.06 + seed * 2.0)), edgeD);
    float field = fbm(q * 0.022 + seed * 3.0 + 9.0);
    float bloom = smoothstep(0.05, 0.55, field) * (0.65 + 0.35 * fbm(q * 0.3 + 2.0));
    float ring = (1.0 - smoothstep(0.0, 0.03, abs(field - 0.3))) * 0.5;
    float cluster = 0.25 + 1.5 * smoothstep(-0.1, 0.45, fbm(q * 0.045 + seed * 6.0 + 1.0));
    float spot = specks(q, 6.0, foxing * 0.16, seed * 4.0 + 77.0, 1.0) * min(1.0, cluster);
    float halo = specks(q, 6.0, foxing * 0.16, seed * 4.0 + 77.0, 2.8) * min(1.0, cluster);
    float spotS = specks(q * 1.7, 6.0, foxing * 0.1, seed * 4.0 + 31.0, 1.0) * min(1.0, cluster);
    col = mix(col, foxC * 1.06, clamp(foxing * (0.42 * tone + 0.3 * bloom + 0.18 * ring + 0.22 * halo), 0.0, 0.7));
    col = mix(col, foxC * 0.78, clamp(foxing * (0.85 * spot + 0.6 * spotS), 0.0, 0.9));
  }

  // --- relief: the paper's own surface (tooth, laid lines, weave, raised fibres), as slopes
  float fh = fib * max(light, dark);
  float e = 0.45;
  float h0 = heightAt(q, fh);
  float tx = 2.0 * (heightAt(q + float2(e, 0.0), fh) - h0);
  float ty = 2.0 * (heightAt(q + float2(0.0, e), fh) - h0);
  float3 Lw = normalize(lightDir);
  float ct = cos(tilt);
  float stl = sin(tilt);
  float3 L = float3(Lw.x, Lw.y * ct + Lw.z * stl, -Lw.y * stl + Lw.z * ct);
  // turned away from the light, the face is lit only by the room: its relief fades
  float direct = smoothstep(-0.05, 0.3, L.z);
  L = normalize(float3(L.xy, max(L.z, 0.06)));
  float lxy = max(0.001, length(L.xy));
  float2 Lxy = L.xy / lxy;
  // how far a wall's shadow falls, per pt of its height (the light's cotangent)
  float reach = lxy / max(0.08, L.z);

  // --- pressed into it or raised out of it. A die's emboss or deboss (the relief layer: a
  // monogram, the sheet's handle) and the impression a letterpress plate or a foil die leaves
  // (the ink layer) are each a height with a die's shoulder: flat on top, flat at the floor, a
  // short rounded slope between. Its slopes turn toward or away from the light; the wall nearest
  // the light shades the floor of a dent, and a rise shades the paper just beyond it; and where
  // the die bears, the paper's own tooth is pressed a little flatter. One light for all of it.
  float sx = 0.0;
  float sy = 0.0;
  float flatter = 0.0;
  float occl = 0.0;
  float tone = 0.0;
  float dd = 0.3; // pt: half the span the slopes are measured over
  if (reliefDepth != 0.0) {
    if (reliefDie > 0.5) {
      float a0 = die(float(emboss.eval(p).a));
      float gx = die(float(emboss.eval(p + float2(dd, 0.0)).a)) - die(float(emboss.eval(p - float2(dd, 0.0)).a));
      float gy = die(float(emboss.eval(p + float2(0.0, dd)).a)) - die(float(emboss.eval(p - float2(0.0, dd)).a));
      float hp = 0.36 * reliefDepth; // pt it stands up (pressed in: below 0)
      sx += hp * gx / (2.0 * dd);
      sy += hp * gy / (2.0 * dd);
      float len = abs(hp) * reach;
      float t1 = die(float(emboss.eval(p + Lxy * (0.5 * len + 0.1)).a));
      float t2 = die(float(emboss.eval(p + Lxy * (len + 0.2)).a));
      float toward = 0.5 * (t1 + t2);
      occl = max(occl, hp > 0.0 ? toward - a0 : a0 - toward);
      flatter = max(flatter, 0.45 * a0);
      // a dent's floor is pressed fibres: a hair darker
      if (hp < 0.0) tone -= 0.015 * a0;
    } else {
      // a stamp's print: its relief is how dark the print is, just as it is
      float r0 = float(emboss.eval(p).a);
      sx += 2.0 * reliefDepth * 2.4 * (float(emboss.eval(p + float2(e, 0.0)).a) - r0);
      sy += 2.0 * reliefDepth * 2.4 * (float(emboss.eval(p + float2(0.0, e)).a) - r0);
      tone += 0.045 * clamp(r0 * reliefDepth, -1.5, 1.5);
    }
  }

  // the ink, and the impression its plate or die leaves (letterpress and foil in, blind emboss out).
  // Seen edge-on, a pixel spans more of the piece down it than across: read the ink in a few taps
  // down it, so it stays sharp across where a mipmap would blur it both ways.
  half4 ik = ink.eval(p);
  if (aniso > 0.4) {
    float stepA = aniso * 0.25;
    ik = 0.2 * (ink.eval(p + float2(0.0, -2.0 * stepA)) + ink.eval(p + float2(0.0, -stepA)) + ik + ink.eval(p + float2(0.0, stepA)) + ink.eval(p + float2(0.0, 2.0 * stepA)));
  }
  float ia = float(ik.a);
  float press = 0.0;
  if (inkMode > 0.5 && inkMode < 1.5) press = -0.4;
  if (inkMode > 1.5 && inkMode < 2.5) press = -0.2;
  if (inkMode > 2.5 && inkMode < 3.5) press = 0.5;
  press *= deboss;
  if (press != 0.0) {
    float b0 = die(ia);
    float gx = die(float(ink.eval(p + float2(dd, 0.0)).a)) - die(float(ink.eval(p - float2(dd, 0.0)).a));
    float gy = die(float(ink.eval(p + float2(0.0, dd)).a)) - die(float(ink.eval(p - float2(0.0, dd)).a));
    sx += press * gx / (2.0 * dd);
    sy += press * gy / (2.0 * dd);
    float toward = die(float(ink.eval(p + Lxy * (abs(press) * reach + 0.15)).a));
    occl = max(occl, press > 0.0 ? toward - b0 : b0 - toward);
    flatter = max(flatter, 0.5 * b0);
  }
  if (pillow > 0.0) {
    // an envelope round its letter: flat over most of it, rolling over at its edges where the
    // paper turns round what's inside, so its edges catch the light on one side and fall into
    // shade on the other
    float2 r = clamp(2.0 * q / max(sheetSize, float2(1.0)) - 1.0, -1.0, 1.0);
    float2 ar = abs(r);
    float2 lift = 1.0 - pow(ar, float2(8.0));
    float2 roll = -8.0 * pow(ar, float2(7.0)) * sign(r) * 2.0 / max(sheetSize, float2(1.0));
    sx += pillow * roll.x * lift.y;
    sy += pillow * lift.x * roll.y;
  }
  float3 n = normalize(float3(-(tx * (1.0 - flatter) + sx), -(ty * (1.0 - flatter) + sy), 1.0));
  float3 V = float3(0.0, sin(tilt), cos(tilt));
  float3 H = normalize(L + V);
  // the light falls off a little across the piece, away from where it comes from
  float2 ctr = 0.5 * sheetSize;
  float fall = 1.0 + falloff * clamp(dot((q - ctr) / max(1.0, length(ctr)), Lxy), -1.0, 1.0);
  // paper is a little translucent, so its shadows stay soft
  float lit = (1.0 + 0.7 * relief * direct * (dot(n, L) - L.z)) * (1.0 + tone) * (1.0 - 0.2 * relief * direct * clamp(occl, 0.0, 1.0) * (1.0 - L.z)) * fall;
  float nh = max(0.0, dot(n, H));
  float shin = mix(5.0, 140.0, 1.0 - rough);
  float specW = 0.05;
  if (finish > 0.5) specW = 0.16;
  if (finish > 1.5) specW = 0.32;
  if (finish > 2.5) specW = 0.42;
  float spec = sheen * specW * pow(nh, shin);

  // --- finish: a mica coating tints and shimmers; pearl is white with a faint shift
  float3 base = col;
  if (finish > 2.5 && finish < 3.5) {
    base = mix(col, metalC * (0.86 + 0.12 * form), 0.82);
    spec += sheen * 0.22 * pow(nh, 8.0);
  } else if (finish > 3.5) {
    float sh = 0.5 + 0.5 * cos(6.2832 * (0.5 * dot(n, V) + 0.002 * (q.x + q.y) + 0.4 * tilt));
    base = col * mix(float3(1.0), float3(0.985, 0.97, 1.01) + 0.025 * sh, 0.9);
  }
  float3 surf = base * lit + spec;
  if (sparkle > 0.0) {
    float2 fg = q / 0.42;
    float2 fid = floor(fg);
    float2 fr = hash22(fid + seed * 4.0);
    float hasFlake = step(1.0 - 0.35 * sparkle, hash21(fid + seed * 2.0 + 11.0));
    float3 fn = normalize(float3((fr - 0.5) * 1.1, 1.0) + n * 0.4);
    float glint = pow(max(0.0, dot(reflect(-L, fn), V)), 260.0);
    float inside = 1.0 - smoothstep(0.18, 0.32, length(fract(fg) - 0.5));
    surf += sparkle * 0.9 * glint * hasFlake * inside;
  }
  col = surf;

  // --- things stuck on: composited over the paper, lit by the same relief, softly
  half4 dc = decal.eval(p);
  col = col * (1.0 - float(dc.a)) + float3(dc.rgb) * (1.0 + 0.45 * relief * (dot(n, L) - L.z));

  // --- the ink, printed INTO the paper, never laid over it. The ink layer arrives a touch
  // spread (layers.js INK_SPREAD); the printed edge is where that spread crosses a threshold
  // that wanders with the fibres, so an edge is ragged the way ink wicks, not cut like a vector.
  if (ia > 0.002) {
    float3 ic = float3(ik.rgb) / ia;
    float wander = 0.6 * gnoise(q * 2.3 + seed * 7.0) + 0.4 * gnoise(q * 6.1 + seed * 3.0 + 4.0);
    float th = 0.3 + 0.05 * wander;
    float cover = smoothstep(th - 0.1, th + 0.1, ia);
    if (inkMode > 1.5 && inkMode < 2.5) {
      // hot foil: a metal film laid into the paper by a heated die — flat, the paper's tooth
      // showing faintly through it, its edge crisp — and a mirror, so it's as bright as what it
      // reflects: a broad soft light up toward the lamp, a darker room elsewhere. Seen from a
      // camera a little way off, its sheen drifts gently across it, and moves as the piece turns.
      // the film bridges a rough tooth's hollows, so it shows less of it the rougher the stock
      float through = 0.22 / (1.0 + 4.0 * tooth);
      float3 fn = normalize(float3(-through * tx, -through * ty, 1.0));
      float3 Vp = normalize(float3((ctr - q) / 400.0 + float2(0.0, sin(tilt)), cos(tilt)));
      float3 R = reflect(-Vp, fn);
      float3 Lk = normalize(L + float3(0.0, 0.0, 0.9));
      float env = smoothstep(0.7, 1.0, dot(R, Lk));
      float glint = pow(max(0.0, dot(R, L)), 40.0);
      // a metal's darks are its own colour, deep; its lights run toward white
      float3 foil = foilC * (0.34 + 0.78 * env) + (0.3 * glint + 0.16 * env * env * env) * mix(foilC, float3(1.0), 0.55);
      col = mix(col, foil * fall, smoothstep(0.3, 0.46, ia));
    } else if (inkMode < 2.5 || inkMode > 3.5) {
      // the plate, ribbon or nib meets the paper's peaks: the deepest hollows of a rough tooth
      // stay bare (a letterpress plate's pressure inks most of them anyway)
      float hn = h0 / max(0.05, tooth);
      float press0 = (inkMode > 0.5 && inkMode < 1.5) ? 0.45 : 1.0;
      float bare = min(0.5, clamp(tooth * 2.4, 0.0, 1.0) * (0.15 + 0.6 * inkBleed) * press0 * smoothstep(0.1, 0.4, 0.18 * gnoise(q * 2.9 + seed * 5.0) - hn));
      // even smooth stock leaves the odd pinhole bare
      bare = max(bare, 0.6 * specks(q, 1.8, 0.035 * (0.4 + inkBleed), seed * 6.0 + 13.0, 1.0));
      // a film of ink never lays down evenly: a soft mottle, a little denser where the pulp is
      float mottle = 1.0 + 0.07 * fbm(q * 0.55 + seed * 11.0) + 0.04 * gnoise(q * 2.6 + seed * 4.0) + 0.04 * form;
      // and uncoated paper wicks it a hair's breadth out along the fibres, past its edge
      float fringe = 0.06 * (1.0 - 0.6 * clamp(sheen * 2.0, 0.0, 1.0)) * smoothstep(0.12, th, ia) * (0.55 + 0.45 * gnoise(q * 4.7 + seed * 2.0));
      // no ink is a perfect black: some of the lit paper always shows through the film
      float solid = inkMode > 3.5 ? 0.84 : (inkMode > 0.5 && inkMode < 1.5 ? 0.95 : 0.9);
      float density = max(cover * (1.0 - clamp(bare, 0.0, 0.85)) * mottle, fringe) * solid * (1.0 - clamp(inkFade, 0.0, 0.9));
      if (inkMode > 3.5) density *= 0.72 + 0.28 * (0.5 + 0.5 * gnoise(q * 1.15 + seed * 2.0));
      density = clamp(density, 0.0, 1.0);
      col = mix(col, col * ic, density);
      // a film of ink is a hair glossier than bare uncoated paper
      col += density * 0.05 * (1.0 - clamp(sheen * 2.5, 0.0, 1.0)) * pow(nh, 18.0);
    }
  }

  // --- the pen: a nib's ink soaks along its stroke, a touch denser where it slowed and pooled
  half4 pk = pen.eval(p);
  float pa = float(pk.a);
  if (pa > 0.002) {
    float3 pc = float3(pk.rgb) / pa;
    float pth = 0.3 + 0.08 * gnoise(q * 2.7 + seed * 3.0);
    float pd = smoothstep(pth - 0.12, pth + 0.12, pa) * (0.9 + 0.12 * fbm(q * 0.9 + seed * 5.0));
    col = mix(col, col * pc, clamp(pd * 0.94, 0.0, 1.0));
  }

  col *= float(geom.eval(p).r) * shade;
  // and a highlight never blows out: past 0.86 the paper rolls off toward white rather than
  // clipping, so a white stock turned to the lamp stays paper instead of a glare
  col = min(col, float3(0.86) + 0.14 * (1.0 - exp(-(max(col, float3(0.86)) - 0.86) / 0.14)));

  // --- the deckle: handmade sheets feather out at their outer edges
  float alpha = 1.0;
  if (deckle > 0.0) {
    float edge = min(min(q.x, sheetSize.x - q.x), min(q.y, sheetSize.y - q.y));
    float rag = deckle * (1.1 + 1.4 * (0.5 + 0.5 * fbm(q * 0.45 + seed * 7.0)));
    alpha = smoothstep(rag - 0.35, rag + 0.55, edge);
    col = mix(col, col * 1.02 + 0.02, (1.0 - smoothstep(rag, rag + 2.0, edge)) * deckle);
  }
  if (opacity < 0.995) {
    // translucent stock lets light through unevenly, and the unevenness is the paper's own: more
    // between the pulp's clouds, less in them, and less again along a fibre or a crease, which
    // scatter it. So what shows through is mottled by the sheet's texture (and blurred by it: the
    // drawing frosts what lies under it, envelope.js frost), never seen as through a clear film.
    // On average it lets through just 1 − opacity. Its soft clouds and a finer mottle, both gentle:
    // seen against the dark, a sheet's look-through is milky and even, never marbled.
    float fine = fbm(q * 0.21 + seed * 4.0 + 17.0);
    float clouds = clamp(1.0 - formation * (1.1 * form + 1.3 * fine), 0.45, 1.55);
    float through = (1.0 - opacity) * clouds * (1.0 - 0.45 * clamp(fh, 0.0, 1.0)) * (1.0 - 0.5 * crinkle * clamp(h0, 0.0, 1.0));
    // but a stamp stuck on it is its own opaque paper: it shows full strength, never through
    alpha *= mix(clamp(1.0 - through, 0.0, 1.0), 1.0, float(dc.a));
  }
  alpha *= shapeA;
  col = clamp(col, 0.0, 1.0);
  return half4(half3(col * alpha), alpha);
}
`

/** Where each uniform starts in the packed array. */
export const SLOT = {}
let at = 0
for (const [n, k] of UNIFORMS) {
  SLOT[n] = at
  at += k
}
export const UNIFORM_COUNT = at

export function compileMaterial(Skia) {
  const effect = Skia.RuntimeEffect.Make(MATERIAL_SKSL)
  if (!effect) throw new Error('paper material shader failed to compile')
  return effect
}

/** A packed uniform array for a direction's material values (direction.js), the per-draw
 *  slots (sheetMap, seed, shade, tilt) left neutral for withSlots to fill. */
export function packMaterial(look) {
  const out = new Array(UNIFORM_COUNT).fill(0)
  const put = (name, v) => {
    const s = SLOT[name]
    if (Array.isArray(v)) v.forEach((x, i) => (out[s + i] = x))
    else out[s] = v
  }
  for (const [name] of UNIFORMS) if (look[name] !== undefined) put(name, look[name])
  put('sheetMap', [1, 0])
  put('shade', 1)
  if (look.opacity === undefined) put('opacity', 1)
  return out
}

/** A copy of a packed array with the per-draw slots set. Runs on the UI thread too. */
export function withSlots(base, sheetScale, sheetOffset, seed, shade, tilt) {
  'worklet'
  const u = base.slice()
  u[0] = sheetScale
  u[1] = sheetOffset
  u[2] = seed
  u[3] = shade
  u[4] = tilt
  return u
}
