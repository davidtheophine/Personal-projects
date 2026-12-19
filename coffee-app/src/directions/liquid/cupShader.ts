/**
 * The cup, top-down, as one fragment shader (WebGL2): a white glazed cup on a pale table, lit by a window at the
 * upper left, the coffee in it. Used live (CupCanvas.tsx, one canvas at a time) and offline (render-cups.mjs writes
 * the PNG@2x stills in assets/). In Figma it is a shader fill on a circle, with the same uniforms as parameters.
 *
 * Units: the cup's rim is radius 1. The canvas spans ±uExtent. Output is premultiplied: the table is transparent, the
 * cup's shadow is black at a low alpha, so the page's own ground shows through.
 */
export const CUP_VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`

export const CUP_FRAG = `#version 300 es
precision highp float;
out vec4 outColor;

uniform vec2 uRes;
uniform float uExtent;     // half-width of the canvas, in rim radii
uniform float uLevel;      // 0 empty … 1 full
uniform vec3 uSigma;       // absorption per unit depth (linear RGB)
uniform float uTime;       // seconds, for the ripples
uniform vec4 uRipple[4];   // x, y, start time, amplitude (a touch, or a pour from the centre)
uniform float uCalm;       // the still surface's slow undulation
uniform float uBubbles;    // 0 … 1
uniform float uSeed;
uniform int uSamples;      // per-axis supersamples (1 live, 3 offline)
uniform float uShadow;     // table shadow strength (0 for a cup cut out on its own)

const float RO = 1.0;      // rim, outside
const float RI = 0.932;    // rim, inside
const float H = 0.80;      // depth of the bowl at its centre
const float PI = 3.14159265;
const vec3 L = normalize(vec3(-0.50, 0.58, 0.88));   // the window, upper left
const float HC = 4.2;      // camera height above the rim, for perspective in the reflections

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}

// the bowl: depth below the rim at radius r, and its slope
float bowl(float r) { float x = clamp(r / RI, 0.0, 1.0); return H * (1.0 - pow(x, 3.2)); }
float bowlSlope(float r) { float x = clamp(r / RI, 0.0, 1.0); return H * 3.2 * pow(x, 2.2) / RI; }
float levelDepth() { return mix(H + 0.02, 0.075, uLevel); }
float liquidRadius(float zl) { return zl >= H ? 0.0 : RI * pow(1.0 - zl / H, 1.0 / 3.2); }

// the window, in the plane where a flat surface would show it: a tall two-pane window with a slim mullion
float windowAt(vec2 q, float grow) {
  vec2 c = vec2(-0.37, 0.33);
  vec2 hs = vec2(0.135, 0.19) + grow;
  vec2 d = abs(q - c) - hs + 0.02;
  float box = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - 0.02;
  float aa = 0.004 + grow * 0.8;
  float w = 1.0 - smoothstep(-aa, aa, box);
  float mull = 1.0 - smoothstep(0.006, 0.006 + aa, abs(q.x - c.x));
  float bar = 1.0 - smoothstep(0.0055, 0.0055 + aa, abs(q.y - (c.y + 0.045)));
  w *= 1.0 - max(mull, bar) * 0.92 * (1.0 - grow * 4.0);
  // the sky is brighter at the top of the window
  float grad = mix(0.62, 1.0, smoothstep(c.y - hs.y, c.y + hs.y, q.y));
  return w * grad;
}

// what a ray leaving the surface sees: the room (dim), the window (bright), or the cup's own wall if it hits it
vec3 env(vec3 pos, vec3 R, float win, float grow) {
  if (R.z <= 0.02) return vec3(0.55);
  float t0 = -pos.z / R.z;
  vec2 hit = pos.xy + R.xy * t0;
  if (length(hit) > RI && pos.z < -0.002) {
    // the inner wall: lit on the side away from the window
    vec2 dir = normalize(hit);
    float lit = 0.6 + 0.38 * max(0.0, dot(dir, -normalize(L.xy)));
    return vec3(lit * 0.92);
  }
  // map through the camera so a flat surface shows the window where windowAt expects it
  vec2 q = (R.xy / R.z) * HC;
  float room = 0.62 + 0.18 * (R.z);
  return vec3(room) + vec3(30.0) * win * windowAt(q, grow);
}

// the surface height of the coffee: ripples and a slow undulation
float waves(vec2 p) {
  float h = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 r = uRipple[i];
    if (r.w <= 0.0) continue;
    float age = uTime - r.z;
    if (age < 0.0) continue;
    float d = length(p - r.xy);
    float front = 0.06 + age * 0.62;
    float x = d - front;
    float env1 = exp(-x * x / (0.012 + age * 0.03));
    float fade = exp(-age * 1.1) / (1.0 + d * 3.0);
    h += r.w * env1 * fade * sin(x * 70.0);
    // a smaller train behind the first
    float x2 = d - front * 0.62;
    h += r.w * 0.45 * exp(-x2 * x2 / (0.01 + age * 0.02)) * fade * sin(x2 * 85.0);
  }
  h += uCalm * 0.0009 * (noise(p * 2.6 + uSeed) - 0.5);
  h += uCalm * 0.00025 * (noise(p * 6.3 - uSeed * 1.7) - 0.5);
  return h;
}

// bubbles gathered at the meniscus, clustered on one side
vec4 bubble(vec2 p, float rl) {
  float r = length(p);
  float e = rl - r;
  if (e < 0.0 || e > 0.09 || uBubbles <= 0.0) return vec4(0.0);
  float a = atan(p.y, p.x);
  float cluster = pow(0.5 + 0.5 * cos(a - 2.9 - uSeed * 0.4), 8.0) * 1.1 + 0.05;
  vec4 best = vec4(0.0);
  float cell = 0.021;
  vec2 g = vec2(a * rl / cell, e / cell);
  vec2 gi = floor(g);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = gi + vec2(i, j);
    if (c.y < 0.0) continue;
    float h1 = hash(c + uSeed), h2 = hash(c * 1.7 + 3.1), h3 = hash(c * 2.3 - 7.7);
    float depthFade = exp(-c.y * 0.9);
    if (h1 > cluster * uBubbles * depthFade * 1.1) continue;
    vec2 centre = (c + vec2(h2, h3) * 0.7 + 0.15) * cell;
    float rad = cell * mix(0.18, 0.5, h2 * h2) * (c.y < 0.5 ? 1.0 : 0.8);
    vec2 bp = vec2(a * rl, e);
    float dd = length(bp - centre) / rad;
    if (dd < 1.0 && (best.w == 0.0 || dd < best.w)) best = vec4((bp - centre) / rad, rad, dd);
  }
  return best;
}

vec4 shade(vec2 p, float px) {
  float r = length(p);
  vec2 dir = r > 1e-5 ? p / r : vec2(1.0, 0.0);
  float zl = levelDepth();
  float rl = liquidRadius(zl);
  vec3 col;
  float alpha = 1.0;

  if (r > RO - px * 0.5) {
    // the table: only the cup's shadow, as alpha
    vec2 O = vec2(0.19, -0.25);
    // the shadow of a flared cup: from its foot (radius .6) to its rim (radius 1), offset by the light
    vec2 pa = p, ba = O;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    float sd = length(pa - ba * h) - mix(0.60, 1.0, h);
    float soft = mix(0.04, 0.24, smoothstep(0.0, 1.0, h));
    float wide = (1.0 - smoothstep(-soft, soft * 1.2, sd)) * 0.17;
    float gap = r - RO;
    float side = 0.5 + 0.5 * dot(dir, normalize(O));
    float contact = exp(-gap / mix(0.012, 0.03, side)) * mix(0.14, 0.32, side);
    float sh = 1.0 - (1.0 - wide) * (1.0 - contact);
    float cut = smoothstep(RO - px * 0.5, RO + px * 0.5, r);
    // nothing reaches the canvas's edge
    float edge = 1.0 - smoothstep(uExtent - 0.22, uExtent - 0.02, max(abs(p.x), abs(p.y)));
    return vec4(vec3(0.0), sh * uShadow * cut * edge);
  }

  if (r > RI) {
    // the rim: a rounded lip of white glaze
    float rc = (RO + RI) * 0.5, lr = (RO - RI) * 0.5;
    float u = clamp((r - rc) / lr, -1.0, 1.0);
    vec3 n = normalize(vec3(dir * u, sqrt(max(0.0, 1.0 - u * u)) + 0.02));
    vec3 pos = vec3(p, -lr * (1.0 - sqrt(max(0.0, 1.0 - u * u))));
    vec3 D = normalize(pos - vec3(0.0, 0.0, HC));
    vec3 R = reflect(D, n);
    float ndl = max(dot(n, L), 0.0);
    float amb = 0.40 + 0.22 * n.z;
    vec3 diffuse = vec3(0.925) * (ndl * 0.68 + amb);
    float cosv = max(dot(n, -D), 0.0);
    float F = 0.045 + 0.955 * pow(1.0 - cosv, 5.0);
    col = diffuse * (1.0 - F) + env(pos + n * 0.001, R, 0.35, 0.06) * F * 0.9;
    // the outer edge of the lip turns down out of the light
    col *= mix(1.0, 0.86, smoothstep(0.55, 1.0, u));
    alpha = smoothstep(RO + px * 0.5, RO - px * 0.5, r);
    return vec4(col * alpha, alpha);
  }

  // inside the bowl
  float depthWall = bowl(r);
  float s = bowlSlope(r);
  vec3 nw = normalize(vec3(-dir * s, 1.0));
  // the rim's shadow inside the cup: trace toward the window and see if the far wall's lip is in the way
  vec3 litWall;
  {
    float d = depthWall;
    vec2 hit = p + L.xy / L.z * d;
    float pen = 0.03 + d * 0.22;
    float sh = smoothstep(RI - pen, RI + pen, length(hit));
    float ndl = max(dot(nw, L), 0.0);
    float ao = mix(1.0, 0.72, depthWall / H);
    litWall = vec3(0.93) * (ndl * 0.70 * (1.0 - sh) + (0.40 + 0.18 * nw.z) * ao);
  }

  if (r >= rl) {
    // dry glaze above the coffee
    col = litWall;
    if (rl > 0.0) {
      // a faint stain line and the colour the coffee bounces onto the wall just above it
      float above = r - rl;
      vec3 tint = exp(-uSigma * 0.05);
      col *= mix(vec3(1.0), tint, exp(-above / 0.03) * 0.35);
    }
    // the glaze is glossy: the window's reflection where the wall turns toward it
    vec3 pos = vec3(p, -depthWall);
    vec3 D = normalize(pos - vec3(0.0, 0.0, HC));
    vec3 R = reflect(D, nw);
    float cosv = max(dot(nw, -D), 0.0);
    float F = 0.04 + 0.96 * pow(1.0 - cosv, 5.0);
    col = col * (1.0 - F) + env(pos + nw * 0.002, R, 0.0, 0.0) * F * 0.5;
    return vec4(col, 1.0);
  }

  // the coffee
  float e = rl - r;
  float m = 0.0095;
  // the surface: flat, with ripples, rising into a meniscus at the wall
  vec2 ex = vec2(0.0025, 0.0);
  float h0 = waves(p);
  vec2 grad = vec2(waves(p + ex.xy) - waves(p - ex.xy), waves(p + ex.yx) - waves(p - ex.yx)) / (2.0 * ex.x);
  float men = 3.4 * exp(-e / m);
  grad += dir * men;
  vec3 n = normalize(vec3(-grad, 1.0));
  vec3 pos = vec3(p, -zl + h0);
  vec3 D = normalize(pos - vec3(0.0, 0.0, HC));
  vec3 R = reflect(D, n);
  float cosv = max(dot(n, -D), 0.0);
  float F = 0.02 + 0.98 * pow(1.0 - cosv, 5.0);

  // light through the coffee to the glaze under it, and back: refraction moves the point under the surface
  vec3 T = refract(D, n, 1.0 / 1.333);
  float thick0 = max(bowl(r) - zl, 0.0);
  vec2 under = p + T.xy / max(-T.z, 0.2) * thick0;
  float ru = length(under);
  float thick = max(bowl(min(ru, RI)) - zl, 0.0);
  // light comes in along the window's direction, refracted, and meets the rim's shadow
  vec2 hitL = under + L.xy / L.z * (bowl(min(ru, RI)));
  float pen = 0.04 + bowl(min(ru, RI)) * 0.2;
  float shL = smoothstep(RI - pen, RI + pen, length(hitL));
  vec2 du = ru > 1e-5 ? under / ru : vec2(1.0, 0.0);
  vec3 nu = normalize(vec3(-du * bowlSlope(min(ru, RI)), 1.0));
  float ndl = max(dot(nu, L), 0.0);
  float ao = mix(1.0, 0.7, bowl(min(ru, RI)) / H);
  vec3 glaze = vec3(0.93) * (ndl * 0.72 * (1.0 - shL) + (0.40 + 0.18 * nu.z) * ao);
  float path = thick * (1.0 + 1.0 / 0.86);
  // a part-filled cup keeps the tone of the full one: the tone is the taste, not the amount
  vec3 sig = uSigma * clamp((H - 0.075) / max(H - zl, 0.05), 1.0, 2.6);
  vec3 trans = glaze * exp(-sig * path);
  // a little body: the coffee scatters a touch of its own colour back
  vec3 body = vec3(0.006, 0.0022, 0.0014) * (1.0 - exp(-path * 2.0));
  col = (trans + body) * (1.0 - F) + env(pos, R, 1.0, 0.0) * F;

  // bubbles: tiny domes, each with a bright point of window and a darker rim
  vec4 b = bubble(p, rl);
  if (b.w > 0.0) {
    float dd = b.w;
    float rim = smoothstep(0.55, 1.0, dd);
    float edge = 1.0 - smoothstep(0.86, 1.0, dd);
    vec3 bcol = col * mix(1.65, 0.55, rim) + vec3(0.012, 0.005, 0.003);
    // the highlight sits toward the window
    vec2 tg = vec2(-dir.y, dir.x);
    vec2 w = tg * b.x - dir * b.y;
    float spark = 1.0 - smoothstep(0.14, 0.30, length(w - vec2(-0.36, 0.42)));
    bcol += vec3(0.42) * spark;
    col = mix(col, bcol, edge * 0.9);
  }
  // the meniscus line: the wall seen through the thinnest coffee, edge-on
  float lip = exp(-e / (m * 0.45));
  col = mix(col, litWall * 0.96, lip * 0.35);
  return vec4(col, 1.0);
}

vec3 toSRGB(vec3 c) { return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }

void main() {
  vec4 acc = vec4(0.0);
  float px = 2.0 * uExtent / uRes.x;
  int n = uSamples;
  for (int j = 0; j < 3; j++) {
    if (j >= n) break;
    for (int i = 0; i < 3; i++) {
      if (i >= n) break;
      vec2 off = (vec2(float(i), float(j)) + 0.5) / float(n) - 0.5;
      vec2 frag = gl_FragCoord.xy + off;
      vec2 p = (frag / uRes * 2.0 - 1.0) * uExtent;
      vec4 c = shade(p, px);
      // average in sRGB-ish space for clean edges
      acc += vec4(toSRGB(c.a > 0.0 ? c.rgb / max(c.a, 1e-4) : vec3(0.0)) * c.a, c.a);
    }
  }
  acc /= float(n * n);
  float dither = (hash(gl_FragCoord.xy + uSeed) - 0.5) / 255.0;
  outColor = vec4(acc.rgb + dither * acc.a, acc.a);
}
`
