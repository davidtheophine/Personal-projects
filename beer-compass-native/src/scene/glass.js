// Bottle glass, as a custom ShaderMaterial.
//
// NOT MeshPhysicalMaterial.transmission — that needs a render target, which expo-gl is the
// wrong place to rely on. Instead the glass is simply drawn after the liquid with
// fresnel-driven alpha: face-on it is nearly clear so you see the beer through it, and at
// grazing angles it goes bright and opaque. That ramp is most of what reads as "glass".
import * as THREE from 'three'
import { GLASS, hexToRgb } from './config.js'
import { makeMatcap } from './matcap.js'

const vert = /* glsl */ `
  varying vec3 vViewNormal;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    vec4 viewPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = viewPos.xyz;
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * viewPos;
  }
`

const frag = /* glsl */ `
  uniform sampler2D uMatcap;
  uniform vec3 uTint;
  uniform float uFresnel;
  uniform float uFresnelGain;
  uniform float uReflect;
  uniform float uSpecular;
  uniform float uRimGain;
  uniform float uThick;
  uniform float uReflectAlpha;
  uniform float uBaseAlpha;
  uniform float uFlip;      // +1 front faces, -1 back faces

  varying vec3 vViewNormal;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;

  void main() {
    vec3 N = normalize(vViewNormal) * uFlip;
    vec3 V = normalize(-vViewPos);
    float ndv = clamp(dot(N, V), 0.0, 1.0);

    float fres = pow(1.0 - ndv, uFresnel) * uFresnelGain;

    // matcap lookup: the view-space normal projected onto the sphere
    vec2 muv = N.xy * 0.5 + 0.5;
    vec3 refl = texture2D(uMatcap, muv).rgb;

    // a tighter second tap for the specular glint
    vec3 glint = texture2D(uMatcap, N.xy * 0.42 + 0.5).rgb;
    float glintAmt = pow(max(glint.r, max(glint.g, glint.b)), 3.0);

    vec3 col = uTint * 0.1 + refl * uReflect + glint * uSpecular * glintAmt;

    // Approaching the silhouette, the view passes along a long chord of glass rather than
    // straight through the wall. That goes dark and takes the glass's own tint with it.
    //
    // The exponent has to be STEEP. At 2.2 it crushed the whole neck to an opaque black
    // tube, because a narrow cylinder spends most of its width at a grazing angle — the
    // darkening belongs in the outer sliver only, not across the thing.
    float thickness = pow(1.0 - ndv, 5.5);
    col = mix(col, uTint * 0.06, thickness * uThick);

    // ...and a tight specular line sits right on the edge, on top of that dark band. The
    // dark-band-plus-bright-line pair is what actually says "glass".
    col += vec3(1.0, 0.99, 0.96) * pow(1.0 - ndv, 7.0) * uRimGain * 2.6;

    // Clear face-on, opaque through the thickness — thick glass transmits very little, so
    // the edges should hide what's behind them rather than glow.
    //
    // The reflection also has to drive alpha. A specular highlight is light ADDED to the
    // view, but under normal blending a near-transparent surface composites almost none of
    // its colour, so against a black background the highlights simply weren't there and
    // the glass read as a black tube.
    float reflLum = max(refl.r, max(refl.g, refl.b));
    float a = clamp(
      uBaseAlpha + thickness * 0.8 + fres * 0.2 + reflLum * uReflectAlpha,
      0.0,
      1.0
    );
    // Back faces contribute less, or the two passes stack into a milky bottle.
    if (uFlip < 0.0) a *= 0.3;

    gl_FragColor = vec4(col, a);
  }
`

export function makeGlassMaterial(side = THREE.FrontSide) {
  return new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    uniforms: {
      uMatcap: { value: makeMatcap() },
      uTint: { value: new THREE.Vector3(...hexToRgb(GLASS.tint)) },
      uFresnel: { value: GLASS.fresnel },
      uFresnelGain: { value: GLASS.fresnelGain },
      uReflect: { value: GLASS.reflect },
      uSpecular: { value: GLASS.specular },
      uRimGain: { value: GLASS.rimGain },
      uThick: { value: GLASS.thickness },
      uReflectAlpha: { value: GLASS.reflectAlpha },
      uBaseAlpha: { value: 0.07 },
      uFlip: { value: side === THREE.BackSide ? -1 : 1 },
    },
    side,
    transparent: true,
    depthWrite: false,
  })
}
