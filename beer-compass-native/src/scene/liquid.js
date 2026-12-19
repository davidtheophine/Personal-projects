// The beer.
//
// The mesh is the bottle's interior cavity (see bottleGeometry.js). Its fragment shader
// walks a short ray through that interior and works out how much of the ray is under the
// liquid surface, then colours the pixel by how far light had to travel through beer to
// reach the eye. That's what gives a real waterline from any angle, and amber that deepens
// with depth, without clip planes, cap meshes or a stencil pass.
//
// Deliberately NOT here: render targets, mip chains, derivatives-heavy tricks. expo-gl is
// the target (see AGENTS.md).
import * as THREE from 'three'
import { LIQUID, hexToRgb } from './config.js'
import { CAVITY_GLSL } from './bottleGeometry.js'
import { planeOffsetForFill } from '../lib/fillLevel.js'
import { makeMatcap } from './matcap.js'

const vert = /* glsl */ `
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const frag = /* glsl */ `
  precision highp float;

  uniform sampler2D uMatcap;
  uniform vec3 uCamLocal;     // camera position in the mesh's local space
  uniform vec3 uNormal;       // surface normal, local space, points out of the liquid
  uniform vec3 uTangent;
  uniform vec3 uBitangent;
  uniform float uFillH;       // surface plane offset: dot(p, uNormal) == uFillH
  uniform float uTime;
  uniform float uRipple;      // 0..1, how agitated the surface is right now

  // three injects viewMatrix and cameraPosition into the fragment prefix, but NOT
  // modelMatrix or normalMatrix — so the local->view normal matrix comes in by hand.
  uniform mat3 uNormalMat;

  uniform vec3 uAbsorb;
  uniform vec3 uTint;
  uniform float uBrightness;
  uniform float uWaveAmp;
  uniform float uWaveFreq;
  uniform float uWaveSpeed;
  uniform float uSurfaceGlow;
  uniform float uFoam;
  uniform float uFoamDepth;
  uniform float uBubbles;
  uniform float uCaustics;
  uniform float uDepthGain;

  varying vec3 vLocalPos;

  ${CAVITY_GLSL}

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  /*
   * Everything textured inside the beer is a 3D field, and it has to stay that way.
   *
   * The tempting shortcut is to project onto the liquid's surface plane and use 2D noise
   * there, which is cheaper. It does not work, and it fails in a way that looks like a
   * lighting bug rather than a coordinate bug: the tangent basis is built from the surface
   * normal, so WHICH of its two axes corresponds to "across the screen" flips as the
   * bottle rotates, and the midpoint of a chord through a cylinder lies on the axis plane
   * for every pixel, so one of the two axes is always near constant. Each noise cell then
   * stretches into a bar right across the bottle. Three separate effects hit this before
   * the cause was clear — foam, caustics and bubbles. In 3D it cannot happen.
   */
  float hash3(vec3 p) {
    return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453123);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash3(i);
    float n100 = hash3(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash3(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash3(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash3(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash3(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash3(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash3(i + vec3(1.0, 1.0, 1.0));
    return mix(
      mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
      mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
      f.z
    );
  }

  float fbm3(vec3 p) {
    float a = 0.5;
    float s = 0.0;
    for (int i = 0; i < 3; i++) {
      s += a * noise3(p);
      p *= 2.03;
      a *= 0.5;
    }
    return s / 0.875;
  }

  /** Height of the wavy surface above the flat plane, at a point on the surface. */
  float wave(vec2 sp) {
    float t = uTime * uWaveSpeed;
    float w =
      sin(sp.x * uWaveFreq + t) * 0.5 +
      sin(sp.y * uWaveFreq * 0.82 - t * 1.17) * 0.32 +
      sin((sp.x + sp.y) * uWaveFreq * 1.31 + t * 0.73) * 0.18;
    return w * uWaveAmp * (0.25 + 0.75 * uRipple);
  }

  /*
   * Coordinates on the liquid's surface plane. Legitimate for the surface wave, which
   * genuinely lives on that plane — but NOT for anything in the volume. See the note on
   * hash3 below.
   */
  vec2 surfaceCoord(vec3 p) {
    return vec2(dot(p, uTangent), dot(p, uBitangent));
  }

  /**
   * Bubbles, as a jittered field of 3D cells that drifts along the surface normal — which
   * is to say, rising, whatever angle the bottle is at.
   *
   * @param offset  decorrelates the layers so they don't all pop in the same places
   */
  float bubbleField(vec3 p, float scale, float speed, float keepAbove, float offset) {
    vec3 g = p * scale + offset - uNormal * (uTime * speed);
    vec3 cell = floor(g);
    vec3 f = fract(g) - 0.5;
    f -= (vec3(hash3(cell), hash3(cell + 7.9), hash3(cell + 13.1)) - 0.5) * 0.6;
    // Most cells stay empty. A carpet of bubbles reads as soda; lager has a few streams.
    float keep = step(keepAbove, hash3(cell + 3.37));
    float r = (0.18 + 0.22 * hash3(cell + 1.11)) * keep;
    float d = length(f);
    float body = 1.0 - smoothstep(r * 0.3, r, d);
    float rim = (1.0 - smoothstep(r * 0.8, r * 1.05, d)) * smoothstep(r * 0.4, r * 0.78, d);
    return (body * 0.8 + rim * 0.8) * keep;
  }

  /** Signed height above the wavy surface. Negative == submerged. */
  float submersion(vec3 p) {
    return dot(p, uNormal) - uFillH - wave(surfaceCoord(p));
  }

  /**
   * Exit parameter along the ray, bounded by a cylinder + slab around the cavity then
   * refined against the real profile. Returns 0 if the ray is not inside at all.
   */
  float cavityExit(vec3 ro, vec3 rd) {
    // slab y in [CAV_Y0, CAV_Y1]
    float tSlab = 1e9;
    if (abs(rd.y) > 1e-5) {
      float ta = (CAV_Y0 - ro.y) / rd.y;
      float tb = (CAV_Y1 - ro.y) / rd.y;
      float tf = max(ta, tb);
      if (tf > 0.0) tSlab = tf;
    }

    // bounding cylinder of radius CAV_BODY_R about the y axis
    float tCyl = 1e9;
    float a = dot(rd.xz, rd.xz);
    if (a > 1e-7) {
      float b = dot(ro.xz, rd.xz);
      float c = dot(ro.xz, ro.xz) - CAV_BODY_R * CAV_BODY_R;
      float disc = b * b - a * c;
      if (disc > 0.0) {
        float far = (-b + sqrt(disc)) / a;
        if (far > 0.0) tCyl = far;
      }
    }

    float tMax = min(tSlab, tCyl);
    if (tMax > 1e8 || tMax <= 0.0) return 0.0;

    // The bound is loose only through the shoulder and neck; walk it to find the real exit.
    float step = tMax / float(${LIQUID.steps});
    float t = 0.0;
    for (int i = 0; i < ${LIQUID.steps}; i++) {
      float tn = t + step;
      if (cavitySDF(ro + rd * tn) > 0.0) {
        // one bisection pass is plenty at this step size
        float lo = t;
        float hi = tn;
        for (int k = 0; k < 4; k++) {
          float mid = 0.5 * (lo + hi);
          if (cavitySDF(ro + rd * mid) > 0.0) hi = mid; else lo = mid;
        }
        return lo;
      }
      t = tn;
    }
    return tMax;
  }

  void main() {
    vec3 ro = vLocalPos;
    vec3 rd = normalize(ro - uCamLocal);

    // nudge inward so the entry point isn't sitting exactly on the surface
    ro += rd * 1e-4;

    float tExit = cavityExit(ro, rd);
    if (tExit <= 0.0) discard;

    float s0 = submersion(ro);
    float s1 = submersion(ro + rd * tExit);

    // Where the ray crosses the surface. The plane part is linear in t, so solve that and
    // then let the wave correct it.
    float denom = dot(rd, uNormal);
    float tSurf = -1.0;
    if (abs(denom) > 1e-5) {
      float t = (uFillH - dot(ro, uNormal)) / denom;
      for (int i = 0; i < 3; i++) {
        vec3 p = ro + rd * t;
        t += -submersion(p) / denom;
      }
      if (t > 0.0 && t < tExit) tSurf = t;
    }

    // Submerged span of the ray.
    float tIn = 0.0;
    float tOut = tExit;
    if (s0 > 0.0 && s1 > 0.0 && tSurf < 0.0) discard; // entirely in the headspace
    if (s0 > 0.0) tIn = max(0.0, tSurf);
    if (s1 > 0.0) tOut = tSurf > 0.0 ? tSurf : tExit;
    float pathLen = max(0.0, tOut - tIn);
    if (pathLen <= 1e-4) discard;

    // ---- body of the beer: warm light filtered through it (Beer-Lambert) ----
    float alphaBoost = 0.0;
    vec3 mid = ro + rd * (tIn + pathLen * 0.5);
    // how far under the surface this sample sits
    float depth = max(0.0, uFillH - dot(mid, uNormal));

    // Two absorption terms, not one. Path length alone gives a flat wash, because looking
    // through the bottle is roughly the same distance everywhere. Depth is what makes the
    // bottom of the bottle richer than the top, the way real beer looks.
    vec3 through = exp(-uAbsorb * (pathLen + depth * uDepthGain));
    vec3 col = uTint * through * uBrightness;

    // caustics: light rippling through the beer, strongest where it's shallow
    float caus = fbm3(mid * 22.0 + vec3(0.0, uTime * 0.5, 0.0));
    caus = pow(abs(caus - 0.5) * 2.0, 2.6);
    col += uTint * caus * uCaustics * through * 0.55;

    // bubbles, three sizes, rising toward the surface
    float bub =
      bubbleField(mid, 15.0, 2.2, 0.76, 0.0) +
      bubbleField(mid, 26.0, 3.4, 0.80, 31.7) * 0.85 +
      bubbleField(mid, 43.0, 5.0, 0.84, 71.3) * 0.6;
    col += vec3(1.0, 0.96, 0.86) * bub * uBubbles * 0.42;

    // The head: a broken white crust in the first few millimetres under the surface. This
    // is what stops the waterline reading as a hard cut through resin.
    float head = 1.0 - smoothstep(0.0, uFoamDepth, depth);
    // two scales of froth, so the head has both a coarse crust and fine bead
    float frothA = smoothstep(0.30, 0.74, fbm3(mid * 42.0 + uTime * 0.25));
    float frothB = smoothstep(0.40, 0.82, fbm3(mid * 95.0 - uTime * 0.4));
    float froth = clamp(frothA * 0.75 + frothB * 0.55, 0.0, 1.0);
    col = mix(col, vec3(1.0, 0.99, 0.96), head * froth * uFoam);
    // the head is opaque where it's thick — foam doesn't transmit
    alphaBoost = head * froth * uFoam;

    // ---- the surface itself ----
    float alpha = clamp(1.0 - exp(-pathLen * 7.0) + alphaBoost, 0.0, 1.0);

    if (tSurf > 0.0) {
      vec3 sp = ro + rd * tSurf;
      vec2 sc = surfaceCoord(sp);

      // wavy surface normal, by differencing the wave field
      float e = 0.006;
      float h0 = wave(sc);
      vec3 sn = normalize(
        uNormal
        - uTangent * (wave(sc + vec2(e, 0.0)) - h0) / e
        - uBitangent * (wave(sc + vec2(0.0, e)) - h0) / e
      );

      // specular glint off the surface, via the matcap
      vec3 vn = normalize(uNormalMat * sn);
      vec3 glint = texture2D(uMatcap, vn.xy * 0.5 + 0.5).rgb;

      // how edge-on the surface is: a grazing view makes the waterline a bright band
      float graze = 1.0 - abs(dot(rd, sn));
      float band = pow(graze, 3.0) * uSurfaceGlow;

      col += glint * (0.25 + band);

      // A meniscus where the surface meets the glass: liquid climbs the wall, so the
      // waterline bows up at the edges instead of cutting straight across.
      float wall = smoothstep(0.62, 1.0, length(sp.xz) / max(cavityRadius(sp.y), 1e-3));
      col += vec3(1.0, 0.99, 0.94) * wall * uFoam * 0.3;

      alpha = max(alpha, 0.55 + 0.45 * band);
    }

    gl_FragColor = vec4(col, alpha);
  }
`

export function makeLiquidMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    uniforms: {
      uMatcap: { value: makeMatcap() },
      uCamLocal: { value: new THREE.Vector3(0, 1, 6) },
      uNormal: { value: new THREE.Vector3(0, 1, 0) },
      uTangent: { value: new THREE.Vector3(1, 0, 0) },
      uBitangent: { value: new THREE.Vector3(0, 0, 1) },
      uFillH: { value: 1.0 },
      uTime: { value: 0 },
      uRipple: { value: 0.25 },
      uAbsorb: { value: new THREE.Vector3(...LIQUID.absorb) },
      uTint: { value: new THREE.Vector3(...hexToRgb(LIQUID.tint)) },
      uBrightness: { value: LIQUID.brightness },
      uWaveAmp: { value: LIQUID.waveAmp },
      uWaveFreq: { value: LIQUID.waveFreq },
      uWaveSpeed: { value: LIQUID.waveSpeed },
      uSurfaceGlow: { value: LIQUID.surfaceGlow },
      uFoam: { value: LIQUID.foam },
      uFoamDepth: { value: LIQUID.foamDepth },
      uBubbles: { value: LIQUID.bubbles },
      uCaustics: { value: LIQUID.caustics },
      uDepthGain: { value: LIQUID.depthGain },
      uNormalMat: { value: new THREE.Matrix3() },
    },
    side: THREE.FrontSide,
    transparent: true,
    depthWrite: false,
  })
}

const _inv = new THREE.Matrix4()
const _n = new THREE.Vector3()
const _t = new THREE.Vector3()
const _b = new THREE.Vector3()
const _up = new THREE.Vector3()

/**
 * Copy this frame's slosh state onto the material.
 * `state.upWorld` is the world-space direction pointing out of the liquid — i.e. minus
 * gravity, already perturbed by the slosh springs. It gets rotated into the bottle's own
 * frame here, so callers never have to know the bottle's orientation.
 */
export function updateLiquid(mat, state, group, camera) {
  if (!mat || !group || !camera) return
  const u = mat.uniforms

  u.uTime.value = state.time
  u.uRipple.value = state.ripple ?? 0.25

  _inv.copy(group.matrixWorld).invert()
  u.uCamLocal.value.copy(camera.position).applyMatrix4(_inv)

  _n.copy(state.upWorld ?? _up.set(0, 1, 0)).transformDirection(_inv)
  u.uNormal.value.copy(_n)

  // any tangent basis will do; the wave field is isotropic
  _up.set(0, 1, 0)
  if (Math.abs(_n.dot(_up)) > 0.95) _up.set(1, 0, 0)
  _t.crossVectors(_up, _n).normalize()
  _b.crossVectors(_n, _t).normalize()
  u.uTangent.value.copy(_t)
  u.uBitangent.value.copy(_b)

  // Solve for the plane that actually puts `fill` of the beer below it at this tilt. The
  // cavity is rotationally symmetric, so only the normal's component along the bottle's
  // own axis matters.
  u.uFillH.value = planeOffsetForFill(state.fill ?? 0.7, _n.y)

  _mv.multiplyMatrices(camera.matrixWorldInverse, group.matrixWorld)
  u.uNormalMat.value.getNormalMatrix(_mv)
}

const _mv = new THREE.Matrix4()
