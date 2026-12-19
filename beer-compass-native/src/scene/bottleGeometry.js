// The bottle profile, and the ONE definition of the inner cavity shape.
//
// The liquid shader raymarches the bottle's interior, so the mesh it renders and the
// analytic shape the shader marches against have to be the same surface or the liquid will
// visibly poke through the glass. Both come from `cavityRadius(y)` below: JS samples it to
// build the lathe, and `CAVITY_GLSL` is the identical function for the shader. Change the
// profile in one place and they stay in agreement.
import * as THREE from 'three'
import { BOTTLE } from './config.js'

const { height: H, bodyRadius, neckRadius, lipRadius, wall, shoulderStart, shoulderEnd, lipStart } = BOTTLE

// Interior height: floor sits one wall-thickness up, the mouth is the top of the neck.
export const CAVITY = {
  y0: wall,
  y1: H - wall,
  bodyR: bodyRadius - wall,
  neckR: neckRadius - wall,
  shoulderStart,
  shoulderEnd,
}

function smoothstep(e0, e1, x) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

/** Interior radius at local height y. The JS twin of `cavityRadius` in CAVITY_GLSL. */
export function cavityRadius(y) {
  return CAVITY.bodyR + (CAVITY.neckR - CAVITY.bodyR) * smoothstep(CAVITY.shoulderStart, CAVITY.shoulderEnd, y)
}

/** Identical to `cavityRadius` above, for the liquid shader. Keep the two in sync. */
export const CAVITY_GLSL = /* glsl */ `
  const float CAV_Y0 = ${CAVITY.y0.toFixed(5)};
  const float CAV_Y1 = ${CAVITY.y1.toFixed(5)};
  const float CAV_BODY_R = ${CAVITY.bodyR.toFixed(5)};
  const float CAV_NECK_R = ${CAVITY.neckR.toFixed(5)};
  const float CAV_SH0 = ${CAVITY.shoulderStart.toFixed(5)};
  const float CAV_SH1 = ${CAVITY.shoulderEnd.toFixed(5)};

  float cavityRadius(float y) {
    return mix(CAV_BODY_R, CAV_NECK_R, smoothstep(CAV_SH0, CAV_SH1, y));
  }

  // Negative inside the cavity, positive outside. Not a true distance field (the radial
  // term dominates), which is fine — it is only used to find where a ray leaves.
  float cavitySDF(vec3 p) {
    float radial = length(p.xz) - cavityRadius(p.y);
    float caps = max(CAV_Y0 - p.y, p.y - CAV_Y1);
    return max(radial, caps);
  }
`

function lathe(points, segments = BOTTLE.radialSegments, phiStart = 0) {
  return new THREE.LatheGeometry(points, segments, phiStart, Math.PI * 2)
}

/**
 * Outer glass surface. Same shoulder as the cavity plus a wall, with the details the
 * silhouette needs and the shader doesn't care about: a rounded heel and a flared lip.
 */
export function makeGlassGeometry() {
  const pts = []
  const n = BOTTLE.profileSamples

  // rounded heel, from the base edge up to full body radius
  const heelSteps = 10
  for (let i = 0; i <= heelSteps; i++) {
    const t = i / heelSteps
    const a = (t * Math.PI) / 2
    pts.push(new THREE.Vector2(bodyRadius - BOTTLE.heel * (1 - Math.sin(a)), BOTTLE.heel * (1 - Math.cos(a))))
  }

  // body + shoulder + neck, straight off the shared profile
  for (let i = 1; i <= n; i++) {
    const y = BOTTLE.heel + ((lipStart - BOTTLE.heel) * i) / n
    pts.push(new THREE.Vector2(cavityRadius(y) + wall, y))
  }

  // Lip: the crown ring a real bottle has. Rounded over several points — a two-point
  // flare reads as a square flap sticking off the neck.
  const lipBase = lipStart
  const lipTop = H
  const ring = 8
  for (let i = 1; i <= ring; i++) {
    const t = i / ring
    // swell out to the crown diameter and back in to the rim
    const swell = Math.sin(t * Math.PI * 0.85)
    const r = cavityRadius(lipBase) + wall + (lipRadius - cavityRadius(lipBase) - wall) * swell
    pts.push(new THREE.Vector2(r, lipBase + (lipTop - lipBase) * t))
  }
  // close the rim inward to the mouth
  pts.push(new THREE.Vector2(cavityRadius(lipTop) + wall * 0.15, lipTop))

  const g = lathe(pts)
  g.computeVertexNormals()
  return g
}

/**
 * The crown cap. Without it the mouth of the bottle is a grey glass stub, which is one of
 * the things that most makes a render read as a model rather than a bottle.
 */
export function makeCapGeometry() {
  const r = lipRadius * 1.1
  const top = H + 0.014
  const bottom = H - 0.062
  const pts = [
    new THREE.Vector2(0, top),
    new THREE.Vector2(r * 0.8, top),
    new THREE.Vector2(r * 0.97, top - 0.006),
    new THREE.Vector2(r, top - 0.016),
    new THREE.Vector2(r, bottom + 0.012),
    new THREE.Vector2(r * 0.93, bottom + 0.002),
    new THREE.Vector2(r * 0.9, bottom),
  ]
  const g = lathe(pts)
  g.computeVertexNormals()
  return g
}

/** The interior volume the liquid shader renders. Sampled from `cavityRadius`. */
export function makeCavityGeometry() {
  const pts = [new THREE.Vector2(0, CAVITY.y0)]
  const n = BOTTLE.profileSamples
  for (let i = 0; i <= n; i++) {
    const y = CAVITY.y0 + ((CAVITY.y1 - CAVITY.y0) * i) / n
    pts.push(new THREE.Vector2(cavityRadius(y), y))
  }
  const g = lathe(pts)
  g.computeVertexNormals()
  return g
}

/**
 * Paper label around the body, and the foil band around the neck.
 *
 * LatheGeometry gives u = around the circumference and v = along the profile, so the label
 * texture is landscape: its X wraps the bottle (brand name reads across it, as on a real
 * bottle) and its Y runs from the label's bottom edge to its top.
 *
 * phiStart is -PI so that u = 0.5 lands on local +Z, the side facing the camera. Without
 * it u = 0 faces front and the artwork straddles the texture's wrap seam.
 */
export function makeLabelGeometry(bottomY, topY, lift) {
  const pts = []
  const n = 12
  for (let i = 0; i <= n; i++) {
    const y = bottomY + ((topY - bottomY) * i) / n
    pts.push(new THREE.Vector2(cavityRadius(y) + wall + lift, y))
  }
  const g = lathe(pts, BOTTLE.radialSegments, -Math.PI)
  g.computeVertexNormals()
  return g
}
