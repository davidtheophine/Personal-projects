import { useLayoutEffect, useRef } from "react"
import {
  AddEquation,
  AgXToneMapping,
  BackSide,
  CircleGeometry,
  Color,
  CustomBlending,
  DataTexture,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NeutralToneMapping,
  NoColorSpace,
  OneFactor,
  PMREMGenerator,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  Scene,
  ShaderChunk,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
} from "three"
import type { BufferGeometry, MeshPhysicalMaterialParameters } from "three"
import { DOLLAR_PATH, W_PATH, band, faceRelief } from "./coinFaces"
import type { CoinPose } from "./coinMotion"

/**
 * The Wealthsimple coin as a real object, after the gold coin at the foot of the app's Home screen: a champagne gold
 * body turned with a narrow polished rim, a soft bevel into the face and a fine raised ring inside it, the serif W CUT
 * INTO one face and the $ into the other (chamfered walls, one side of each stroke catching the light, the other
 * falling dark), lit by a photographer's studio (big soft boxes, reflected: the metal's colour is all reflection) and
 * filmed by three.js over the lockup. A thin film on the metal shimmers through magenta, teal and chartreuse only
 * while the coin turns against the light; face-on and at rest it is plain gold. The camera looks straight down at the
 * page, its lens shifted so that the page (z = 0) fills the frame px for px: the type under it stays flat, and the
 * coin, rising toward the camera, grows.
 *
 * On the page, ray-traced: its shadow (rays from each point toward the key light, a small disc, and the sky above, a
 * wide one, asking the coin's true shape where it is now: soft and far while it's high, dark where it touches), and
 * the key light it throws back, a caustic (its polished surfaces mapped onto the page as the reflected rays land, as
 * bright as they are focused): a crisp golden line in the shadow at its rim once it lies on the page.
 */

/** where the camera hangs over the page (page px from the frame's centre, y up), and how high */
export const LENS = { x: 0, y: -420, dist: 2015 }
/** the coin: radius and half its thickness, page px */
export const COIN_SIZE = { r: 101, h: 7 }
/** the key light, as the phones' shadows have it: from the upper left, high (68°); shadows fall down and right */
const KEY = (() => {
  const el = (68 * Math.PI) / 180
  const dir = new Vector2(-0.45, 0.89).normalize()
  return new Vector3(dir.x * Math.cos(el), dir.y * Math.cos(el), Math.sin(el))
})()

/** the look (read when the stage is built; the thin film per frame) */
export const LOOK = {
  /** the gold (the metal's own colour, which it tints its reflections with): honey where it mirrors the dimmer
      studio, champagne gold where the tone curve pales its bright overhead box (kept down, so it stays gold, not
      ivory); the rim the same metal */
  gold: "#eebb6c",
  rim: "#eebb6c",
  roughFace: 0.2,
  roughRim: 0.12,
  /** the most a pixel's spread of normals roughens it (its GGX alpha², added): its highlights even, never dashed */
  specAA: 0.18,
  /** the face (its radius, px) and the cut: its depth and the width of its chamfered walls; the bead inside the rim
      (its radius, width, height); the face's dome (degrees its normals lean out at its edge) */
  face: 96,
  depth: 2.2,
  wall: 2,
  ring: 91.5,
  ringW: 1.3,
  ringH: 0.4,
  /** the bead let go between these steps of a pixel across it (in its half-widths) */
  ringFade: [0.6, 1.1] as [number, number],
  dish: 4,
  /** the W's and the $'s size (px), as the badge lab sets them on the coin */
  wSize: 126,
  dSize: 128,
  /** the studio: the overhead box the face mirrors at rest; a ring of soft boxes round it, bright and dim by turns;
      a dark flag low on the camera's side (what turns it honey and bronze as it tips toward you); the room, the
      sky and the paper below */
  top: 3,
  /** its colour: a warm box, so the face at rest (all it mirrors) reads gold, not ivory, while the turns (the ring's
      boxes) keep their honey */
  topTint: [1, 0.99, 0.97] as [number, number, number],
  ring1: 4.95,
  ring2: 1.8,
  flag: 0.06,
  room: 0.35,
  sky: 0.6,
  paper: 0.85,
  env: 1,
  exposure: 1.1,
  /** the tone curve: AgX pales the brightest light toward white (the champagne at rest), Neutral keeps its hue */
  tone: "agx" as "neutral" | "agx",
  /** the thin film: how strong at most, over a band of tilts (degrees off face-on to the camera: rising from
      holoFrom to holoTo, gone from holoOff to holoEnd; gold below, toward edge-on pale), so it passes as the coin
      turns; its index; the path difference (nm, twice its optical thickness) the face's middle sees as the shimmer
      starts (second-order rose), and how much more across the band (on through magenta, violet, teal, green,
      chartreuse, rose to mint); how
      far toward the key it must lean (tipped away it stays honey and bronze); across the face the path varies by
      `spread` (nm), so a face is never one flat colour; how saturated and how bright its colours are (they replace
      the gold's own reflectance); on the rim */
  holo: 0.9,
  holoFrom: 26,
  holoTo: 36,
  holoOff: 60,
  holoEnd: 72,
  filmIOR: 1.45,
  film0: 1000,
  film1: 700,
  filmKey: 0.25,
  spread: 30,
  filmSat: 1,
  filmLift: 0,
  filmGain: 0.8,
  holoRim: 0.5,
  /** the film's hue put back after the tone curve: how much, its colourfulness (times the film's own, at most
      gradeCap of its lightness), how dark (of the lightness shown) */
  grade: 0.75,
  gradeSat: 1.8,
  gradeCap: 0.7,
  gradeDark: 0.95,
  /** and how much its lightness follows the film's own (its vivid orders darker than its pale ones) */
  gradeLum: 0.45,
  /** the darkest the page goes under the key light's shadow, and under the sky's; the key light's size (its angular
      radius, degrees: the shadow's softness grows with the coin's height) */
  shadowKey: 0.46,
  shadowSky: 0.5,
  keySize: 7,
  /** the caustic: how bright (of the key light's own on the paper) and its brightest (where it focuses) */
  caustic: 6,
  causticMax: 12,
  /** and the faintest of it shown (of the page's light): its spill below, none; it shows only with the coin near
      the page (full below causticNear px up, gone by causticFar) */
  causticFloor: 0.08,
  causticNear: 60,
  causticFar: 160,
  /** (the lab's: the caustic alone, this many times as bright) */
  debug: 0,
}

/** rays from each point of the page toward each light (a Vogel spiral over its disc) */
const SAMPLES = 48
/** the key light's disc, for the caustic: as many directions over it as passes */
const CAUSTIC_PASSES = 16

const SHADOW_FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uC;
  uniform vec3 uN;
  uniform float uR;
  uniform float uH;
  uniform vec3 uKey;
  uniform vec3 uKeyU;
  uniform vec3 uKeyV;
  uniform float uKeyK;
  uniform float uKeyI;
  uniform float uSkyK;
  uniform float uSkyI;
  uniform vec2 uDisc[N];
  uniform sampler2D uCaustic;
  uniform vec2 uRes;
  uniform float uDebug;
  uniform float uFloor;
  uniform float uGround;
  uniform vec2 uCRes;
  varying vec3 vP;

  // the ray p + s l (s ≥ 0) against the coin, a cylinder (centre uC, axis uN, radius uR, half-height uH) grown by
  // sig, its surface soft over sig on both sides (rim and faces): the part of the ray inside the slab |axial| < hh, and
  // its closest approach to the axis there
  float through(vec3 p, vec3 l, float sig, float hh, bool faces) {
    vec3 cp = uC - p;
    float dn = dot(cp, uN);
    float ln = dot(l, uN);
    float s0;
    float s1;
    if (abs(ln) < 1e-4) {
      if (abs(dn) > hh) return 0.0;
      s0 = 0.0;
      s1 = 4000.0;
    } else {
      float a = (dn - hh) / ln;
      float b = (dn + hh) / ln;
      s0 = min(a, b);
      s1 = max(a, b);
      if (s1 <= 0.0) return 0.0;
      s0 = max(s0, 0.0);
    }
    vec3 A = p + l * s0 - uC;
    vec3 AB = l * (s1 - s0);
    vec3 Ap = A - dot(A, uN) * uN;
    vec3 ABp = AB - dot(AB, uN) * uN;
    float u = clamp(-dot(Ap, ABp) / max(dot(ABp, ABp), 1e-6), 0.0, 1.0);
    float rho = length(Ap + ABp * u);
    float rim = 1.0 - smoothstep(uR - sig, uR + sig, rho);
    return faces ? rim * (1.0 - smoothstep(uH - sig, uH + sig, abs(dot(A + AB * u, uN)))) : rim;
  }

  // how much of the ray the coin stops, soft over a sample's own blur (the gap between samples where the ray meets
  // the coin): through the slab itself (soft at the rim), or past its faces (soft across them, which matters when the
  // coin is edge-on to the light: its shadow a thin band)
  float hit(vec3 p, vec3 l, float k) {
    float sig = 0.45 + max(0.0, dot(uC - p, l)) * k * 0.26;
    return max(through(p, l, sig, uH, false), through(p, l, sig, uH + sig, true));
  }

  float cover(vec3 p, vec3 L, vec3 U, vec3 V, float k) {
    float c = 0.0;
    for (int i = 0; i < N; i++) {
      vec3 l = normalize(L + k * (uDisc[i].x * U + uDisc[i].y * V));
      c += hit(p, l, k);
    }
    return c / float(N);
  }

  void main() {
    vec3 p = vec3(vP.xy, 0.0);
    float tk = 1.0;
    float ts = 1.0;
    float reach = uR + uH;
    // only near where each shadow can fall
    vec2 fk = uC.xy - uKey.xy * (uC.z / uKey.z);
    if (length(p.xy - fk) < reach / uKey.z + (uC.z + uR) * uKeyK * 1.6 / uKey.z + 6.0) tk = 1.0 - uKeyI * cover(p, uKey, uKeyU, uKeyV, uKeyK);
    if (uSkyI > 0.0 && length(p.xy - uC.xy) < reach + (uC.z + uR) * uSkyK * 1.3 + 6.0) ts = 1.0 - uSkyI * cover(p, vec3(0.0, 0.0, 1.0), vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), uSkyK);
    // the light the page has, as it shows it (sRGB): the light its shadow leaves, and the key light the coin throws
    // back onto it (linear, added before the page's curve; on white paper in full light it can add nothing)
    float lit = tk * ts;
    // (four taps, a texel apart: the passes' copies of it, each crisp, would ripple)
    vec2 cuv = gl_FragCoord.xy / uRes;
    vec2 cd = 0.6 / uCRes;
    vec3 c = 0.25 * (texture2D(uCaustic, cuv + vec2(cd.x, cd.y)).rgb + texture2D(uCaustic, cuv + vec2(-cd.x, cd.y)).rgb + texture2D(uCaustic, cuv + vec2(cd.x, -cd.y)).rgb + texture2D(uCaustic, cuv - cd).rgb);
    // in the key's shadow all of it (the lens the far side of the rim throws there); elsewhere only where it focuses
    // (its faint spill over the sky's shadow, all round the rim, would read as a glow)
    float inKey = clamp(3.0 * (1.0 - tk) / max(uKeyI, 1e-3), 0.0, 1.0);
    c *= max(inKey, smoothstep(uFloor, 2.0 * uFloor, dot(c, vec3(0.2126, 0.7152, 0.0722))));
    // the page's light, held to white by its brightest primary (so the gold the coin throws on white paper shows as
    // its colour, not lost to white)
    vec3 l = vec3(lit) + c;
    l /= max(1.0, max(l.r, max(l.g, l.b)));
    vec3 shown = pow(l, vec3(1.0 / 2.2));
    // premultiplied, over the white page: as much of it as its darkest primary leaves
    float a = 1.0 - min(shown.r, min(shown.g, shown.b));
    gl_FragColor = vec4(shown - vec3(1.0 - a), a);
    // over a page as bright as uGround (white 1, fading to black 0): the light it has is the page's times its own, so
    // as the page goes to black its shadow and the light thrown on it go with it
    gl_FragColor.rgb *= uGround;
    if (uDebug > 0.0) gl_FragColor = vec4(min(c * uDebug, vec3(1.0)), 1.0);
  }
`
const SHADOW_VERT = /* glsl */ `
  varying vec3 vP;
  void main() {
    vP = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

/* The caustic: each polished surface of the coin drawn where the key light it reflects lands on the page (z = 0), as
   bright as the light it catches is concentrated there (the surface's area over the area it lands on). */
const CAUSTIC_VERT = /* glsl */ `
  uniform mat4 uCoin;
  uniform vec3 uL;
  varying vec3 vSrc;
  varying vec2 vLand;
  varying float vCos;
  varying float vOk;
  varying float vView;
  void main() {
    vec3 p = (uCoin * vec4(position, 1.0)).xyz;
    vec3 n = normalize(mat3(uCoin) * normal);
    float c = dot(n, uL);
    vec3 r = reflect(-uL, n);
    float ok = (c > 0.0 && r.z < -0.03) ? 1.0 : 0.0;
    float t = ok > 0.5 ? -p.z / r.z : 0.0;
    vec3 q = p + r * t;
    vSrc = p;
    vLand = q.xy;
    vCos = c;
    vOk = ok;
    // the angle it meets the film at (for its colour's hint)
    vView = abs(dot(n, uL));
    gl_Position = projectionMatrix * viewMatrix * vec4(q.xy, 0.0, 1.0);
  }
`
const CAUSTIC_FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uTint;
  uniform float uGain;
  uniform float uMax;
  uniform float uFilm;
  uniform float uThick;
  uniform sampler2D uLut;
  varying vec3 vSrc;
  varying vec2 vLand;
  varying float vCos;
  varying float vOk;
  varying float vView;
  void main() {
    if (vOk < 0.999) discard;
    float aSrc = length(cross(dFdx(vSrc), dFdy(vSrc)));
    vec2 qx = dFdx(vLand);
    vec2 qy = dFdy(vLand);
    float aLand = abs(qx.x * qy.y - qx.y * qy.x);
    float e = uGain * vCos * min(aSrc / max(aLand, 1e-6), uMax);
    // a hint of the thin film's colour (its hue, at the angle the light meets it)
    float cosT = sqrt(max(0.0, 1.0 - (1.0 - vView * vView) / (1.45 * 1.45)));
    vec3 I = texture2D(uLut, vec2(2.0 * 1.45 * uThick * cosT / 2000.0, 0.5)).rgb;
    vec3 col = uTint * mix(vec3(1.0), I / max(dot(I, vec3(0.2126, 0.7152, 0.0722)), 1e-3), uFilm);
    gl_FragColor = vec4(col * e, 1.0);
  }
`

/* The page in what the metal mirrors: the studio's floor is the paper (below its horizon, LOOK.paper); as the page
   fades to black (uGround 1 → 0) so does the floor the rim and the cut walls see */
const ENV_GROUND = /* glsl */ `
  uniform float uGround;
  float coinGround( vec3 r ) {
    return mix( 1.0, uGround, smoothstep( 0.02, 0.35, - r.z ) );
  }
`

/* The thin film on the metal: its colour, from the film's thickness and the angle it's seen at (how far the light
   goes through it), by two-beam interference over the spectrum (the LUT); it takes the place of the gold's own colour by
   uHolo, over the flat of the face (its normal near the surface's own), so the cut walls stay gold */
const FILM_GLSL = /* glsl */ `
  uniform float uHolo;
  uniform float uThick;
  uniform float uSpread;
  uniform float uFilmN;
  uniform float uFilmSat;
  uniform float uFilmLift;
  uniform float uFilmGain;
  uniform sampler2D uFilmLut;
  uniform float uGrade;
  uniform float uGradeSat;
  uniform float uGradeDark;
  uniform float uGradeCap;
  uniform float uGradeLum;
  uniform float uFilmWhite;
  uniform float uFaceR;
  uniform float uRing;
  uniform float uRingW;
  uniform float uRingH;
  uniform float uSpecAA;
  uniform vec2 uRingFade;
  // the bead's height, integrated (over b, from its inner foot): b − 2b³/3 + b⁵/5, from 0 to 16/15
  float coinRingJ(float rho) {
    float b = clamp((rho - uRing) / uRingW, -1.0, 1.0);
    return b * (1.0 - b * b * (2.0 / 3.0 - b * b / 5.0)) + 8.0 / 15.0;
  }
  vec3 coinFilm(float d, float cosV) {
    float cosT = sqrt(max(0.0, 1.0 - (1.0 - cosV * cosV) / (uFilmN * uFilmN)));
    vec3 I = texture2D(uFilmLut, vec2(2.0 * uFilmN * d * cosT / 2000.0, 0.5)).rgb;
    vec3 c = mix(vec3(dot(I, vec3(0.2126, 0.7152, 0.0722))), I, uFilmSat);
    return uFilmLift + uFilmGain * c;
  }
`
/* The bead inside the rim, in the shader (not the relief, where a bead a px wide, filtered down at a slant, broke
   into dots): its slope from the face's own radius, filtered over two pixels' tent exactly (so however fine it gets
   on screen it fades to an even line, not dots), its spread there roughening it; added to the relief's normal, in
   its tangent frame */
const RING_GLSL = /* glsl */ `
  #ifdef USE_NORMALMAP_TANGENTSPACE
  // the relief's spread of normals over the pixel (its filtered normal's shortfall, past the 8 bits' own), and the
  // bead's (over the pixel)
  float mapL = length(mapN);
  float coinVar = max(0.0, (1.0 - mapL) / max(mapL, 1e-3) - 0.006);
  // (the relief's own normal, without the bead: where the film stops, at the cut's walls; the bead, a fine part of
  // the face, takes the film as the face does, so its edge is never a hard line the pixels could step)
  vec3 coinRelief = normalize(tbn * mapN);
  {
    vec2 pr = (vNormalMapUv - 0.5) * (2.0 * uFaceR);
    float rho = length(pr);
    vec2 rh = pr / max(rho, 1e-3);
    // the pixel's step across it, along the face's radius (face px)
    float w = max(length(vec2(dot(dFdx(pr), rh), dot(dFdy(pr), rh))), 1e-4);
    // its height H (1 − b²)² over b in (−1, 1): its mean slope over two pixels' tent round this one, exactly (the
    // second difference of its height's integral, over the step squared), and its spread there (the mean of the
    // slope's square, over the same two pixels)
    float c0 = coinRingJ(rho - w);
    float c1 = coinRingJ(rho);
    float c2 = coinRingJ(rho + w);
    float sl = uRingH * uRingW * (c2 - 2.0 * c1 + c0) / (w * w);
    float b0 = clamp((rho - w - uRing) / uRingW, -1.0, 1.0);
    float b1 = clamp((rho + w - uRing) / uRingW, -1.0, 1.0);
    float I0 = b0 * b0 * b0 * (1.0 / 3.0 - b0 * b0 * (0.4 - b0 * b0 / 7.0));
    float I1 = b1 * b1 * b1 * (1.0 / 3.0 - b1 * b1 * (0.4 - b1 * b1 / 7.0));
    float sl2 = 16.0 * uRingH * uRingH / (uRingW * 2.0 * w) * (I1 - I0);
    // and let go as it gets too fine for the pixels to show it (a bump narrower than about two of them, sampled at
    // their centres, beads into dots however it is filtered: the spread of its slopes stays, as roughness)
    float keep = 1.0 - smoothstep(uRingFade.x, uRingFade.y, w / uRingW);
    coinVar += max(0.0, sl2 - keep * keep * sl * sl);
    vec2 g = keep * sl * rh;
    mapN = vec3(mapN.xy / max(mapN.z, 1e-3) - g, 1.0);
  }
  #endif
  normal = normalize( tbn * mapN );
`
const FILM_APPLY = /* glsl */ `
  // specular anti-aliasing (Toksvig's): where the relief's normals spread within the pixel (a chamfer seen at a
  // slant, finer than a pixel: its filtered normal comes up short), the surface as rough as that spread, so its
  // highlight shows as an even line, not broken into dashes by where the pixels fall
  #ifdef USE_NORMALMAP_TANGENTSPACE
  {
    float a = material.roughness * material.roughness;
    material.roughness = min(sqrt(sqrt(a * a + min(coinVar, uSpecAA))), 1.0);
  }
  #endif
  float coinW = 0.0;
  vec3 coinTint = vec3(1.0);
  {
    #ifdef USE_NORMALMAP_TANGENTSPACE
      float flat01 = smoothstep(0.985, 0.997, dot(coinRelief, nonPerturbedNormal));
    #else
      float flat01 = smoothstep(0.985, 0.997, dot(normal, nonPerturbedNormal));
    #endif
    #ifdef USE_NORMALMAP
      float across = vNormalMapUv.x - 0.5;
    #else
      float across = 0.0;
    #endif
    vec3 film = coinFilm(uThick + uSpread * across, saturate(dot(normal, normalize(vViewPosition))));
    material.specularColor = mix(material.specularColor, film, uHolo * flat01);
    coinW = uHolo * flat01;
    coinTint = film;
  }
`
/* The film's colour, once more, after the tone curve (which pales every bright colour toward white, as it should
   the gold): the shown colour takes the film's hue at its own lightness (times uGradeDark), by uGrade; the pale
   higher orders brought up and the vivid low ones held (the colourfulness, uGradeSat times the film's, at most
   uGradeCap); its lightness follows the film's own by uGradeLum (of its mean, uFilmWhite) */
const FILM_GRADE = /* glsl */ `
  {
    const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
    float li = max(dot(coinTint, LUMA), 1e-3);
    float l = dot(gl_FragColor.rgb, LUMA) * uGradeDark * pow(min(li / uFilmWhite, 1.3), uGradeLum);
    vec3 c = coinTint / li - 1.0;
    float m = max(length(c), 1e-4);
    vec3 tinted = clamp(l * (1.0 + c / m * min(m * uGradeSat, uGradeCap)), 0.0, 1.0);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, tinted, coinW * uGrade);
  }
`

/** the toss's turn: the level axis it flips about, and its face's turn on itself in the air */
export type Flip = { axis: Vector3; yaw: number }

const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** The thin film's colours (linear sRGB, white 1) by the path difference through it, 0 to 2000 nm: its reflectance
    sin²(π Δ / λ) over the spectrum, seen through the CIE observer (Wyman, Sloan and Shirley's fit), the Michel-Lévy
    sequence of interference colours */
function filmLut() {
  const g = (l: number, mu: number, a: number, b: number) => Math.exp(-0.5 * ((l - mu) / (l < mu ? a : b)) ** 2)
  const cmf = (l: number) => [
    1.056 * g(l, 599.8, 37.9, 31.0) + 0.362 * g(l, 442.0, 16.0, 26.7) - 0.065 * g(l, 501.1, 20.4, 26.2),
    0.821 * g(l, 568.8, 46.9, 40.5) + 0.286 * g(l, 530.9, 16.3, 31.1),
    1.217 * g(l, 437.0, 11.8, 36.0) + 0.681 * g(l, 459.0, 26.0, 13.8),
  ]
  const rgbOf = (f: (l: number) => number) => {
    let X = 0
    let Y = 0
    let Z = 0
    for (let l = 380; l <= 780; l += 4) {
      const [x, y, z] = cmf(l)
      const v = f(l)
      X += v * x
      Y += v * y
      Z += v * z
    }
    return [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z]
  }
  const white = rgbOf(() => 1)
  const W = 512
  const data = new Uint8Array(W * 4)
  for (let i = 0; i < W; i++) {
    const D = (i / (W - 1)) * 2000
    const c = rgbOf((l) => Math.sin((Math.PI * D) / l) ** 2)
    for (let k = 0; k < 3; k++) data[i * 4 + k] = Math.round(Math.min(1, Math.max(0, c[k] / white[k])) * 255)
    data[i * 4 + 3] = 255
  }
  const t = new DataTexture(data, W, 1)
  t.colorSpace = NoColorSpace
  t.magFilter = LinearFilter
  t.minFilter = LinearFilter
  t.needsUpdate = true
  return t
}

/** The studio the coin is lit by, z up: a big soft box overhead (what the face mirrors face-on), a ring of soft boxes
    round it, bright and dim by turns (the broad gradients and the rim's crisp lights as it turns), a dark flag low on
    the camera's side, the room round them, and the white page below */
function studio() {
  const s = new Scene()
  const g = new SphereGeometry(50, 96, 48)
  g.rotateX(Math.PI / 2)
  const pos = g.getAttribute("position")
  const col: number[] = []
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i) / 50
    const v = z < 0 ? LOOK.room + (LOOK.paper - LOOK.room) * sstep(0.02, 0.35, -z) : LOOK.room + (LOOK.sky - LOOK.room) * sstep(0.1, 0.9, z)
    col.push(v, v * 0.99, v * 0.97)
  }
  g.setAttribute("color", new Float32BufferAttribute(col, 3))
  s.add(new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: BackSide })))
  const box = (az: number, el: number, w: number, h: number, I: number, dist = 30, tint = [1, 0.99, 0.97]) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(I * tint[0], I * tint[1], I * tint[2]), side: DoubleSide }))
    const a = (az * Math.PI) / 180
    const e = (el * Math.PI) / 180
    m.position.set(Math.cos(e) * Math.cos(a) * dist, Math.cos(e) * Math.sin(a) * dist, Math.sin(e) * dist)
    m.up.set(0, 0, 1)
    if (Math.abs(el) > 80) m.up.set(0, 1, 0)
    m.lookAt(0, 0, 0)
    s.add(m)
  }
  // overhead, a little toward the top of the frame (the camera's own side is the bottom)
  box(90, 84, 40, 40, LOOK.top, 30, LOOK.topTint)
  // the ring, every 60 degrees from the key's side (upper left)
  for (let i = 0; i < 6; i++) box(117 + i * 60, 32, 15, 17, i % 2 ? LOOK.ring2 : LOOK.ring1)
  // the flag, low on the camera's side
  box(-90, 16, 34, 14, LOOK.flag, 28)
  return s
}

type Stage = ReturnType<typeof makeStage>
function makeStage() {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance" })
  renderer.setClearColor(0x000000, 0)
  // cleared by hand: the caustic's passes add up in their target
  renderer.autoClear = false
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = LOOK.tone === "agx" ? AgXToneMapping : NeutralToneMapping
  renderer.toneMappingExposure = LOOK.exposure
  const canvas = renderer.domElement
  Object.assign(canvas.style, { position: "absolute", left: "0", top: "0", width: "1920px", height: "1080px", pointerEvents: "none" })

  const scene = new Scene()
  const pmrem = new PMREMGenerator(renderer)
  const room = studio()
  scene.environment = pmrem.fromScene(room, 0.03, 0.1, 100).texture
  room.traverse((o) => {
    if (o instanceof Mesh) {
      o.geometry.dispose()
      ;(o.material as MeshBasicMaterial).dispose()
    }
  })
  pmrem.dispose()
  scene.environmentIntensity = LOOK.env

  // the camera over the page, looking straight down, its lens shifted so the page fills the frame px for px
  const camera = new PerspectiveCamera()
  camera.position.set(LENS.x, LENS.y, LENS.dist)
  camera.lookAt(LENS.x, LENS.y, 0)
  camera.updateMatrixWorld()
  const near = 200
  const k = near / LENS.dist
  camera.projectionMatrix.makePerspective((-960 - LENS.x) * k, (960 - LENS.x) * k, (540 - LENS.y) * k, (-540 - LENS.y) * k, near, 4000)
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()

  // the lockup's frame: it rides the camera's drift (scaled about the frame's centre)
  const page = new Group()
  scene.add(page)

  const { r, h } = COIN_SIZE
  const F = LOOK.face
  const faceZ = h - 1.4
  // the faces' relief, cut from the outlines (1024 texels across the face: 5 to a px)
  const N = 1024
  const reliefOf = (cut: Parameters<typeof faceRelief>[0]) => {
    const t = new DataTexture(faceRelief(cut, { F, N, depth: LOOK.depth, wall: LOOK.wall, ring: LOOK.ring, ringW: LOOK.ringW, ringH: 0, dish: 0 }), N, N)
    t.colorSpace = NoColorSpace
    t.generateMipmaps = true
    t.minFilter = LinearMipmapLinearFilter
    t.magFilter = LinearFilter
    t.anisotropy = renderer.capabilities.getMaxAnisotropy()
    t.needsUpdate = true
    return t
  }
  // the W centred a little low (its weight is up top); the $ on the back
  const wMap = reliefOf({ d: W_PATH, cx: 14.67, cy: 8.1, span: 26.67, size: LOOK.wSize, drop: 3.5, yDown: true })
  const dMap = reliefOf({ d: DOLLAR_PATH, cx: 308, cy: 357.5, span: 905, size: LOOK.dSize, drop: 0, yDown: false })
  // the thin film: the metal's colour turned by the angle it's seen at (two-beam interference over the spectrum),
  // over the flat of the face (not its cut walls, which stay gold) and the rim
  const lut = filmLut()
  const filmOf = (m: MeshPhysicalMaterial) => {
    const u = { uHolo: { value: 0 }, uThick: { value: LOOK.film0 }, uSpread: { value: LOOK.spread }, uFilmN: { value: LOOK.filmIOR }, uFilmSat: { value: LOOK.filmSat }, uFilmLift: { value: LOOK.filmLift }, uFilmGain: { value: LOOK.filmGain }, uFilmLut: { value: lut }, uGrade: { value: LOOK.grade }, uGradeSat: { value: LOOK.gradeSat }, uGradeDark: { value: LOOK.gradeDark }, uGradeCap: { value: LOOK.gradeCap }, uGradeLum: { value: LOOK.gradeLum }, uFilmWhite: { value: LOOK.filmLift + LOOK.filmGain * 0.5 }, uFaceR: { value: F }, uRing: { value: LOOK.ring }, uRingW: { value: LOOK.ringW }, uRingH: { value: LOOK.ringH }, uSpecAA: { value: LOOK.specAA }, uRingFade: { value: new Vector2(...LOOK.ringFade) }, uGround: { value: 1 } }
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u)
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>\n${FILM_GLSL}`)
        .replace("#include <normal_fragment_maps>", ShaderChunk.normal_fragment_maps.replace("normal = normalize( tbn * mapN );", RING_GLSL))
        .replace("#include <envmap_physical_pars_fragment>", ENV_GROUND + ShaderChunk.envmap_physical_pars_fragment.replace("return envMapColor.rgb * envMapIntensity;", "return envMapColor.rgb * envMapIntensity * coinGround( reflectVec );"))
        .replace("#include <lights_physical_fragment>", `#include <lights_physical_fragment>\n${FILM_APPLY}`)
        .replace("#include <colorspace_fragment>", `#include <colorspace_fragment>\n${FILM_GRADE}`)
    }
    m.customProgramCacheKey = () => "coin-film"
    return u
  }
  const metal = (color: string, roughness: number, extra: MeshPhysicalMaterialParameters = {}) => new MeshPhysicalMaterial({ color: new Color(color), metalness: 1, roughness, ...extra })
  const front = metal(LOOK.gold, LOOK.roughFace, { normalMap: wMap })
  const backFace = metal(LOOK.gold, LOOK.roughFace, { normalMap: dMap })
  const rimMat = metal(LOOK.rim, LOOK.roughRim)
  const films = [filmOf(front), filmOf(backFace)]
  const rimFilm = filmOf(rimMat)

  const coin = new Group()
  const bandGeo = band(r, h, F, faceZ)
  coin.add(new Mesh(bandGeo, rimMat))
  const disc = new CircleGeometry(F, 256)
  // its dome in the disc's own normals (leaning out to `dish` degrees at its edge), not in the relief, whose 8-bit
  // normals would step it into a grid of facets
  {
    const P = disc.getAttribute("position")
    const Nm = disc.getAttribute("normal")
    const k = Math.tan((LOOK.dish * Math.PI) / 180) / F
    for (let i = 0; i < P.count; i++) Nm.setXYZ(i, P.getX(i) * k, P.getY(i) * k, 1)
    disc.normalizeNormals()
  }
  const w = new Mesh(disc, front)
  w.position.z = faceZ
  coin.add(w)
  // the $, on the back, upright when the coin has turned over toward the camera (set by `orient` below)
  const back = new Group()
  back.rotation.x = Math.PI
  const dollar = new Mesh(disc, backFace)
  dollar.position.z = faceZ
  back.add(dollar)
  coin.add(back)
  page.add(coin)

  // the caustic, drawn into its own target (linear light) before the frame, which the page reads
  const target = new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false })
  const cScene = new Scene()
  const coinM = new Matrix4()
  const causticMat = new ShaderMaterial({
    vertexShader: CAUSTIC_VERT,
    fragmentShader: CAUSTIC_FRAG,
    side: DoubleSide,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
    uniforms: {
      uCoin: { value: coinM },
      uL: { value: KEY.clone() },
      uTint: { value: new Color(LOOK.gold) },
      uGain: { value: 0 },
      uMax: { value: LOOK.causticMax },
      uFilm: { value: 0 },
      uThick: { value: LOOK.film0 },
      uLut: { value: lut },
    },
  })
  const cMeshes: [BufferGeometry, Mesh][] = []
  const addCaustic = (geo: BufferGeometry, local: Matrix4) => {
    const m = new Mesh(geo, causticMat)
    m.frustumCulled = false
    m.userData.local = local
    cScene.add(m)
    cMeshes.push([geo, m])
  }
  addCaustic(band(r, h, F, faceZ, 512, 4), new Matrix4())
  addCaustic(disc, new Matrix4().makeTranslation(0, 0, faceZ))
  addCaustic(disc, new Matrix4().makeRotationX(Math.PI).multiply(new Matrix4().makeTranslation(0, 0, faceZ)))
  // the key's disc, as the shadow has it, for the caustic's passes
  const keyU = new Vector3().crossVectors(KEY, new Vector3(0, 0, 1)).normalize()
  const keyV = new Vector3().crossVectors(KEY, keyU).normalize()
  const keyK = Math.tan((LOOK.keySize * Math.PI) / 180)
  const cDirs = Array.from({ length: CAUSTIC_PASSES }, (_, i) => {
    const rr = Math.sqrt((i + 0.5) / CAUSTIC_PASSES) * keyK
    const a = i * 2.399963229728653
    return KEY.clone().addScaledVector(keyU, rr * Math.cos(a)).addScaledVector(keyV, rr * Math.sin(a)).normalize()
  })

  // the page: transparent but for the shadow and the light the coin throws on it
  const discPts = Array.from({ length: SAMPLES }, (_, i) => {
    const rr = Math.sqrt((i + 0.5) / SAMPLES)
    const a = i * 2.399963229728653
    return new Vector2(rr * Math.cos(a), rr * Math.sin(a))
  })
  const shadow = new ShaderMaterial({
    vertexShader: SHADOW_VERT,
    fragmentShader: SHADOW_FRAG,
    defines: { N: SAMPLES },
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    uniforms: {
      uC: { value: new Vector3() },
      uN: { value: new Vector3(0, 0, 1) },
      uR: { value: r - 0.6 },
      uH: { value: h },
      uKey: { value: KEY },
      uKeyU: { value: keyU },
      uKeyV: { value: keyV },
      uKeyK: { value: keyK },
      uKeyI: { value: LOOK.shadowKey },
      uSkyK: { value: Math.tan((58 * Math.PI) / 180) },
      uSkyI: { value: LOOK.shadowSky },
      uDisc: { value: discPts },
      uCaustic: { value: target.texture },
      uRes: { value: new Vector2(1, 1) },
      uDebug: { value: LOOK.debug },
      uFloor: { value: LOOK.causticFloor },
      uGround: { value: 1 },
      uCRes: { value: new Vector2(4, 4) },
    },
  })
  const plane = new Mesh(new PlaneGeometry(2800, 1900), shadow)
  page.add(plane)

  const axis = new Vector3()
  const view = new Vector3()
  let ratio = 0
  let blank = false
  let shown = false
  let warmed = 0

  function size(rt: number) {
    if (Math.abs(rt - ratio) < 1e-3) return
    ratio = rt
    renderer.setPixelRatio(rt)
    renderer.setSize(1920, 1080, false)
    // the caustic at the frame's own px (no finer: at 2x it's half)
    const cr = rt > 1.4 ? rt / 2 : rt
    target.setSize(Math.round(1920 * cr), Math.round(1080 * cr))
    shadow.uniforms.uCRes.value.set(Math.round(1920 * cr), Math.round(1080 * cr))
    const b = new Vector2()
    renderer.getDrawingBufferSize(b)
    shadow.uniforms.uRes.value.copy(b)
  }

  /** the $ face's turn on its own face, so it reads upright when the coin is over on its back in the air: given the
      flip's axis and the face's turn there */
  let flipSet = ""
  function orient({ axis: flipAxis, yaw }: Flip) {
    const id = `${flipAxis.x},${flipAxis.y},${yaw}`
    if (id === flipSet) return
    flipSet = id
    // up on the frame, carried back through a half turn about the axis and the face's yaw, into the coin's own frame
    const q = new Quaternion().setFromAxisAngle(flipAxis, Math.PI).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), yaw))
    const up = new Vector3(0, 1, 0).applyQuaternion(q.invert())
    // the back group turns the $ over (about x): its own up is −y there
    dollar.rotation.z = Math.atan2(-up.x, -up.y)
  }

  /** draw the coin at its pose, the page scaled by L and lifted dy (page px, up), at `rt` canvas px per frame px, on a
      page as bright as `ground` (1 white, 0 black) */
  function draw(p: CoinPose | null, L: number, rt: number, flip: Flip, dy = 0, ground = 1) {
    size(rt)
    orient(flip)
    if (!p) {
      if (!blank) renderer.clear()
      blank = true
      return
    }
    blank = false
    shown = true
    render(p, L, false, dy, ground)
  }

  function render(p: CoinPose, L: number, all = false, dy = 0, ground = 1) {
    pose3(p, L, dy, ground)
    // the caustic first, into its target (its passes only with the coin near the page, or to make their program)
    renderer.setRenderTarget(target)
    renderer.clear()
    if (all || causticMat.uniforms.uGain.value > 0) for (const d of cDirs) {
      causticMat.uniforms.uL.value.copy(d)
      for (const [, m] of cMeshes) {
        coinM.multiplyMatrices(coin.matrixWorld, m.userData.local as Matrix4)
        causticMat.uniformsNeedUpdate = true
        renderer.render(m, camera)
      }
    }
    renderer.setRenderTarget(null)
    renderer.clear()
    renderer.render(scene, camera)
  }

  function pose3(p: CoinPose, L: number, dy: number, ground: number) {
    page.scale.setScalar(L)
    page.position.set(0, dy, 0)
    coin.position.copy(p.p)
    coin.quaternion.copy(p.q)
    page.updateMatrixWorld(true)
    const u = shadow.uniforms
    u.uC.value.copy(p.p)
    // on a black page there is nothing to draw on it
    u.uGround.value = ground
    plane.visible = ground > 0
    const n = u.uN.value.copy(axis.set(0, 0, 1).applyQuaternion(p.q))
    // the sky's shadow (the dark under it) only once it's near the page: its lowest point within about a radius
    const low = p.p.z - r * Math.sqrt(Math.max(0, 1 - n.z * n.z)) - h * Math.abs(n.z)
    u.uSkyI.value = LOOK.shadowSky * Math.max(0, 1 - low / (1.2 * r)) ** 2
    // the thin film: from its tilt off face-on to the camera (degrees), the shimmer, and its thickness (so its colour)
    view.copy(camera.position).sub(page.position).addScaledVector(p.p, -L).normalize()
    const tilt = (Math.acos(Math.min(1, Math.abs(n.dot(view)))) * 180) / Math.PI
    // tipped toward the key (its face leaning to the light's side) it shimmers; tipped away it goes honey and bronze
    const toward = (n.x * KEY.x + n.y * KEY.y) * Math.sign(n.dot(view)) / Math.hypot(KEY.x, KEY.y)
    const on = sstep(LOOK.holoFrom, LOOK.holoTo, tilt) * (1 - sstep(LOOK.holoOff, LOOK.holoEnd, tilt)) * sstep(-LOOK.filmKey, LOOK.filmKey, toward)
    // the path through the film the face's middle sees: from magenta at the shimmer's start toward mint near edge-on
    const sinV = Math.sin((tilt * Math.PI) / 180)
    const cosT = Math.sqrt(Math.max(0, 1 - (sinV * sinV) / (LOOK.filmIOR * LOOK.filmIOR)))
    const thick = (LOOK.film0 + LOOK.film1 * sstep(LOOK.holoFrom, LOOK.holoEnd, tilt)) / (2 * LOOK.filmIOR * cosT)
    for (const f of films) {
      f.uHolo.value = LOOK.holo * on
      f.uThick.value = thick
      f.uGround.value = ground
    }
    rimFilm.uGround.value = ground
    rimFilm.uHolo.value = LOOK.holoRim * on
    rimFilm.uThick.value = thick * 1.1
    // the caustic: of the key's light on the page (its share of the page's light, through the paper's own angle)
    const cu = causticMat.uniforms
    // (only near the page: from high up the key's breadth blurs it into a pool of light)
    const near = 1 - sstep(LOOK.causticNear, LOOK.causticFar, p.p.z)
    cu.uGain.value = ground > 0 ? (near * LOOK.caustic * LOOK.shadowKey) / KEY.z / CAUSTIC_PASSES : 0
    cu.uFilm.value = LOOK.holo * on * 0.6
    cu.uThick.value = thick
  }

  /** a draw ahead of time, off the frame, then cleared (its programs made, and its buffers at the size it will be
      drawn): only while nothing has been drawn for real yet, and once for each size */
  function warm(at: CoinPose, flip: Flip, rt = ratio || window.devicePixelRatio || 1) {
    if (shown || Math.abs(rt - warmed) < 1e-3) return
    warmed = rt
    size(rt)
    orient(flip)
    render(at, 1, true)
    renderer.clear()
    blank = true
  }

  return { canvas, renderer, scene, camera, cScene, draw, warm }
}

let stage: Stage | null = null
export function coinStage() {
  if (!stage) stage = makeStage()
  return stage
}

/** Built, compiled and drawn once while the page is idle, so the coin's first frame has nothing left to do */
export function warmCoin(at: CoinPose, flip: Flip) {
  if (typeof window === "undefined") return
  const idle = (f: () => void) => ("requestIdleCallback" in window ? window.requestIdleCallback(f, { timeout: 4000 }) : setTimeout(f, 200))
  idle(() => {
    const s = coinStage()
    // at the size the frame is on show at (resizing the canvas on the coin's first frame took 10 to 20 ms)
    const rt = () => {
      const frame = document.querySelector(".frame")
      return (window.devicePixelRatio || 1) * (frame ? frame.getBoundingClientRect().width / 1920 || 1 : 1)
    }
    s.renderer.compileAsync(s.scene, s.camera).then(() => idle(() => s.warm(at, flip, rt())))
  })
}

/** The coin's canvas over the frame; `pose` null while it isn't in the frame yet, and `ahead` a pose to draw off the
    frame just before its first (so that frame only has itself to draw: its first at the frame's size cost 20 ms).
    The page (and the coin on it) scaled by `L` about the frame's centre and lifted `dy` page px; `ground` the page's
    brightness under it (1 white, fading to 0 black: its shadow and caustic fade with it). */
export function Coin3D({ pose, L, flip, ahead, dy = 0, ground = 1 }: { pose: CoinPose | null; L: number; flip: Flip; ahead?: CoinPose; dy?: number; ground?: number }) {
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => () => coinStage().canvas.remove(), [])
  // the canvas is in the frame only while the coin is: put on show, a canvas costs the GPU its first present, and from
  // the scene's start that landed on its cut
  useLayoutEffect(() => {
    const el = box.current!
    const s = coinStage()
    const rt = () => (window.devicePixelRatio || 1) * (el.getBoundingClientRect().width / 1920 || 1)
    if (!pose) {
      s.canvas.remove()
      if (ahead) s.warm(ahead, flip, rt())
      return
    }
    if (s.canvas.parentNode !== el) el.appendChild(s.canvas)
    s.draw(pose, L, rt(), flip, dy, ground)
  })
  return <div ref={box} style={{ position: "absolute", inset: 0, pointerEvents: "none" }} />
}
