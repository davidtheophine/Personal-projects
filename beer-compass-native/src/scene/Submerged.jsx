// "You're in the beer."
//
// A full-screen pass rather than literally flying the camera inside the cavity mesh:
// putting the camera inside geometry means its front faces are behind you and there is
// nothing left to draw. Cross-fading to this instead is both robust and easier to art
// direct — rising bubbles, caustics overhead, amber falling off to the edges.
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { LIQUID, hexToRgb } from './config.js'

const vert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const frag = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uAspect;
  uniform vec3 uTint;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }

  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  float fbm(vec2 p) {
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; }
    return s;
  }

  /** One layer of bubbles streaming upward past the lens. */
  float bubbleLayer(vec2 q, float scale, float speed, float size, out float rimOut) {
    vec2 g = q * scale;
    g.y -= uTime * speed;
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5;
    // jitter each cell so the grid never shows, and drop most of them: a bottle of lager
    // has a few streams of bubbles, not a carpet of them
    f -= (vec2(hash(cell), hash(cell + 7.3)) - 0.5) * 0.7;
    float keep = step(0.62, hash(cell + 19.7));
    float r = size * (0.4 + 0.6 * hash(cell + 3.1)) * keep;
    float d = length(f);
    float body = 1.0 - smoothstep(r * 0.35, r, d);
    // a bright crescent on the upper edge, which is what actually reads as a bubble
    float rim = (1.0 - smoothstep(r * 0.82, r * 1.02, d)) * smoothstep(r * 0.42, r * 0.8, d);
    rimOut = rim * smoothstep(-0.1, 0.4, -f.y);
    return body;
  }

  void main() {
    vec2 q = (vUv - 0.5) * vec2(uAspect, 1.0);
    float up = vUv.y;

    // Amber all the way up. The temptation is to make the top bright, but pushing a warm
    // hue toward white just desaturates it into grey — so brighten along the hue instead.
    vec3 deep = uTint * vec3(0.30, 0.12, 0.02);
    vec3 shallow = uTint * vec3(1.15, 0.72, 0.24);
    vec3 col = mix(deep, shallow, pow(up, 1.45));

    // light coming down through the surface above
    float shaft = pow(up, 3.5);
    col += uTint * shaft * 0.30;

    // caustics rippling across, strongest overhead
    float caus = fbm(q * 5.0 + vec2(0.0, uTime * 0.5));
    caus = pow(abs(caus - 0.5) * 2.0, 2.4);
    col += uTint * vec3(1.0, 0.7, 0.3) * caus * 0.34 * (0.3 + 0.7 * up);

    // three parallax layers of bubbles
    float r1, r2, r3;
    float b1 = bubbleLayer(q, 5.0, 0.26, 0.20, r1);
    float b2 = bubbleLayer(q + 11.0, 9.0, 0.46, 0.15, r2);
    float b3 = bubbleLayer(q - 5.0, 15.0, 0.78, 0.10, r3);
    float body = b1 * 0.5 + b2 * 0.4 + b3 * 0.3;
    float rim = r1 + r2 * 0.85 + r3 * 0.7;
    // bubbles are gas: they scatter the amber rather than adding white
    col += uTint * vec3(1.0, 0.82, 0.45) * body * 0.30;
    col += vec3(1.0, 0.93, 0.76) * rim * 0.42;

    // Heavy vignette: the bar cards sit on top of this and have to stay readable.
    float v = 1.0 - smoothstep(0.18, 0.92, length(q) * 1.18);
    col *= 0.24 + 0.76 * v;
    // and darken the bottom third, where the carousel lives
    col *= mix(0.55, 1.0, smoothstep(0.0, 0.42, up));

    gl_FragColor = vec4(col, uOpacity);
  }
`

/**
 * @param progress  () => 0..1, how far into the beer we are. Fades in over the back half
 *                  of the dive, so the bottle is still readable on the way down.
 */
export default function Submerged({ progress, distance = 0.4 }) {
  const mesh = useRef()
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uAspect: { value: 1 },
          uTint: { value: new THREE.Vector3(...hexToRgb(LIQUID.tint)) },
        },
        transparent: true,
        depthWrite: false,
        depthTest: false,
      }),
    [],
  )

  useFrame((_, dt) => {
    material.uniforms.uTime.value += dt
    const p = progress()
    const o = Math.max(0, Math.min(1, (p - 0.45) / 0.55))
    material.uniforms.uOpacity.value = o
    if (!mesh.current) return
    mesh.current.visible = o > 0.001
    // pinned in front of the camera, so it covers the frame whatever the dolly is doing
    mesh.current.position.set(camera.position.x, camera.position.y, camera.position.z - distance)
    const h = 2 * distance * Math.tan((camera.fov * Math.PI) / 360)
    const aspect = size.width / size.height
    mesh.current.scale.set(h * aspect * 1.02, h * 1.02, 1)
    material.uniforms.uAspect.value = aspect
  })

  return (
    <mesh ref={mesh} material={material} renderOrder={100} visible={false}>
      <planeGeometry args={[1, 1]} />
    </mesh>
  )
}
