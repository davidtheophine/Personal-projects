// The water's edge, shared by the sim (which resets the sand under it) and the render (which
// draws it), so what you see is exactly what washes. Driven by the sea in wave.js: ONE body of
// water, its edge a row of points across the shore, each with its own position and speed. The
// edge is a smooth curve through them (Catmull-Rom, the same as Sea.sample in wave.js) with small
// lobes and cusps on top. There is only ever one edge.
//
// y grows toward the beach. `behind` = how far a point is behind the edge (> 0 = under water).

import { SEA_COLS } from '../wave.js'

export const SWASH = `
uniform vec4 u_shore[${SEA_COLS}];   // per point across the shore: y beyond the resting line (pt), speed (pt/s, + up the beach), freshness 0..1, carried shift (pt)
uniform vec4 u_shoreB[${SEA_COLS}];  // ...and how its edge looks, eased in time: draining 0..1, water lingering in hollows 0..1, lobe size, unused
uniform float u_shoreDx;   // pt between the points
uniform float u_seaY;      // resting shoreline (pt)
uniform float u_clock;     // wrapped seconds
uniform float u_lobeClock; // the edge's lobes drift on this clock (wrapped)
uniform vec4 u_waveP;      // lobe amplitude (pt), lobe spacing (pt), sheet depth (pt), rim width (pt)
uniform vec4 u_foamP;      // amount, lace size (pt), bubbles, unused

// small lobes along the edge meeting in cusps. They morph and slide slowly along the shore on
// their own clock, which runs faster while the sea is stirred (held, or washing), so the edge is
// never still.
float lobeShape(float x, float seed) {
  float S = u_waveP.y;
  float sx = seed * 0.618 + 0.37;
  float lc = u_lobeClock;
  float xw = x + lc * 6.0 + noise(vec2(x / (S * 1.7) + sx * 7.0, lc * 0.09 + sx), 21u) * S * 0.95
               + noise(vec2(x / (S * 0.6) + sx * 3.0, lc * 0.12 + 4.0), 24u) * S * 0.25;
  float k = xw / S + sx;
  float i = floor(k);
  float f = k - i;
  float a = 0.2 + 0.8 * hash1f(i + seed * 131.0, 22u);
  float lobe = sqrt(max(0.0, 1.0 - (2.0 * f - 1.0) * (2.0 * f - 1.0)));
  float soft = 0.25 + 0.5 * hash1f(i + seed * 131.0 + 7.0, 26u);
  lobe = mix(lobe, 0.5 - 0.5 * cos(f * 6.2831853), soft);
  float k2 = xw / (S * 0.37) + 3.1 + sx;
  float i2 = floor(k2);
  float f2 = k2 - i2;
  float a2 = hash1f(i2 + seed * 71.0, 29u);
  float lobe2 = sqrt(max(0.0, 1.0 - (2.0 * f2 - 1.0) * (2.0 * f2 - 1.0)));
  float shape = a * lobe * 0.8 + a2 * lobe2 * 0.2;
  float jitter = noise(vec2(x / 23.0, lc * 0.6 + sx), 23u) * 2.5;
  return u_waveP.x * (shape - 0.5) + jitter;
}

// the edge at one place: where it is, how fast it's moving, whether it's draining, how far it
// has carried its foam, how churned up it is, how thick the sheet behind it is, and how much
// water it leaves lingering in the hollows as it drains
struct Front { float y; float vel; float ebb; float drain; float shift; float energy; float sheet; float run; float hold; };

// a smooth curve through the points at x (Catmull-Rom)
vec4 catmull(vec4 p0, vec4 p1, vec4 p2, vec4 p3, float t) {
  return 0.5 * (2.0 * p1 + (p2 - p0) * t + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t * t
              + (3.0 * p1 - p0 - 3.0 * p2 + p3) * t * t * t);
}

Front shoreFront(float x) {
  float g = clamp(x / u_shoreDx, 0.0, float(${SEA_COLS - 1}));
  int i = min(int(floor(g)), ${SEA_COLS - 2});
  float t = g - float(i);
  int i0 = max(i - 1, 0);
  int i3 = min(i + 2, ${SEA_COLS - 1});
  vec4 s = catmull(u_shore[i0], u_shore[i], u_shore[i + 1], u_shore[i3], t);
  vec4 e = catmull(u_shoreB[i0], u_shoreB[i], u_shoreB[i + 1], u_shoreB[i3], t);
  float D = s.x;
  Front f;
  // its lobes are gentle at rest and grow in as the water comes up the beach
  float lobes = lobeShape(x, 0.0) * clamp(e.z, 0.25, 1.0);
  f.y = u_seaY + D + lobes + sin(u_clock * 0.8 + x * 0.004) * 1.5;
  f.vel = s.y;
  float onBeach = smoothstep(0.0, 30.0, D);
  // draining: running back down the sand (not the sea drawn back past the line)
  f.ebb = clamp(e.x, 0.0, 1.0);
  f.hold = clamp(e.y, 0.0, 1.0);
  float fresh = clamp(s.z, 0.0, 1.0);
  // the foam thins out on water that has sat on the sand a while; the sea's own edge (at the
  // resting line, or drawn back past it) always has its roll of foam
  f.drain = (1.0 - fresh) * onBeach;
  f.shift = s.w;
  f.energy = clamp(0.18 + abs(s.y) / 700.0 + 0.35 * fresh, 0.18, 1.0);
  f.sheet = mix(0.55, 1.0, smoothstep(0.0, 300.0, D));
  f.run = onBeach;
  return f;
}

// how far a point is behind an edge; ebbing water drains off the high spots first and lingers
// in the hollows (ripple troughs, grooves), and the draining edge frays
float behindOf(Front f, vec2 p, float lingers) { return f.y - p.y + f.hold * lingers; }

// the foam on one sheet of water: a layered edge (lip, clear gap, lacy band), patchy foam
// carried behind it, broken into streaks and dragged back in the backwash
float frontFoam(vec2 p, float behind, Front f, float rimW) {
  if (behind < -1.5) return 0.0;
  float b = max(behind, 0.0);
  float energy = f.energy;
  vec2 q = vec2(p.x, p.y - f.shift);
  float patchy = smoothstep(-0.25, 0.55, noise(q / vec2(130.0, 85.0), 25u) * 0.8 + noise(q / 38.0, 26u) * 0.45);
  float gapN = 0.5 + 0.5 * noise(vec2(p.x / 57.0, u_clock * 0.15), 32u);
  float gap = mix(4.0 + 22.0 * gapN, 1.5, energy);
  float bx = (b - gap - rimW * 0.45) / (rimW * 0.55);
  float band = exp(-bx * bx) + smoothfall(gap, gap + rimW * 0.4, b) * energy * 0.6;
  float rimBreak = smoothstep(0.15, 0.55, rimW / u_waveP.w);
  float rim = band * (0.4 + 0.6 * rimBreak) * (1.0 - 0.7 * f.drain);
  float near = exp(-b / (rimW * 3.0 + 30.0));
  float far = exp(-b / 900.0);
  float body = u_foamP.x * (0.15 + 0.85 * energy) * (0.45 * near * patchy + 1.0 * far * patchy);
  float streak = 0.5 + 0.8 * noise(vec2(p.x / 13.0, q.y / 90.0), 27u);
  body *= mix(1.0, clamp(streak, 0.0, 1.0), f.ebb);
  vec2 sq = vec2(p.x / 15.0, (p.y - f.shift * 0.5) / 130.0);
  float drag = smoothstep(0.25, 0.65, noise(sq, 38u) + 0.35 * noise(sq * 3.1, 39u));
  body += f.ebb * u_foamP.x * 0.35 * drag * exp(-b / 520.0) * smoothstep(30.0, 90.0, b);
  return clamp(rim * (0.55 + 0.35 * energy) + body, 0.0, 1.0) * smoothstep(-1.5, 0.5, behind);
}

// the foam roll along the edge isn't a uniform band: it thickens, thins and breaks along x
float rimWidthAt(float x) {
  float v = 0.6 + 0.45 * noise(vec2(x / 41.0, u_clock * 0.22), 30u) + 0.3 * noise(vec2(x / 12.0, u_clock * 0.5), 31u);
  return u_waveP.w * clamp(v, 0.15, 1.35);
}

struct Swash {
  float depth;      // water depth (pt)
  float behind;     // distance behind the edge (pt)
  float rim;        // 1 at the edge, fading behind it
  float rimW;       // local width of the foam roll (pt)
  float wetLine;    // the thin film of water creeping just ahead of the edge
  float flow;       // speed of the water here (pt/s, + downhill)
  float speed;      // how fast the edge is moving here (pt/s)
  float ebb;        // 0..1: the water here is draining back
  float drain;      // 0..1: how long since this water last ran up fresh (its foam thins)
  float shift;      // how far this water has carried things along (foam, ripples) (pt)
  float energy;     // how churned up it is (0 calm .. 1 breaking)
  float foam;       // foam density 0..1
  float sheetBehind;// behind the main sheet only, not the water racing ahead in grooves
  vec2 beadSlope;   // slope of the rounded bead of water along the edge
};

float sheetDepth(float b, Front f, float bead) {
  return u_waveP.z * f.sheet * (1.0 - exp(-b / 70.0)) + bead * (1.0 - 0.85 * f.ebb);
}

// groove = how deep the drawing is carved here (pt, >= 0)
Swash swash(vec2 p, float terrainH, float groove) {
  Swash s;
  float rimW = rimWidthAt(p.x);
  s.rimW = rimW;
  float hollow = clamp(-terrainH, -14.0, 30.0);
  float fray = noise(vec2(p.x / 26.0, u_clock * 0.2), 36u) * 24.0 + noise(vec2(p.x / 9.0, u_clock * 0.5), 37u) * 4.0;
  float lingers = hollow * 3.6 + fray;
  Front f = shoreFront(p.x);
  float sheet = behindOf(f, p, lingers);
  // a wave rushing in finds your drawing first: grooves are low, so water races ahead along them
  // (further the faster it's coming), filling the lines before the wave itself takes them
  float channel = smoothstep(1.5, 8.0, groove);
  float lead = channel * (1.0 - f.ebb) * smoothstep(40.0, 200.0, f.vel) * (22.0 + min(f.vel * 0.07, 170.0));
  float bp = sheet + lead;
  s.sheetBehind = sheet;
  s.behind = bp;

  // depth: the sheet (with its rounded bead at the edge), deepening out to sea, water in hollows
  float b = max(bp, 0.0);
  float bw = max(3.0, rimW * 0.35);
  float bxx = (bp - bw * 0.9) / bw;
  float bead = bw * 0.55 * exp(-bxx * bxx);
  float d = sheetDepth(b, f, bead);
  d += max(0.0, min(u_seaY, f.y) - p.y) * 1.1 + max(0.0, -terrainH) * 0.9;
  // a draining film thins to nothing at its edge as it soaks in; a fast-moving edge is
  // softened by its own motion (it's moving several pt per frame)
  float soft = 1.2 + 10.0 * f.ebb + min(abs(f.vel) * 0.004, 10.0);
  s.depth = bp > 0.0 ? d * smoothstep(0.0, soft, bp) : 0.0;
  s.rim = bp > 0.0 ? exp(-bp / rimW) : 0.0;
  s.wetLine = bp <= 0.0 ? exp(bp / 3.0) : 1.0;
  s.flow = f.vel * exp(-b / 240.0);
  s.speed = abs(f.vel);
  s.ebb = f.ebb;
  s.drain = f.drain;
  s.shift = f.shift;
  s.energy = f.energy;

  // foam: the edge's own, plus lines of foam on the sea further out
  float fm = frontFoam(p, bp, f, rimW);
  float off = max(0.0, f.y - p.y);
  vec2 q = vec2(p.x, p.y - f.shift);
  float patchy = smoothstep(-0.25, 0.55, noise(q / vec2(130.0, 85.0), 25u) * 0.8 + noise(q / 38.0, 26u) * 0.45);
  float lines = exp(-abs(fract((off + noise(vec2(p.x / 90.0, u_clock * 0.03), 28u) * 30.0) / 46.0) - 0.5) * 9.0);
  fm = max(fm, lines * u_foamP.x * 0.3 * smoothstep(40.0, 90.0, off) * patchy);
  // water running ahead along a groove is mostly clear, with just a bit of foam at its tip
  float aheadOnly = (bp > 0.0 && sheet <= 0.0) ? 1.0 : 0.0;
  s.foam = fm * mix(1.0, 0.3 * exp(-bp / 10.0), aheadOnly);

  // d(bead)/d(behind) times d(behind)/dp; d(behind)/dp = (fy'(x), -1). Only near the edge.
  s.beadSlope = vec2(0.0);
  if (bp > 0.0 && bp < bw * 4.0 && f.ebb < 0.99) {
    float dfy = (shoreFront(p.x + 1.0).y - shoreFront(p.x - 1.0).y) * 0.5;
    s.beadSlope = bead * (-2.0 * bxx / bw) * (1.0 - f.ebb) * vec2(dfy, -1.0);
  }
  return s;
}

float foamDensity(vec2 p, Swash w) { return w.foam; }
`
