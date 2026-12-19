// The bottle: a dense lathe mesh whose fragment shader traces each pixel through the real optics.
//
//   outer glass  Fresnel reflection of the rig (blurred by frost), refraction into the glass;
//                condensation perturbs the normal (beads and drops are tiny lenses)
//   the wall     green tint by path length; total internal reflection at grazing angles is what
//                makes thick glass's dark and bright edge bands
//   the cavity   air or beer, split by the moving surface (bulk plane + standing waves + ripples
//                + a meniscus). Beer absorbs (Beer–Lambert: pale where thin, amber where thick),
//                scatters a little (haze), carries bubbles and fine fizz. Its surface mirrors
//                from below (TIR: the silver band at every beer's waterline). Foam sits on top.
//   out the back the far wall, then the rig: the hidden card behind makes the beer glow.
//
// Everything is in bottle space, millimetres, y up the axis. The profile is a baked const array
// (profileGLSL), so it costs no uniforms; bubbles and drops are small uniform arrays.
import { COMMON } from './common.glsl.js'

export const NB = 64 // hero bubbles
export const ND = 32 // big condensation drops

export const BOTTLE_VERT = /* glsl */ `
out vec3 vPos;
void main() {
  vPos = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

export function bottleFrag(profileChunk) {
  return /* glsl */ `
${profileChunk}
${COMMON}
#define NB ${NB}
#define ND ${ND}

uniform vec3 uCam;      // camera, bottle space
uniform float uTime;
uniform float uPixMM;   // one pixel, in mm at the bottle
uniform vec4 uSurf;     // up normal, plane offset (beer where dot(p,n) < w + h)
uniform vec3 uE1;
uniform vec3 uE2;
uniform vec4 uFoot;     // s0, sLen, t0, tLen
uniform vec4 uModes[2];
uniform vec4 uRipple;   // amp mm, k 1/mm, omega, time
uniform vec4 uBeer;     // absorption per mm (rgb), haze
uniform vec3 uBeerSca;  // haze colour
uniform vec4 uFoam;     // foam 0..1, fizz density, fizz size, meniscus mm
uniform vec3 uFizzOff;  // the fizz field's rise, integrated on the CPU
uniform vec4 uGlass;    // absorption per mm (rgb), unused
uniform vec4 uCold;     // frost, beads, bead scale, unused
uniform vec4 uBub[NB];
uniform vec4 uDrop[ND];
uniform vec4 uTrail[ND];
uniform float uQuality; // 0.5..1: trims the costliest loops when the phone runs slow
uniform float uGush;    // 0..1: foam surging up the neck after the cap pops
uniform float uEmboss;  // 0 smooth, 1 ribbed, 2 diamond band, 3 hobnail, 4 swirl, 5 hammered, 6 facets, 7 waves
uniform float uEmbossDepth; // 1 = pressed glass; more is bolder than real
uniform vec2 uTextBand; // px from the bottom of the view where words sit, how much to soften under them

in vec3 vPos;
layout(location = 0) out highp vec4 fragColor;

vec4 prof(float y) {
  float f = clamp(y / PROF_DY, 0.0, float(NP - 1) - 0.001);
  int i = int(f);
  return mix(PROF[i], PROF[i + 1], f - float(i));
}

vec3 nOuter(vec3 p) {
  vec4 pr = prof(p.y);
  float r = max(length(p.xz), 1e-4);
  if (p.y < 0.05 && r < PROF[0].x - 0.05) return vec3(0.0, -1.0, 0.0);
  return normalize(vec3(p.x / r, -pr.z, p.z / r));
}
vec3 nInner(vec3 p) {
  vec4 pr = prof(p.y);
  float r = max(length(p.xz), 1e-4);
  return normalize(vec3(p.x / r, -pr.w, p.z / r));
}

// First crossing of the surface of revolution (comp 0 outer, 1 inner) for t in (tmin, tmax).
// Cones between profile samples; only the samples in the ray's height range are visited, in ray
// order, so the first hit found is the nearest.
float hitRev(vec3 o, vec3 d, int comp, float tmin, float tmax) {
  float ya = o.y + d.y * tmin;
  float yb = o.y + d.y * tmax;
  float lo = clamp(min(ya, yb), 0.0, PROF_H);
  float hi = clamp(max(ya, yb), 0.0, PROF_H);
  int i0 = clamp(int(floor(lo / PROF_DY)), 0, NP - 2);
  int i1 = clamp(int(floor(hi / PROF_DY)), 0, NP - 2);
  int stp = d.y >= 0.0 ? 1 : -1;
  int i = d.y >= 0.0 ? i0 : i1;
  int count = abs(i1 - i0) + 1;
  float best = 1e9;
  for (int k = 0; k < 200; k++) {
    if (k >= count) break;
    vec4 A0 = PROF[i];
    vec4 A1 = PROF[i + 1];
    float r0 = comp == 0 ? A0.x : A0.y;
    float r1 = comp == 0 ? A1.x : A1.y;
    if (r0 > 0.0 || r1 > 0.0) {
      float y0 = float(i) * PROF_DY;
      float b = (r1 - r0) / PROF_DY;
      float a = r0 - b * y0;
      float ry = a + b * o.y;
      float qa = d.x * d.x + d.z * d.z - b * b * d.y * d.y;
      float qb = 2.0 * (o.x * d.x + o.z * d.z - b * d.y * ry);
      float qc = o.x * o.x + o.z * o.z - ry * ry;
      float t1 = 1e9;
      float t2 = 1e9;
      if (abs(qa) > 1e-10) {
        float disc = qb * qb - 4.0 * qa * qc;
        if (disc >= 0.0) {
          float sq = sqrt(disc);
          float q = -0.5 * (qb + (qb >= 0.0 ? sq : -sq));
          t1 = q / qa;
          t2 = abs(q) > 1e-12 ? qc / q : 1e9;
        }
      } else if (abs(qb) > 1e-10) {
        t1 = -qc / qb;
      }
      float ta = min(t1, t2);
      float tb = max(t1, t2);
      float y1 = y0 + PROF_DY;
      float yy = o.y + d.y * ta;
      if (ta > tmin && ta < tmax && yy >= y0 - 1e-3 && yy <= y1 + 1e-3 && a + b * yy >= 0.0) best = ta;
      if (best > 1e8) {
        yy = o.y + d.y * tb;
        if (tb > tmin && tb < tmax && yy >= y0 - 1e-3 && yy <= y1 + 1e-3 && a + b * yy >= 0.0) best = tb;
      }
    }
    if (best < 1e8) break;
    i += stp;
  }
  return best;
}

// ---------------------------------------------------------------------------------------------
// The beer's surface
// ---------------------------------------------------------------------------------------------
float surfH(vec3 p) {
  float s = dot(p, uE1);
  float t = dot(p, uE2);
  float u = (s - uFoot.x) / uFoot.y;
  float w = (t - uFoot.z) / uFoot.w;
  float cu1 = cos(PI * u);
  float cu2 = cos(2.0 * PI * u);
  float cu3 = cos(3.0 * PI * u);
  float cu4 = cos(4.0 * PI * u);
  float cu5 = cos(5.0 * PI * u);
  float cw1 = cos(PI * w);
  float cw2 = cos(2.0 * PI * w);
  vec4 m0 = uModes[0];
  vec4 m1 = uModes[1];
  float h = m0.x * cu2 + m0.y * cu3 + m0.z * cu4 + m0.w * cu1 * cw1
          + m1.x * cw2 + m1.y * cu2 * cw1 + m1.z * cu5 + m1.w * cu1 * cw2;
  float rt = uRipple.w;
  float k = uRipple.y;
  h += uRipple.x * (0.55 * sin(s * k + rt * uRipple.z)
                  + 0.35 * sin((0.62 * s + 0.78 * t) * k * 1.37 - rt * uRipple.z * 1.21)
                  + 0.3 * sin((-0.5 * s + 0.86 * t) * k * 0.81 + rt * uRipple.z * 0.93));
  float wall = prof(p.y).y - length(p.xz);
  h += uFoam.w * exp(-max(wall, 0.0) / 1.1);
  return h;
}
float surfF(vec3 p) { return dot(p, uSurf.xyz) - uSurf.w - surfH(p); }
vec3 surfNormal(vec3 p) {
  float e = 0.3;
  float a = surfH(p + uE1 * e) - surfH(p - uE1 * e);
  float b = surfH(p + uE2 * e) - surfH(p - uE2 * e);
  return normalize(uSurf.xyz - uE1 * (a / (2.0 * e)) - uE2 * (b / (2.0 * e)));
}
float surfaceCross(vec3 p, vec3 d, float tmax) {
  float fPrev = surfF(p);
  float tPrev = 0.0;
  for (int i = 1; i <= 7; i++) {
    float t = tmax * float(i) / 7.0;
    float f = surfF(p + d * t);
    if ((f < 0.0) != (fPrev < 0.0)) {
      float a = tPrev;
      float b = t;
      float fa = fPrev;
      float fb = f;
      for (int k = 0; k < 7; k++) {
        float m = a + (b - a) * clamp(fa / (fa - fb), 0.12, 0.88);
        float fm = surfF(p + d * m);
        if ((fm < 0.0) == (fa < 0.0)) { a = m; fa = fm; } else { b = m; fb = fm; }
      }
      return 0.5 * (a + b);
    }
    tPrev = t;
    fPrev = f;
  }
  return -1.0;
}

// ---------------------------------------------------------------------------------------------
// Inside the beer
// ---------------------------------------------------------------------------------------------
vec3 sparkleColor() {
  return uRigWarm * (uRigI.x * 0.9 + uRigI.y * 0.6 + uRigI.w * 0.3) + uRigCard * (uRigI.z * 0.9);
}

// Hero bubbles (the CPU's strings) and the fine fizz field, along one beer stretch.
void shadeBeer(vec3 p, vec3 d, float L, inout vec3 thr, inout vec3 acc) {
  float px = uPixMM * 0.75;
  vec3 spark = sparkleColor();
  for (int i = 0; i < NB; i++) {
    vec4 b = uBub[i];
    if (b.w <= 0.0) continue;
    vec3 oc = b.xyz - p;
    float tc = dot(oc, d);
    if (tc < 0.0 || tc > L) continue;
    vec3 cp = p + d * tc - b.xyz;
    float dist = length(cp);
    float r = b.w;
    float cov = smoothfall(r - px, r + px, dist);
    if (cov <= 0.0) continue;
    vec3 nb = normalize(cp - d * sqrt(max(r * r - dist * dist, 0.0)) + vec3(1e-5));
    float ring = smoothstep(0.3, 0.95, dist / r);
    vec3 att = exp(-(uBeer.rgb + 0.04 * uBeer.w * uBeer.w) * tc);
    vec3 refl = envB(reflect(d, nb), 0.1);
    acc += thr * att * cov * (mix(0.5, 1.0, ring) * refl + spark * 0.05);
    thr *= 1.0 - cov * 0.55 * ring;
  }
  // fine fizz: one point per 3.2 mm cell, rising with the beer's up (offset integrated on the CPU)
  float dens = uFoam.y;
  if (dens > 0.001) {
    float cell = 3.2;
    float rr = 0.15 * uFoam.z;
    float stepL = 2.4;
    int n = int(min(28.0 * uQuality, ceil(L / stepL)));
    for (int i = 0; i < 28; i++) {
      if (i >= n) break;
      float t = (float(i) + 0.5) * stepL;
      vec3 q = p + d * t - uFizzOff;
      vec3 c = floor(q / cell);
      vec3 h = hash33(c);
      if (fract(h.x * 7.13 + h.y) > dens * 0.28) continue;
      vec3 pt = (c + 0.2 + 0.6 * h) * cell + uFizzOff;
      vec3 oc = pt - p;
      float tc = dot(oc, d);
      if (tc < 0.0 || tc > L) continue;
      float dist = length(p + d * tc - pt);
      float cov = smoothfall(rr - px, rr + px, dist);
      if (cov <= 0.0) continue;
      acc += thr * exp(-uBeer.rgb * tc) * cov * spark * (0.35 + 0.9 * h.z);
    }
  }
  // haze: a little single scattering, lit mostly by the card through the beer
  // light focused by the moving surface: faint caustic filaments drifting through the beer.
  // Sampled in the bottle's own x/y (the bottle only ever turns about the view axis, so this
  // plane always faces the lens; a chord's midpoint would collapse onto the axis plane)
  vec3 mid = p + d * (0.5 * L);
  vec2 cq = vec2(mid.x * 0.11, mid.y * 0.07 - uTime * 0.12);
  float c1 = vnoise3(vec3(cq, uTime * 0.05));
  float c2 = vnoise3(vec3(cq * 2.3 + 7.1, uTime * 0.09));
  float caustic = pow(1.0 - abs(2.0 * c1 - 1.0), 5.0) * 0.7 + pow(1.0 - abs(2.0 * c2 - 1.0), 7.0) * 0.5;
  vec3 tr0 = exp(-uBeer.rgb * 0.5 * L);
  acc += thr * tr0 * uRigCard * (uRigI.z * 0.16 * caustic * (0.4 + 0.6 * uRipple.x / 0.3 + 0.5));
  // haze scatters light in AND out: what's behind a hazy beer fades
  vec3 tr = exp(-uBeer.rgb * L);
  float sig = 0.04 * uBeer.w * uBeer.w;
  vec3 light = uRigCard * (uRigI.z * 1.1) + uRigWarm * (uRigI.x * 0.25 + uRigI.y * 0.2);
  acc += thr * uBeerSca * light * (1.0 - exp(-sig * L)) * mix(vec3(1.0), tr, 0.55);
  thr *= tr * exp(-sig * L);
}

// Foam floats on the beer: a slab of thickness T above the surface, thicker against the glass
// (it clings there), with a bubbly top. Integrated along every stretch of air, so it shows as a
// white band from the side and as a creamy sheet from above.
float foamThickness(vec3 p) {
  float f = uFoam.x;
  float wall = prof(p.y).y - length(p.xz);
  float cling = exp(-max(wall, 0.0) / 3.0);
  float lumpy = 0.75 + 0.5 * vnoise3(p * 0.18 + uFizzOff * 0.02);
  // after the cap pops, the foam climbs: a tall column that collapses over a few seconds
  // (only when the neck points up: lying flat, a gush would fill the whole bottle white)
  float neckUp = smoothstep(0.35, 0.8, uSurf.y);
  return f * 6.5 * (1.0 + 1.8 * cling) * lumpy + uGush * neckUp * 85.0 * (0.85 + 0.3 * lumpy);
}
void foamAir(vec3 p, vec3 d, float L, inout vec3 thr, inout vec3 acc) {
  if (uFoam.x <= 0.002 && uGush <= 0.002) return;
  // height above the surface is near-linear along one stretch of air
  float f0 = surfF(p);
  float f1 = surfF(p + d * L);
  float df = (f1 - f0) / max(L, 1e-4);
  // thickness where the ray meets the slab (evaluating it at an end flipped between pixels)
  float tMeet = abs(df) > 1e-5 ? clamp(-f0 / df, 0.0, L) : 0.5 * L;
  float T = foamThickness(p + d * tMeet);
  if (T < 0.05) return;
  float ta;
  float tb;
  if (abs(df) < 1e-5) {
    if (f0 < 0.0 || f0 > T) return;
    ta = 0.0;
    tb = L;
  } else {
    float t0 = (0.0 - f0) / df;
    float t1 = (T - f0) / df;
    ta = clamp(min(t0, t1), 0.0, L);
    tb = clamp(max(t0, t1), 0.0, L);
  }
  float path = tb - ta;
  if (path <= 1e-3) return;
  // lit like a white cloud: brightest toward the top softbox
  vec3 lit = uRigWarm * (uRigI.x * 1.35 + uRigI.w * 1.6 + uRigI.y * 0.8) + uRigCard * (uRigI.z * 0.9);
  vec3 beerTint = exp(-uBeer.rgb * 6.0);
  // four steps through the slab: wet and translucent at the bottom, dense and white above,
  // a soft top
  float dt = path / 4.0;
  for (int i = 0; i < 4; i++) {
    float t = ta + (float(i) + 0.5) * dt;
    float h = f0 + df * t;
    float wet = smoothstep(0.4, 2.2, h);
    float dens = mix(0.3, 0.75, wet) * smoothfall(T - 1.5, T, h);
    float op = 1.0 - exp(-dens * dt);
    // bubbly: big soft cells with darker gaps, finer ones inside; lit from above, so a tall
    // column (after the cap pops) shades a little toward its foot
    vec3 fp = (p + d * t) + uFizzOff * 0.05;
    float tex = 0.6 + 0.26 * vnoise3(fp * 0.9) + 0.14 * vnoise3(fp * 3.1);
    float fall = mix(0.78, 1.0, sat(h / max(T, 1e-3)));
    vec3 col = mix(beerTint, vec3(1.0), wet) * vec3(0.99, 0.96, 0.9) * lit * tex * fall;
    acc += thr * op * col;
    thr *= 1.0 - op;
  }
}

#define M_GLASS 0
#define M_AIR 1
#define M_BEER 2

vec3 linerColor() { return uRigWarm * 0.025 + vec3(0.01); }

vec3 traceInside(vec3 p, vec3 d) {
  vec3 thr = vec3(1.0);
  vec3 acc = vec3(0.0);
  int med = M_GLASS;
  float cardW = uCardLeak;
  for (int ev = 0; ev < 12; ev++) {
    if (max(thr.r, max(thr.g, thr.b)) < 0.02) break;
    if (med == M_GLASS) {
      float tIn = hitRev(p, d, 1, 1e-3, 420.0);
      float tOut = hitRev(p, d, 0, 1e-3, 420.0);
      if (d.y < 0.0) {
        float tb = -p.y / d.y;
        vec3 q = p + d * tb;
        if (tb > 1e-3 && length(q.xz) < PROF[0].x) tOut = min(tOut, tb);
      }
      if (tIn < tOut) {
        p += d * tIn;
        thr *= exp(-uGlass.rgb * tIn);
        if (p.y > CAV_Y1 - 1.2) { acc += thr * linerColor(); break; }
        vec3 n = nInner(p);
        bool beer = surfF(p) < 0.0;
        float n2 = beer ? 1.333 : 1.0;
        vec3 t = refract(d, n, 1.52 / n2);
        if (dot(t, t) < 1e-6) { d = reflect(d, n); continue; }
        float F = fresnelD(-dot(d, n), 1.52, n2);
        acc += thr * F * envC(reflect(d, n), 0.05, cardW) * 0.4;
        thr *= 1.0 - F;
        d = normalize(t);
        p += d * 1e-3;
        med = beer ? M_BEER : M_AIR;
        if (beer) cardW = 1.0;
      } else {
        if (tOut > 1e8) break;
        p += d * tOut;
        thr *= exp(-uGlass.rgb * tOut);
        vec3 n = nOuter(p);
        vec3 t = refract(d, -n, 1.52);
        if (dot(t, t) < 1e-6) { d = reflect(d, -n); continue; }
        float F = fresnelD(dot(d, n), 1.52, 1.0);
        acc += thr * (1.0 - F) * envC(normalize(t), 0.0, cardW);
        thr *= F;
        d = reflect(d, -n);
      }
    } else {
      float tW = hitRev(p, d, 1, 1e-3, 420.0);
      if (tW > 1e8) break;
      float tS = surfaceCross(p, d, tW);
      float seg = tS > 0.0 ? tS : tW;
      if (med == M_BEER) shadeBeer(p, d, seg, thr, acc);
      else foamAir(p, d, seg, thr, acc);
      p += d * seg;
      if (tS > 0.0) {
        vec3 ns = surfNormal(p);
        if (med == M_BEER) {
          vec3 t = refract(d, -ns, 1.333);
          if (dot(t, t) < 1e-6) { d = reflect(d, -ns); p += d * 1e-3; continue; }
          float F = fresnelD(dot(d, ns), 1.333, 1.0);
          // the reflected part heads back down through the beer: a cheap estimate of where it ends
          vec3 rd = reflect(d, -ns);
          acc += thr * F * envB(rd, 0.15) * exp(-uBeer.rgb * 30.0);
          thr *= 1.0 - F;
          d = normalize(t);
          med = M_AIR;
        } else {
          float F = fresnelD(-dot(d, ns), 1.0, 1.333);
          acc += thr * F * envC(reflect(d, ns), 0.05, cardW) * 0.7;
          thr *= 1.0 - F;
          d = normalize(refract(d, ns, 1.0 / 1.333));
          med = M_BEER;
          cardW = 1.0;
        }
        p += d * 1e-3;
        continue;
      }
      if (p.y > CAV_Y1 - 1.2) { acc += thr * linerColor(); break; }
      vec3 n = nInner(p);
      float n1 = med == M_BEER ? 1.333 : 1.0;
      vec3 t = refract(d, -n, n1 / 1.52);
      if (dot(t, t) < 1e-6) { d = reflect(d, -n); p += d * 1e-3; continue; }
      thr *= 1.0 - fresnelD(dot(d, n), n1, 1.52);
      d = normalize(t);
      p += d * 1e-3;
      med = M_GLASS;
    }
  }
  return acc;
}

// ---------------------------------------------------------------------------------------------
// Condensation on the outside: mist (frost), beads (two sizes), the simulated drops and the
// clear trails they wipe. Returns the perturbed normal, frost and how much is under water.
// ---------------------------------------------------------------------------------------------
struct Cold { vec3 n; float frost; float wet; float q; };

void beadLayer(vec2 uv, float cell, float dens, float rmin, float rmax, float px,
               inout vec2 g, inout float cover, inout float halo, inout float micro, inout float q) {
  vec2 c = floor(uv / cell);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 cc = c + vec2(float(i), float(j));
      vec4 h = hash42(cc + vec2(cell * 13.0, 0.0));
      if (h.w > dens) continue;
      vec2 ctr = (cc + 0.15 + 0.7 * h.xy) * cell;
      float r = mix(rmin, rmax, h.z * h.z);
      vec2 rel = uv - ctr;
      float d = length(rel);
      // too small to resolve: it only adds to the mist, never a lone bright or dark pixel
      float resolve = smoothstep(1.5 * uPixMM, 2.5 * uPixMM, r);
      float cov = smoothfall(r - px, r + px, d);
      micro = max(micro, cov * (1.0 - resolve));
      cov *= resolve;
      if (cov > cover) {
        // a spherical cap with a ~45 deg contact angle: slope d / sqrt(R^2 - d^2), R = r / sin 45 deg
        float s = min(d, r * 0.97) / sqrt(max(2.0 * r * r - d * d, 1e-4));
        g = rel / max(d, 1e-4) * s * cov;
        cover = cov;
        q = d / r;
      }
      halo = max(halo, smoothfall(r, r * 1.9, d) * resolve);
    }
  }
}

Cold condense(vec3 P, vec3 N, float ro) {
  Cold c;
  c.n = N;
  c.frost = 0.0;
  c.wet = 0.0;
  c.q = 0.0;
  if (uCold.x <= 0.001 && uCold.y <= 0.001) {
    bool anyDrop = false;
    for (int i = 0; i < ND; i++) if (uDrop[i].z > 0.0 || uTrail[i].z > 0.0) anyDrop = true;
    if (!anyDrop) return c;
  }
  float phi = atan(P.x, P.z);
  vec2 uv = vec2(phi * ro, P.y);
  vec3 tP = normalize(vec3(cos(phi), 0.0, -sin(phi)));
  vec3 tY = normalize(cross(N, tP));
  if (tY.y < 0.0) tY = -tY;
  float px = uPixMM * 0.6;
  vec2 g = vec2(0.0);
  float cover = 0.0;
  float halo = 0.0;
  float wipe = 0.0;
  float micro = 0.0;
  float q = 0.0;
  // the simulated drops and their trails
  for (int i = 0; i < ND; i++) {
    vec4 dr = uDrop[i];
    vec4 tr = uTrail[i];
    vec2 B = vec2(wrapPi(dr.x - phi) * ro, dr.y - P.y);
    if (tr.z > 0.0) {
      vec2 A = vec2(wrapPi(tr.x - phi) * ro, tr.y - P.y);
      vec2 ab = B - A;
      float hh = clamp(dot(-A, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
      float dl = length(-A - ab * hh);
      wipe = max(wipe, tr.z * smoothfall(tr.w * 0.5, tr.w * 1.05, dl));
    }
    if (dr.z > 0.0) {
      vec2 rel = -B;
      rel.y /= dr.w;
      float d = length(rel);
      float r = dr.z;
      float cov = smoothfall(r - px, r + px, d);
      if (cov > cover) {
        float s = min(d, r * 0.97) / sqrt(max(2.0 * r * r - d * d, 1e-4));
        g = rel / max(d, 1e-4) * s * cov;
        cover = cov;
        q = d / r;
      }
      halo = max(halo, smoothfall(r, r * 2.2, d));
    }
  }
  // procedural beads: small and medium (none inside a fresh trail)
  float dens = uCold.y * (1.0 - 0.85 * wipe);
  if (uQuality > 0.7) beadLayer(uv, 1.3 * uCold.z, dens * 0.6, 0.14, 0.42, px, g, cover, halo, micro, q);
  else micro = uCold.y * 0.35;
  beadLayer(uv, 3.8 * uCold.z, dens * 0.42, 0.5, 1.4, px, g, cover, halo, micro, q);
  c.n = normalize(N + (tP * g.x + tY * g.y));
  c.wet = cover;
  c.q = q;
  float mist = uCold.x * (0.74 + 0.5 * (vnoise3(vec3(uv * 0.06, 2.7)) - 0.5));
  // unresolved beads thicken the mist (and the beads that are resolved clear it around them)
  mist = sat(mist + uCold.y * micro * 0.35);
  c.frost = mist * (1.0 - wipe) * (1.0 - 0.8 * halo) * (1.0 - cover);
  return c;
}

// Embossing pressed into the glass: a normal pattern on the outer surface only, so it bends the
// light and whatever is seen through it (the beer, the far wall) without changing the outline.
// g is the surface's slope along the girth (x) and up the bottle (y).
vec3 emboss(vec3 P, vec3 N, float ro) {
  if (uEmboss < 0.5) return N;
  float phi = atan(P.x, P.z);
  vec3 tP = normalize(vec3(cos(phi), 0.0, -sin(phi)));
  vec3 tY = normalize(cross(N, tP));
  if (tY.y < 0.0) tY = -tY;
  float y = P.y;
  float rr = max(ro, 6.0);
  float body = smoothstep(BODY_Y.x + 2.0, BODY_Y.x + 10.0, y) * smoothfall(BODY_Y.y - 12.0, BODY_Y.y - 2.0, y);
  vec2 g = vec2(0.0);
  float px = uPixMM;
  if (uEmboss < 1.5) {
    // ribbed: 28 rounded flutes round the body (about 7 mm apart)
    float a = phi * 28.0;
    g.x = 0.34 * sin(a) * body;
  } else if (uEmboss < 2.5) {
    // diamond band: crossed ridges (4.2 mm pitch) in a band below the shoulder
    float band = smoothstep(BODY_Y.y - 36.0, BODY_Y.y - 32.0, y) * smoothfall(BODY_Y.y - 12.0, BODY_Y.y - 8.0, y);
    float s = phi * ro;
    float k = 2.0 * PI / 4.2;
    float u1 = sin((s + y) * k);
    float u2 = sin((s - y) * k);
    g = vec2(u1 + u2, u1 - u2) * 0.2 * band;
  } else if (uEmboss < 3.5) {
    // hobnail: shallow cups on a staggered 7 mm grid
    float s = phi * ro;
    float cs = 7.0;
    vec2 q = vec2(s, y) / cs;
    q.x += 0.5 * mod(floor(q.y), 2.0);
    vec2 c = floor(q) + 0.5;
    vec2 rel = (q - c) * cs;
    float d = length(rel);
    float r = 2.6;
    float cup = smoothfall(r - 0.4 - px, r + 0.2 + px, d);
    g = -rel / r * 0.42 * cup * body;
  } else if (uEmboss < 4.5) {
    // swirl: 18 flutes twisting up the body and on over the shoulder, a sharp crest leaning
    // into a soft trough (the second harmonic), like blown optic glass
    float n = 18.0;
    float a = phi * n + y * (n / rr) * 0.85;
    float dh = cos(a) + 0.7 * cos(2.0 * a);
    float m = smoothstep(BODY_Y.x + 2.0, BODY_Y.x + 12.0, y) * smoothfall(BODY_Y.y + 10.0, BODY_Y.y + 26.0, y);
    // where the shoulder narrows the flutes crowd together: fade them before they're finer
    // than a few pixels (they sparkled)
    m *= smoothfall(1.0, 1.6, (n / rr) * px); // (2 pi / that) is the flutes' spacing in pixels
    g = -0.62 * dh * vec2(n / rr, (n / rr) * 0.85) * m;
  } else if (uEmboss < 5.5) {
    // hammered: soft oval facets in 12 staggered columns, crisp ridges where they meet (the
    // nearest of the neighbouring cell centres: a Voronoi of concave lenses)
    float N12 = 14.0;
    float W = 2.0 * PI * rr / N12;
    float H = 12.0;
    vec2 q = vec2(phi / (2.0 * PI) * N12, y / H);
    vec2 best = vec2(0.0);
    float bd = 1e9;
    for (int i = -1; i <= 1; i++) {
      for (int j = -1; j <= 1; j++) {
        float cx = floor(q.x) + float(i);
        float off = 0.5 * mod(cx, 2.0);
        float cy = floor(q.y - off) + float(j) + off;
        vec2 rel = vec2((q.x - cx - 0.5) * W, (q.y - cy - 0.5) * H);
        float d = dot(rel, rel * vec2(1.0, 0.72));
        if (d < bd) {
          bd = d;
          best = rel;
        }
      }
    }
    g = -best * vec2(1.0, 0.72) * 0.05 * body;
  } else if (uEmboss < 6.5) {
    // cut facets: 16 flat panels round the body, a polished line where they meet
    float D = 2.0 * PI / 16.0;
    float f = fract(phi / D + 0.5);
    float delta = (0.5 - f) * D;
    float w = max(px * 1.4 / (rr * D), 1e-3);
    delta *= sat(min(f, 1.0 - f) / w);
    g.x = tan(delta) * 2.2 * body;
  } else {
    // waves: rings round the body, 9 mm apart, rising and falling five times round
    float k = 2.0 * PI / 9.0;
    float a = y * k + 1.3 * sin(phi * 5.0 + y * 0.05);
    float c = cos(a);
    g = vec2(c * 1.3 * 5.0 * cos(phi * 5.0 + y * 0.05) / rr, c * k) * 0.62 * body;
  }
  g *= uEmbossDepth;
  return normalize(N + tP * g.x + tY * g.y);
}

void main() {
  vec4 pr = prof(vPos.y);
  vec3 P = vPos;
  float rho = length(P.xz);
  bool base = vPos.y < 0.04 && rho < PROF[0].x - 0.05;
  if (!base && rho > 1e-3) P.xz *= pr.x / rho;
  vec3 V = normalize(P - uCam);
  vec3 N = nOuter(P);
  if (dot(N, V) > 0.0) N = -N;
  N = emboss(P, N, pr.x);
  Cold c = condense(P, N, pr.x);
  float ci = sat(-dot(V, N));
  // beads fade out at grazing angles (they speckled the silhouette)
  vec3 Nn = normalize(mix(N, c.n, smoothstep(0.15, 0.45, ci)));
  if (dot(Nn, V) > -0.02) Nn = N;
  float F = fresnelD(ci, 1.0, 1.52);
  float blur = c.frost * 0.22;
  // the rings reflect off the glass itself; a water bead adds only its one catchlight
  vec3 refl = envC(reflect(V, N), blur, 0.25);
  refl += c.wet * rigTopB(reflect(V, Nn), 0.02) * 0.4;
  vec3 T = refract(V, Nn, 1.0 / 1.52);
  vec3 trans = traceInside(P + T * 1e-3, normalize(T));
  // a drop is a lens: its steep rim bends the view away to black
  trans *= 1.0 - 0.6 * c.wet * smoothstep(0.55, 1.0, c.q);
  // frost dims what's behind it, and turns silver toward the silhouette and the lights
  trans *= 1.0 - 0.35 * c.frost;
  // (face-on it adds almost nothing: a frost veil there washed the beer out)
  vec3 sheen = envC(reflect(V, N), 0.3, 0.0) * mix(0.003, 0.6, pow(1.0 - ci, 3.0));
  vec3 col = F * refl + (1.0 - F) * trans + c.frost * sheen;
  vec3 outc = outputColor(col);
  // words are printed on the picture at the foot of the island: when the bottle swings under
  // them, ease it down there (feathered, so no edge shows)
  if (uTextBand.x > 0.5) outc *= 1.0 - uTextBand.y * smoothfall(uTextBand.x * 0.55, uTextBand.x * 1.1, gl_FragCoord.y);
  fragColor = vec4(outc, 1.0);
}
`
}

export const CAP_VERT = /* glsl */ `
out vec3 vPos;
out vec3 vNrm;
void main() {
  vPos = position;
  vNrm = normal;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

export const CAP_FRAG = /* glsl */ `
${COMMON}
uniform vec3 uCam;
uniform vec4 uCap;   // colour (linear), metal 0..1
uniform vec2 uCapY;  // skirt bottom, top
uniform vec2 uTextBand;
in vec3 vPos;
in vec3 vNrm;
layout(location = 0) out highp vec4 fragColor;
void main() {
  vec3 V = normalize(vPos - uCam);
  vec3 N = normalize(vNrm);
  if (dot(N, V) > 0.0) N = -N;
  vec3 R = reflect(V, N);
  // brushed tin-plate: the skirt is brushed along the axis, the top plate in circles
  vec3 radial = normalize(vec3(vPos.x, 0.0, vPos.z) + vec3(1e-4, 0.0, 0.0));
  vec3 brush = abs(N.y) > 0.6 ? normalize(cross(N, radial)) : vec3(0.0, 1.0, 0.0);
  brush = normalize(brush - N * dot(brush, N) + vec3(1e-5));
  vec3 spec = vec3(0.0);
  // satin tin-plate: a blurred, brush-stretched reflection
  for (int i = 0; i < 5; i++) {
    float o = (float(i) - 2.0) * 0.16;
    spec += envC(normalize(R + brush * o), 0.22, 0.25);
  }
  spec *= 0.2;
  float ci = sat(-dot(V, N));
  vec3 metal = uCap.rgb * spec * 1.7 + uCap.rgb * (envC(N, 1.4, 0.2) * 0.25 + 0.012);
  vec3 diffuse = uCap.rgb * rigDiffuseB(N);
  float Fc = 0.04 + 0.96 * pow(1.0 - ci, 5.0);
  vec3 painted = diffuse + Fc * envC(R, 0.03, uCardLeak);
  vec3 col = mix(painted, metal, uCap.w);
  // crimp valleys sit in shadow; the rolled edge is darker still
  float phi = atan(vPos.x, vPos.z);
  float crimp = 0.5 + 0.5 * cos(21.0 * phi);
  float skirt = smoothfall(uCapY.y - 3.0, uCapY.y - 1.6, vPos.y);
  col *= mix(1.0, 0.62 + 0.38 * crimp, skirt);
  col *= mix(0.55, 1.0, smoothstep(uCapY.x, uCapY.x + 0.7, vPos.y));
  vec3 outc = outputColor(col);
  if (uTextBand.x > 0.5) outc *= 1.0 - uTextBand.y * smoothfall(uTextBand.x * 0.55, uTextBand.x * 1.1, gl_FragCoord.y);
  fragColor = vec4(outc, 1.0);
}
`
