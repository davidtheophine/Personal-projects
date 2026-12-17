// The shaders. Every line in a 2D print is a level line of one field f, drawn straight from
// fract(f) and its screen-space slope: hairlines at a constant width at every zoom, fading into an
// even tone where they crowd closer than a pixel (no moiré), and lit by their direction like fine
// strands (an anisotropic sheen from the real sun or moon).
//
// Coordinates: "art" coordinates run 0..1 across the print (y up). "Field" uv run 0..1 across the
// square of ground around the place (v up = north); its centre is the place.
//
// Apple's GPUs return garbage for smoothstep(a, b, x) with a > b: every smoothstep here has its
// edges in order.

export const VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`

const COMMON = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec2 uRes;        // device pixels
uniform vec3 uView;       // centre (art coords) and zoom
uniform float uDpr;       // device px per css px
uniform sampler2D uH;     // ground height, m
uniform vec2 uHn;         // its size in cells
uniform vec4 uHs;         // its low (2%), high (98%), min, max
uniform sampler2D uWind;  // u, v (m/s), stream function (m²/s), gusts (km/h)
uniform sampler2D uSky;   // temperature °C, cloud %, chance of rain %, rain mm
uniform sampler2D uWater; // current u, v (m/s), its stream function, wave height (0 on land)
uniform float uFn;        // the weather fields' size
uniform vec3 uLight;      // towards the light: x east, y north, z up
uniform vec3 uLightCol;   // its colour × strength
uniform vec2 uTilt;       // the viewer's tilt (the pointer)
uniform float uSheen;     // how much the lines catch the light
uniform float uSeed;
out vec4 outColor;

vec2 artCoord() { return uView.xy + (gl_FragCoord.xy / uRes - 0.5) / uView.z; }

// cubic B-spline weights: smooth (C2) everywhere, so level lines never kink at cell edges
vec4 bsw(float t) {
  float t2 = t * t, t3 = t2 * t;
  return vec4((1.0 - 3.0 * t + 3.0 * t2 - t3), (3.0 * t3 - 6.0 * t2 + 4.0), (-3.0 * t3 + 3.0 * t2 + 3.0 * t + 1.0), t3) / 6.0;
}
float bs1(sampler2D s, vec2 uv, vec2 size) {
  vec2 p = uv * size - 0.5;
  vec2 i = floor(p);
  vec2 t = p - i;
  vec4 wx = bsw(t.x), wy = bsw(t.y);
  ivec2 mx = ivec2(size) - 1;
  float acc = 0.0;
  for (int y = 0; y < 4; y++) {
    float row = 0.0;
    for (int x = 0; x < 4; x++) {
      ivec2 c = clamp(ivec2(i) + ivec2(x - 1, y - 1), ivec2(0), mx);
      row += texelFetch(s, c, 0).r * wx[x];
    }
    acc += row * wy[y];
  }
  return acc;
}
vec4 bs4(sampler2D s, vec2 uv, vec2 size) {
  vec2 p = uv * size - 0.5;
  vec2 i = floor(p);
  vec2 t = p - i;
  vec4 wx = bsw(t.x), wy = bsw(t.y);
  ivec2 mx = ivec2(size) - 1;
  vec4 acc = vec4(0.0);
  for (int y = 0; y < 4; y++) {
    vec4 row = vec4(0.0);
    for (int x = 0; x < 4; x++) {
      ivec2 c = clamp(ivec2(i) + ivec2(x - 1, y - 1), ivec2(0), mx);
      row += texelFetch(s, c, 0) * wx[x];
    }
    acc += row * wy[y];
  }
  return acc;
}

// the same, with its slope (per uv unit): for a field whose slope lights it
vec4 bsd(float t) {
  float t2 = t * t;
  return vec4(-0.5 * (1.0 - t) * (1.0 - t), 1.5 * t2 - 2.0 * t, -1.5 * t2 + t + 0.5, 0.5 * t2);
}
vec4 bs4d(sampler2D s, vec2 uv, vec2 size, out vec4 ddu, out vec4 ddv) {
  vec2 p = uv * size - 0.5;
  vec2 i = floor(p);
  vec2 t = p - i;
  vec4 wx = bsw(t.x), wy = bsw(t.y);
  vec4 dx = bsd(t.x), dy = bsd(t.y);
  ivec2 mx = ivec2(size) - 1;
  vec4 acc = vec4(0.0), au = vec4(0.0), av = vec4(0.0);
  for (int y = 0; y < 4; y++) {
    vec4 row = vec4(0.0), rowd = vec4(0.0);
    for (int x = 0; x < 4; x++) {
      ivec2 c = clamp(ivec2(i) + ivec2(x - 1, y - 1), ivec2(0), mx);
      vec4 v = texelFetch(s, c, 0);
      row += v * wx[x];
      rowd += v * dx[x];
    }
    acc += row * wy[y];
    au += rowd * wy[y];
    av += row * dy[y];
  }
  ddu = au * size.x;
  ddv = av * size.y;
  return acc;
}

// bilinear (4 taps): enough for smooth fields sampled many times (a shadow march, a combing)
vec4 bl4(sampler2D s, vec2 uv, vec2 size) {
  vec2 p = uv * size - 0.5;
  vec2 i = floor(p);
  vec2 t = p - i;
  ivec2 mx = ivec2(size) - 1;
  ivec2 c = ivec2(i);
  vec4 a = texelFetch(s, clamp(c, ivec2(0), mx), 0);
  vec4 b = texelFetch(s, clamp(c + ivec2(1, 0), ivec2(0), mx), 0);
  vec4 d = texelFetch(s, clamp(c + ivec2(0, 1), ivec2(0), mx), 0);
  vec4 e = texelFetch(s, clamp(c + ivec2(1, 1), ivec2(0), mx), 0);
  return mix(mix(a, b, t.x), mix(d, e, t.x), t.y);
}
float bl1(sampler2D s, vec2 uv, vec2 size) { return bl4(s, uv, size).r; }

// a hash of a whole number (stable for big ones, unlike sin): 0..1
float hk(float k, float salt) {
  uint x = uint(int(k) + 1048576) * 2654435761u + uint(int(salt)) * 40503u;
  x ^= x >> 16;
  x *= 0x7feb352du;
  x ^= x >> 15;
  x *= 0x846ca68bu;
  x ^= x >> 16;
  return float(x) / 4294967295.0;
}

// level lines of f at the integers. g: f's change per device pixel (x, y). w: width in device px.
// Where lines come closer than about two pixels they fade into their mean coverage (even tone).
float levels(float f, vec2 g, float w) {
  float gl = max(length(g), 1e-7);
  float d = abs(fract(f + 0.5) - 0.5) / gl;
  float ww = max(w, 1.0);
  float peak = min(w, 1.0);
  float line = peak * (1.0 - smoothstep(ww * 0.5 - 0.5, ww * 0.5 + 0.5, d));
  float mean = clamp(w * gl, 0.0, 1.0);
  return mix(line, mean, smoothstep(0.3, 0.75, gl)) * smoothstep(2e-5, 2e-4, gl);
}

// an anisotropic highlight for a strand running along t (unit, in the plane)
float strandSheen(vec2 t, vec3 L, vec3 V, float sharp) {
  vec3 H = normalize(L + V);
  float th = dot(vec3(t, 0.0), H);
  float s = sqrt(max(0.0, 1.0 - th * th));
  return 0.72 * pow(s, sharp) + 0.28 * pow(s, sharp * 0.12);
}
vec3 viewDir() { return normalize(vec3(uTilt, 1.0)); }

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return s;
}
// colour from a ramp of five stops
uniform vec3 uRamp[5];
vec3 ramp(float t) {
  t = clamp(t, 0.0, 1.0) * 4.0;
  int i = int(min(floor(t), 3.0));
  return mix(uRamp[i], uRamp[i + 1], t - float(i));
}
`

// --- the posters: a 2:3 portrait over the middle of the square ---
const POSTER = `
vec2 fieldUV(vec2 a) { return vec2(0.5 + (a.x - 0.5) * (2.0 / 3.0), a.y); }
// where the words sit (art coords: x0, y0, x1, y1), the lines ease off, feathered so no edge shows
// where the words are: up to four boxes hugging their lines (art coords, y up). The strands ease
// off a little there, fading out within a few letters' height, so no block shows
uniform vec4 uQuiet[4];
uniform int uQuietN;
uniform float uQuietAmt;
float quietAt(vec2 a) {
  float q = 0.0;
  for (int i = 0; i < 4; i++) {
    if (i >= uQuietN) break;
    vec4 r = uQuiet[i];
    vec2 c = 0.5 * (r.xy + r.zw);
    vec2 hb = 0.5 * (r.zw - r.xy);
    vec2 d = abs(a - c) - hb;
    d.y *= 1.5;                              // art y is 1.5 x's length (2:3)
    float o = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
    float soft = 0.25 * min(hb.y * 1.5 * 2.0, 0.08) + 0.006;
    q = max(q, 1.0 - smoothstep(-soft, soft, o));
  }
  return uQuietAmt * q;
}
`

// --- OKLab: gradients mixed by eye (their middles keep their colour instead of greying) ---
const OKLAB = `
vec3 okToRgb(vec3 c) {
  float l_ = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  float m_ = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  float s_ = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  vec3 q = vec3(l_ * l_ * l_, m_ * m_ * m_, s_ * s_ * s_);
  vec3 lin = vec3(
     4.0767416621 * q.x - 3.3077115913 * q.y + 0.2309699292 * q.z,
    -1.2684380046 * q.x + 2.6097574011 * q.y - 0.3413193965 * q.z,
    -0.0041960863 * q.x - 0.7034186147 * q.y + 1.7076147010 * q.z);
  lin = clamp(lin, 0.0, 1.0);
  vec3 lo = lin * 12.92;
  vec3 hi = 1.055 * pow(max(lin, vec3(1e-7)), vec3(1.0 / 2.4)) - 0.055;
  return mix(lo, hi, step(vec3(0.0031308), lin));
}
`

// --- you: every print is centred on its place (with Here, on you), so you are the middle of the square ---
// The marks are things in the print, lit by its light and coloured by what's round them: a silver
// sparkle, a star caught in a glass bead, a glass lens or a dew drop the strands are seen through, a
// hologram foil stamped there, or a prism splitting the streak. No rings, no circles of light.
const YOU = `
uniform int uYouMode;   // 0 none, 1 a sparkle, 2 a star in glass, 3 a glass lens, 4 a dew drop, 5 a hologram, 6 a prism
uniform vec4 uYouF;     // (the strands' phase at you and its slope: unused by these marks)
uniform vec2 uYouR;     // the mark's size (field units)

// the mark's size: it's part of the print, so it grows as you zoom in, but more slowly
float youSize() { return uYouR.x * inversesqrt(max(uView.z, 1.0)); }

// device px from you, on the screen's own axes (the field's may not be square to it), and the
// size of a device px in field units
vec2 youPx(vec2 p, out float unit) {
  mat2 J = mat2(dFdx(p), dFdy(p));
  unit = sqrt(abs(determinant(J)));
  return inverse(J) * (p - 0.5);
}

// a hue, as a colour of OKLab lightness l and chroma c (degrees)
vec3 youHue(float l, float c, float deg) {
  float h = radians(deg);
  return okToRgb(vec3(l, c * cos(h), c * sin(h)));
}

// glass at you bends what's under it: field uv p as seen through it (magnified; the drop more,
// and most toward its middle)
vec2 youLens(vec2 p) {
  if (uYouMode < 2 || uYouMode > 4) return p;
  float R = youSize() * (uYouMode == 2 ? 0.8 : uYouMode == 3 ? 1.35 : 1.0);
  vec2 d = p - 0.5;
  float qq = dot(d, d) / (R * R);
  if (qq >= 1.0) return p;
  float k = uYouMode == 4 ? mix(0.4, 1.0, qq * qq) : mix(0.62, 1.0, qq);
  return 0.5 + d * k;
}

// the glass itself, of radius R (field units) round you. Lit by the print's light: its shadow cast
// away from the light, a dark rim where it's seen edge-on, the light it gathers falling bright on
// its far side in the colours under it, and the light's own reflection, small and sharp, toward it
vec3 youGlass(vec3 col, vec2 p, float pxF, float R, float drop) {
  vec2 d = (p - 0.5) / R;
  float r = length(d);
  float aa = 1.2 * pxF / R;
  vec2 L2 = normalize(uLight.xy + vec2(1e-4, 0.0));
  float lz = max(uLight.z, 0.2);
  float sh = (1.0 - smoothstep(0.8, 1.2, length(d + L2 * min(0.45, 0.16 / lz)))) * smoothstep(1.0 - aa, 1.0 + aa, r);
  col *= 1.0 - mix(0.22, 0.32, drop) * sh;
  float inside = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, r);
  if (inside <= 0.0) return col;
  float rr = min(r * r, 1.0);
  vec3 n = normalize(vec3(d * mix(0.85, 1.25, drop), sqrt(1.0 - rr)));
  float rim = smoothstep(mix(0.7, 0.6, drop), 1.0, r);
  vec3 g = col * (1.0 - 0.5 * rim * rim);
  float far = max(-dot(d, L2), 0.0) / max(r, 1e-3);
  float cau = smoothstep(0.25, 0.7, r) * (1.0 - smoothstep(0.72, 0.95, r)) * pow(far, 1.4);
  g += col * cau * mix(0.7, 1.1, drop);
  vec3 H = normalize(uLight + vec3(0.0, 0.0, 1.0));
  float nh = max(dot(n, H), 0.0);
  g += uLightCol * (pow(nh, mix(180.0, 420.0, drop)) * 1.5 + pow(nh, 24.0) * 0.1);
  // a thin bright line just inside the rim on the lit side (the glass's edge catching the light)
  float lit = max(dot(d, L2), 0.0) / max(r, 1e-3);
  float edge = (1.0 - smoothstep(0.0, 2.0 * aa, abs(r - (1.0 - 2.5 * aa))));
  g = mix(g, uLightCol, edge * lit * 0.45);
  return mix(col, g, inside);
}

// the sparkle's shape: a four-pointed star (two rays along the strands, two across, curving in to a
// fine point), with a smaller one turned 45° behind it. q: device px from its middle, along and
// across the strands; L: its rays' length (px). → its cover (0..1) and which facet faces where
vec3 youStar(vec2 q, float L) {
  vec2 a = abs(q) / L;
  float s = sqrt(a.x) + sqrt(a.y);
  float w = max(fwidth(s), 1e-4);
  float c1 = 1.0 - smoothstep(1.0 - w, 1.0 + w, s);
  vec2 q2 = vec2(q.x + q.y, q.y - q.x) * 0.7071;
  vec2 a2 = abs(q2) / (0.46 * L);
  float s2 = sqrt(a2.x) + sqrt(a2.y);
  float w2 = max(fwidth(s2), 1e-4);
  float c2 = (1.0 - smoothstep(1.0 - w2, 1.0 + w2, s2)) * 0.85;
  // each ray has a ridge down its middle and a facet either side, as a cut star has
  vec2 face = a.x > a.y ? vec2(0.0, sign(q.y)) : vec2(sign(q.x), 0.0);
  if (c2 > c1) face = (abs(q2.x) > abs(q2.y) ? vec2(-sign(q2.y), sign(q2.y)) : vec2(sign(q2.x), sign(q2.x))) * 0.7071;
  return vec3(max(c1, c2), face);
}

// a silver sparkle at you, cut like a star, its facets catching the print's light; a hair of shadow
// on the far side so it reads on pale prints too. T: along the strands (screen), under: the sheet's colour
vec3 youSparkle(vec3 col, vec2 p, float pxF, vec2 T, vec3 under, float scale) {
  vec2 B = vec2(-T.y, T.x);
  float unit;
  vec2 d = youPx(p, unit);                   // device px from you
  float L = scale * youSize() / unit;
  vec2 L2 = normalize(uLight.xy + vec2(1e-4, 0.0));
  vec2 ds = d + L2 * max(1.2, 0.05 * L) * uDpr;
  vec3 sh = youStar(vec2(dot(ds, T), dot(ds, B)), L * 1.04);
  // on a pale print the silver is a darker steel, and its shadow deeper, so it still reads
  float pale = smoothstep(0.6, 0.9, dot(under, vec3(0.2126, 0.7152, 0.0722)));
  vec3 st = youStar(vec2(dot(d, T), dot(d, B)), L);
  col *= 1.0 - mix(0.35, 0.5, pale) * sh.x * (1.0 - st.x);
  vec2 fn = st.y * T + st.z * B;             // the facet's tilt, on the sheet
  vec3 n = normalize(vec3(fn * 0.65, 1.0));
  float dif = max(dot(n, uLight), 0.0);
  vec3 H = normalize(uLight + vec3(0.0, 0.0, 1.0));
  float sp = pow(max(dot(n, H), 0.0), 40.0);
  float core = exp(-dot(d, d) / (2.0 * pow(0.12 * L + uDpr, 2.0)));
  // silver: a cool grey that takes a little of the colours round it, bright where a facet meets the light
  vec3 silver = mix(vec3(0.84, 0.86, 0.9) * mix(1.0, 0.62, pale), under, 0.14) * (0.7 + 0.5 * dif) + uLightCol * (0.9 * sp + 0.7 * core) * mix(1.0, 0.8, pale);
  return mix(col, clamp(silver, 0.0, 1.0), st.x);
}

// hologram foil stamped at you in the shape of the sparkle: its colour turns with the strands'
// angle to the light and across the foil, round from the hue of the sheet there (never orange)
vec3 youHolo(vec3 col, vec2 p, float pxF, vec2 T, vec3 under, float tone, vec3 Hh) {
  vec2 B = vec2(-T.y, T.x);
  float unit;
  vec2 d = youPx(p, unit);
  float L = 1.7 * youSize() / unit;
  vec3 st = youStar(vec2(dot(d, T), dot(d, B)), L);
  float th = dot(vec3(T, 0.0), Hh);
  float band = fract(0.9 * (dot(d, vec2(0.8, 0.45)) / L) + 0.9 * th + 0.12 * tone);
  float tri = abs(band * 2.0 - 1.0);
  vec3 foil = youHue(0.84, 0.12, mix(165.0, 335.0, tri));
  foil = mix(foil, under, 0.22) * (0.9 + 0.35 * tone) + uLightCol * 0.25 * pow(1.0 - tri, 6.0);
  float ridge = 1.0 - smoothstep(0.0, 0.1, abs(st.y * dot(d, B) - st.z * dot(d, T)) / L);
  foil += uLightCol * 0.12 * ridge;
  return mix(col, clamp(foil, 0.0, 1.0), st.x * 0.95);
}

// a prism at you: the streak through it split into colour across the strands, cyan to violet to
// pink, fading along them; lit on the lighter strands most, as light falling through glass
vec3 youPrism(vec3 col, vec2 p, float pxF, vec2 T, float tone) {
  vec2 B = vec2(-T.y, T.x);
  float unit;
  vec2 d = youPx(p, unit);
  float R = youSize() / unit;
  float u = dot(d, T) / (3.4 * R);
  float v = dot(d, B) / (0.9 * R);
  if (abs(u) > 1.0 || abs(v) > 1.0) return col;
  float env = (1.0 - smoothstep(0.25, 1.0, abs(u))) * (1.0 - smoothstep(0.55, 1.0, abs(v)));
  vec3 sp = youHue(0.8, 0.14, mix(190.0, 335.0, 0.5 + 0.5 * v));
  float amt = env * (0.55 + 0.9 * max(tone, 0.0));
  return 1.0 - (1.0 - col) * (1.0 - clamp(sp * amt * 0.7, 0.0, 1.0));
}

// all the marks after the print's drawn (the lens has already bent what's under it)
vec3 youMark(vec3 col, vec2 p, float pxF, vec2 T, vec3 under, float tone, vec3 Hh) {
  if (uYouMode == 1) return youSparkle(col, p, pxF, T, under, 1.05);
  if (uYouMode == 2) {
    col = youGlass(col, p, pxF, 0.8 * youSize(), 0.0);
    return youSparkle(col, p, pxF, T, under, 0.42);
  }
  if (uYouMode == 3) return youGlass(col, p, pxF, 1.35 * youSize(), 0.0);
  if (uYouMode == 4) return youGlass(col, p, pxF, youSize(), 1.0);
  if (uYouMode == 5) return youHolo(col, p, pxF, T, under, tone, Hh);
  if (uYouMode == 6) return youPrism(col, p, pxF, T, tone);
  return col;
}
`

// --- Strands: fine streaks combed along the wind over the place's colours ---
// The colours underneath are mixed (in OKLab) from what they mean here: the ground's height, the
// warmth, the warm or cold air the wind brings, the cloud. They're combed along the strands so the
// gradient streaks the way a brushed ribbon does. On it run thousands of strands: with the wind,
// pushed sideways by the hills, closer where it's faster. Each is a little lighter or darker than
// the next and comes and goes along its length (shorter where rain is likely); the sharper they're
// set, the more each is a round thread with a fine gap beside it, and a few are bright, catching the
// light the most. The light catches the sheet in long bands that run with the strands (its relief is
// combed the same way) and each strand by its direction: sharp under a clear sky, soft under cloud.
// Closer in, finer strands grow between them, so at any zoom it's a field of strands. The height
// shows besides as the light on the slopes, frost on the strands above the freezing level, fine
// height lines, or a sheen that turns colour with the height. The smooth part (where they run, the
// colours, the relief) is made on the CPU once per scene and setting: fields/strands.js.
export const STRANDS = `${COMMON}${POSTER}${OKLAB}${YOU}
uniform sampler2D uSF;     // the strands' field: where they run, the height, the relief, how combed
uniform sampler2D uSD;     // and: the warmth, the air the wind brings (+ warmer, − colder), the ground (m)
uniform vec2 uSFn;
uniform float uLines;      // strands across the poster (× the run = a strand's index)
uniform float uWidth;      // how much each strand stands out from the next (1 as designed)
uniform vec3 uInk;         // the tone the strands lean to
uniform vec2 uWindDir;     // the mean way the wind blows (unit, east/north)
uniform float uRain;       // 1: rain shortens the strands
uniform float uRelief;     // the sheet's relief: its whole height range, as a share of the square
uniform float uFray;       // 1: where it gusts the strands fray
uniform float uCrisp;      // 0 soft … 1 sharp: each strand a round thread with a fine gap beside it
uniform float uGlints;     // 0 … 1: how many strands are bright
uniform float uPolish;     // 0 raw fibre … 1 polished metal: unbroken strands, a broad streak across them, the shine in the sheet's own colour
uniform vec3 uRampOK[5];   // the colours, in OKLab
uniform vec3 uWarmOK;      // where the wind brings warmer air
uniform vec3 uColdOK;      // and where colder
uniform int uColourMode;   // 0 the height, 1 the warmth, 2 the height and the winds, 3 all of it
uniform int uHeightMode;   // 0 none, 1 relief, 2 frost, 3 height lines, 4 shimmer, 5 raised
uniform vec4 uGround;      // the square (m), the relief's lift, the frost line (m), the height lines' step (m)
// one level of the print on its own (the release page's levels): 0 the print, 1 its colours, 2 its
// strands (over the colourway's deepest colour, stronger so they read), 3 its light (on black)
uniform int uLayer;

vec3 rampOK(float t) {
  t = clamp(t, 0.0, 1.0) * 4.0;
  int i = int(min(floor(t), 3.0));
  return mix(uRampOK[i], uRampOK[i + 1], t - float(i));
}

// gusts fray the strands: by how far the gusts outrun the wind (km/h), they waver along their length
// and part from their neighbours
float frayAt(vec2 p, float f, out float fray) {
  vec4 W = bl4(uWind, p, vec2(uFn));
  fray = smoothstep(5.0, 30.0, W.w - 3.6 * length(W.xy));
  float al = dot(p - 0.5, uWindDir) * uLines * 0.035;  // a slow waver, every couple of dozen strands' width
  return fray * mix(1.8, 0.9, uPolish) * (noise(vec2(al, f * 0.05)) - 0.5);
}

void main() {
  vec2 a = artCoord();
  // a little inside the square: at its very edge the wind's stream lines are the solver's, not the air's
  vec2 fuv0 = 0.5 + (fieldUV(a) - 0.5) * 0.92;
  vec2 fuv = youLens(fuv0);                 // seen through the glass at you, if there is one
  vec4 F = bs4(uSF, fuv, uSFn);
  vec4 dU, dV;
  vec4 D = bs4d(uSD, fuv, uSFn, dU, dV);
  vec4 S = bl4(uSky, fuv, vec2(uFn));
  float px = uDpr;                          // a css pixel, in device px
  float pxPerUV = uRes.y * uView.z / 0.92;  // field units to device px (the same both ways on 2:3)
  float pxF = 1.0 / pxPerUV;                // a device px, in field units

  // where the strands run, frayed where it gusts
  float f = F.r * uLines;
  float fray = 0.0;
  if (uFray > 0.5) f += frayAt(fuv, f, fray);
  vec2 g = vec2(dFdx(f), dFdy(f));
  float gl = max(length(g), 1e-7);
  float sp = 1.0 / gl;                      // device px between strands
  vec2 T = vec2(-g.y, g.x) / gl;            // along them (screen axes are the field's)
  float qa = quietAt(a);
  float ease = 1.0 - 0.3 * qa;

  // the sheet's colours, mixed in OKLab from what they mean here
  float cloud = clamp(S.y / 100.0, 0.0, 1.0);
  float wet = clamp((S.z - 10.0) / 80.0, 0.0, 1.0);
  vec3 ok = rampOK(uColourMode == 1 ? D.r : uColourMode == 3 ? 0.62 * F.g + 0.38 * D.r : F.g);
  if (uColourMode >= 2) {
    // where the wind brings warmer air the colours take the warm tint, colder the cold one: their
    // hue and colour, with the sheet's own lightness (so the ground still shows through)
    float b = clamp(abs(D.g), 0.0, 1.0);
    float amt = smoothstep(0.0, 1.0, b) * (uColourMode == 2 ? 0.5 : 0.4);
    vec3 tint = D.g > 0.0 ? uWarmOK : uColdOK;
    ok = mix(ok, vec3(ok.x, mix(ok.yz, tint.yz, 0.8)), amt);
  }
  if (uColourMode == 3) {
    // where rain's likely the colours deepen, as cloth does wet; under a clear sky they're brightest
    ok.x *= 1.0 - 0.12 * wet;
    ok.yz *= 1.0 + 0.12 * wet - 0.12 * cloud;
  }

  // the height, besides: the light on the slopes, frost, height lines or a sheen that turns colour
  vec2 hs = vec2(dU.a, dV.a) / uGround.x;   // the broad ground's slope (its big shapes, not combed)
  float shade = 1.0;
  float frost = 0.0;
  float hline = 0.0;
  vec2 hT = vec2(0.0);
  vec3 tintS = vec3(1.0);
  // raised: the higher the ground, the more each strand stands out (a deeper thread, a finer gap, a
  // brighter line of light); low down and over the sea they lie flat as satin
  float crisp = uCrisp;
  float pile = 1.0;
  if (uHeightMode == 5) {
    float up = smoothstep(0.02, 0.8, F.g);
    crisp = clamp(crisp * mix(0.15, 1.6, up), 0.0, 1.0);
    pile = mix(0.45, 1.5, up);
  }
  if (uHeightMode == 1) {
    vec3 Nr = normalize(vec3(-hs * uGround.y, 1.0));
    shade = clamp(1.0 + 0.5 * (dot(Nr, uLight) - uLight.z), 0.8, 1.18);
  } else if (uHeightMode == 2) {
    float hc = mix(uHs.x, uHs.y, F.b);      // the height combed along the strands, m
    frost = smoothstep(uGround.z - 150.0, uGround.z + 450.0, hc) * smoothstep(2.0, 60.0, hc);
  } else if (uHeightMode == 3) {
    float fh = D.a / uGround.w;             // a line every step, on the ground's big shapes
    vec2 gh = hs * uGround.x / uGround.w * pxF;
    hline = levels(fh, gh, 0.85 * px) * smoothstep(0.5 * uGround.w, 0.9 * uGround.w, D.a);
    hT = normalize(vec2(-gh.y, gh.x) + 1e-9);
  } else if (uHeightMode == 4) {
    // nacre: from cyan through violet to pink and back as the ground climbs (never orange)
    float tri = abs(fract(F.g * 1.5 + 0.1) * 2.0 - 1.0);
    float hue = radians(mix(200.0, 335.0, tri));
    vec3 c = okToRgb(vec3(0.86, 0.13 * cos(hue), 0.13 * sin(hue)));
    tintS = c / max(max(c.r, c.g), max(c.b, 1e-3));
  }
  vec3 base = okToRgb(ok) * shade;

  // the sheet's relief (combed with the colours) for the light
  vec2 slope = vec2(dFdx(F.b), dFdy(F.b)) * (uRes.y * uView.z) * uRelief;
  vec3 N = normalize(vec3(-slope, 1.0));
  // the eye a little over a print's width above its middle, moved by the tilt; the light the sky's
  vec3 V = normalize(vec3(0.5 + uTilt.x * 2.2, 0.5 + uTilt.y * 2.2, 1.25) - vec3(fuv, 0.0));
  vec3 Hh = normalize(uLight + V);
  float clear = 1.0 - cloud;
  float sharp = mix(10.0, 120.0, clear * clear);
  float nh = max(dot(N, Hh), 0.0);
  float gloss = pow(nh, sharp) * mix(0.6, 1.0, clear) + 0.35 * pow(nh, sharp * 0.25);
  vec3 col = base * (0.84 + 0.2 * max(dot(N, uLight), 0.0));
  if (uLayer == 1) {
    outColor = vec4(base, 1.0);
    return;
  }

  // the strands: sets at f/8 … f … 32f. The finest that's resolved here leads and each coarser one
  // counts for less, so where the wind is fast (strands too close to split) every other one shows,
  // and closer in finer ones grow between them: at any zoom, a field of strands
  float rain = uRain * wet;
  float along = dot(fuv - 0.5, uWindDir);
  float finest = log2(sp / (1.3 * px));     // the finest set that's resolved, as an octave
  // the set that leads: when soft, the finest that's resolved; when sharp, one whose strands are a
  // few px apart, so each shows as a thread (finer ones still grow in between, fainter)
  float peak = mix(2.2, 3.0, crisp) * px;
  float fall = mix(0.9, 1.5, crisp);       // how fast the coarser sets count for less (sharp: fine lines lead)
  float soft = mix(0.16, 0.05, crisp);     // how softly a strand comes and goes along its length
  float broken = 1.0 - 0.85 * uPolish;      // how much the strands come and go (polished: they run on)
  float share = uGlints * 0.09;             // the share of strands that are bright
  // the light across the strands, for each one's own shading and its highlight line
  vec2 B = g / gl;
  float lb = dot(uLight.xy, B);
  float lz = uLight.z;
  float hb = dot(Hh.xy, B);
  float hz = Hh.z;
  float eT = sharp * mix(0.5, 1.0, crisp);
  float difMean = (max(-0.7 * lb + 0.714 * lz, 0.0) + max(lz, 0.0) + max(0.7 * lb + 0.714 * lz, 0.0)) / 3.0;
  float tone = 0.0;    // darker (−) or lighter (+) than the sheet
  float white = 0.0;   // frost on the strands
  float glint = 0.0;   // the bright strands, where they're too fine to show their round
  float spec = 0.0;    // each strand's own highlight line, where it's wide enough to show one
  float seen = 0.0;
  for (int i = 0; i < 9; i++) {
    float o = float(i) - 3.0;
    if (o > finest + 0.5) break;
    float m = exp2(o);
    float so = sp / m;
    float vis = smoothstep(1.6 * px, peak, so) * pow(min(1.0, peak / so), fall);
    float fo = f * m;
    float k = floor(fo);
    float t = fo - k;
    float salt = (o + 4.0) * 3.0;
    float r1 = hk(k, salt + 1.0);
    float r2 = hk(k, salt + 2.0);
    float r3 = hk(k, salt + 3.0);
    float r4 = hk(k, salt + 101.0);
    float pick = step(1.0 - share, r4);
    // along its length a strand comes and goes (more often where rain is likely)
    float len = (2.0 + 5.0 * r2) * sqrt(m) * mix(1.0, 2.6, rain);
    float on = mix(1.0, smoothstep(0.46 - soft, 0.46 + soft, noise(vec2(along * len + r3 * 57.0, r2 * 173.0 + o * 11.3))), max(broken, rain));
    // across it: a round thread, lit on the side toward the light, with a fine highlight line where
    // it turns to the eye, and a fine gap beside it
    float xs = (t - 0.5) * 2.0;
    float x = abs(xs);
    float bulge = sqrt(max(0.0, 1.0 - x * x));
    float shape = smoothstep(2.0 * px, 5.0 * px, so);
    float dif = (max(xs * lb + bulge * lz, 0.0) - difMean) / max(difMean, 0.2);
    float hl = pow(max(xs * hb + bulge * hz, 0.0), eT);
    float edge = (1.0 - x) * 0.5 * so;      // device px to the strand's nearer edge
    float seam = smoothstep(0.0, 0.9 * px, edge);
    float gap = (1.0 - smoothstep(0.0, 0.7 * px, edge)) * (1.0 - smoothstep(4.0 * px, mix(10.0, 16.0, crisp) * px, so));
    tone += vis * (seam * (on * (r1 - 0.5) * 2.0 * (1.0 + fray) * mix(1.0, 0.6, uPolish) + crisp * shape * (0.9 * (bulge - 0.785) + 0.35 * dif)) - gap * mix(0.35, 0.75, crisp));
    spec += vis * seam * shape * (0.35 + 0.65 * on) * hl * (1.0 + 2.5 * pick);
    // frost: a strand turns white where the frost is past its own mark, so its edge is threads
    white += vis * on * smoothstep(r2 - 0.08, r2 + 0.08, frost * 1.15);
    // a few strands are bright: a fine line of light along their middle, in long runs
    float core = 1.0 - smoothstep(max(0.45 * px, 0.05 * so), max(1.1 * px, 0.11 * so), abs(t - 0.5) * so);
    float run = mix(smoothstep(0.32, 0.5, noise(vec2(along * len * 0.4 + r1 * 31.0, r3 * 211.0 + 5.0))), 1.0, 0.6 * uPolish);
    glint += pick * smoothstep(2.0 * px, 4.0 * px, so) * (1.0 - 0.7 * shape) * core * run * vis;
    seen += vis;
  }
  tone /= max(sqrt(seen), 1.0);
  spec /= max(seen, 1.0);
  white = clamp(white / max(seen, 1e-3), 0.0, 1.0);
  glint = min(glint, 1.0);

  // each strand catches the light by its direction (it runs over the sheet's relief)
  vec3 T3 = normalize(vec3(T, dot(slope, T)));
  float th = dot(T3, Hh);
  float cyl = sqrt(max(0.0, 1.0 - th * th));
  float kk = pow(cyl, sharp * mix(1.5, 3.0, crisp));
  // the broad streak across polished strands: wide and soft-edged, as on brushed steel (tighter
  // under a clear sky)
  float kkP = pow(cyl, mix(5.0, 22.0, clear * clear));
  float kkG = pow(cyl, sharp * 0.35);

  float amt = (0.12 + 0.16 * crisp) * uWidth * pile * ease;
  if (uLayer == 2) {
    // the strands alone, on nothing (premultiplied): the threads in their ink, the fine dark gaps
    // beside them a faint shadow, and frost white
    float a2 = clamp(amt * 4.5, 0.0, 0.9);
    float lit = clamp(max(tone, 0.0) * a2, 0.0, 1.0);
    float gapA = clamp(max(-tone, 0.0) * a2 * 0.35, 0.0, 1.0);
    float fw = clamp(white * 0.8 * ease, 0.0, 1.0);
    vec3 s = uInk * lit * (1.0 - fw) + vec3(0.95, 0.965, 0.99) * fw;
    float a = clamp(lit * (1.0 - fw) + fw + gapA * (1.0 - lit) * (1.0 - fw), 0.0, 1.0);
    outColor = vec4(min(s, vec3(a)), a);
    return;
  }
  col = mix(col, uInk, max(tone, 0.0) * amt) * (1.0 + min(tone, 0.0) * amt);
  col = mix(col, vec3(0.95, 0.965, 0.99) * (0.9 + 0.12 * max(dot(N, uLight), 0.0)), white * 0.8 * ease);
  if (hline > 0.0) {
    // the height lines: fine threads of the ink laid over the strands, catching the light their own way
    float tl = dot(vec3(hT, 0.0), Hh);
    vec3 lc = uInk + uLightCol * tintS * uSheen * 0.5 * pow(sqrt(max(0.0, 1.0 - tl * tl)), 40.0);
    col = mix(col, lc, hline * 0.85 * ease);
  }
  // the gloss lands on the strands (the lighter ones most), so it streaks; the bright ones shine
  // polished, the light comes back in the metal's own colour (its brightest), and the streak across
  // the strands is the main light, as on brushed steel
  vec3 metal = okToRgb(vec3(max(ok.x, 0.82), ok.yz * 1.25));
  vec3 Lc = uLightCol * tintS * mix(vec3(1.0), metal, 0.5 * uPolish);
  col *= 1.0 - 0.14 * uPolish * (1.0 - kkP);
  vec3 sheen = Lc * uSheen * (gloss * (0.35 + 0.8 * max(tone, 0.0)) + kk * 0.08 + kkP * 0.4 * uPolish * (0.6 + 0.8 * max(tone, 0.0)) + spec * mix(0.3, 0.8, crisp) * (1.0 + 0.6 * uPolish)) * ease;
  vec3 shine = Lc * glint * (0.3 + 1.1 * kkG) * mix(0.55, 1.0, uSheen) * ease;
  if (uLayer == 3) {
    outColor = vec4(clamp(sheen + shine, 0.0, 1.0), 1.0);
    return;
  }
  col = 1.0 - (1.0 - col) * (1.0 - clamp(sheen + shine, 0.0, 1.0));

  // you: the mark at the middle, drawn on the print (in the print's light, coloured by what's round it)
  vec2 Ty = uYouMode == 2 ? normalize(vec2(-uYouF.z, uYouF.y) + vec2(1e-6, 0.0)) : T;   // along the strands
  col = youMark(col, fuv0, pxF, Ty, base, tone, Hh);
  outColor = vec4(col, 1.0);
}
`

