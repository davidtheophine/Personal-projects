// The Writer's shadows: a soft key light's, sharp where a thing touches what it falls on and softer the
// further it falls (percentage-closer soft shadows). A shadow map blurred by one fixed amount gets
// both wrong at once: the light through a sprocket hole goes to a blob, and a can stood on the
// ledge floats in a halo.
//
// It replaces three's basic shadow lookup (BasicShadowMap: a plain depth map), for this page only:
//   1. the blockers: the depths in the map, round the point, that are nearer the light than it;
//   2. the penumbra: their mean distance to the point, times the light's size;
//   3. the light that gets past them: a 32-tap comparison over that disc.
//
//   installSoftShadows(light, { reach })   once, before the first render: the light's shadow camera
//                                  must be orthographic (a directional light) and already sized
import * as THREE from 'three'

const SIZE = 0.13 // the key light's angular radius, tan(θ): a softbox about 15° across, as seen from here
let installed = false

// reach: cm, the furthest a shadow falls in the scene (along the light): the blockers are looked for
// that far round
export function installSoftShadows(light, { reach = 4.5 } = {}) {
  if (installed) return
  const REACH = reach
  const c = light.shadow.camera
  const depth = c.far - c.near // cm a unit of the map's depth
  const span = [c.right - c.left, c.top - c.bottom] // cm the map spans
  const v2 = (a, b) => `vec2(${a.toFixed(6)}, ${b.toFixed(6)})`
  const perDepth = v2((depth * SIZE) / span[0], (depth * SIZE) / span[1]) // uv of penumbra radius per unit of depth apart
  const search = v2((REACH * SIZE) / span[0], (REACH * SIZE) / span[1])
  // the basic lookup is the last getShadow on a plain sampler2D (after PCF's and VSM's); three's
  // build strips the chunk's comments, so it's found by its signature
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment
  const sig = 'float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {'
  const at = chunk.lastIndexOf(sig)
  const end = chunk.indexOf('return mix( 1.0, shadow, shadowIntensity );', at)
  const close = chunk.indexOf('}', end)
  if (at < 0 || end < 0 || close < 0 || chunk.indexOf(sig) === at) throw new Error('softShadows: three’s shadow chunk has changed')
  const soft = /* glsl */ `// the Writer's soft shadows (softShadows.js)

		float wSoftNoise( vec2 p ) {
			return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 wSoftDisk( int i, int n, float phi ) {
			float r = sqrt( ( float( i ) + 0.5 ) / float( n ) );
			float t = float( i ) * 2.399963229728653 + phi;
			return vec2( cos( t ), sin( t ) ) * r;
		}

		${sig}
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float zr = 1.0 - ( shadowCoord.z - shadowBias );
			#else
				float zr = shadowCoord.z + shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			if ( ! inFrustum || zr > 1.0 ) return 1.0;
			float phi = wSoftNoise( gl_FragCoord.xy ) * PI2;
			// 1. the blockers round it
			float sum = 0.0;
			float n = 0.0;
			for ( int i = 0; i < 24; i ++ ) {
				float d = texture2D( shadowMap, shadowCoord.xy + wSoftDisk( i, 24, phi ) * ${search} ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					d = 1.0 - d;
				#endif
				if ( d < zr ) {
					sum += d;
					n += 1.0;
				}
			}
			if ( n < 0.5 ) return 1.0;
			// 2. the penumbra, from how far they are
			vec2 r = max( ( zr - sum / n ) * ${perDepth}, vec2( 0.75 ) / shadowMapSize );
			// 3. the light past them
			float lit = 0.0;
			for ( int i = 0; i < 32; i ++ ) {
				float d = texture2D( shadowMap, shadowCoord.xy + wSoftDisk( i, 32, phi + 1.7 ) * r ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					d = 1.0 - d;
				#endif
				lit += step( zr, d );
			}
			return mix( 1.0, lit / 32.0, shadowIntensity );
		`
  THREE.ShaderChunk.shadowmap_pars_fragment = chunk.slice(0, at) + soft + chunk.slice(close)
  installed = true
}
