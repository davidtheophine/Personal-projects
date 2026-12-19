import * as THREE from 'three'
import { FLEX, FOLD_SIGN, SHEET, VFOLD_SIGN } from '../guideConfig.js'

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x)
const lerp = (a, b, t) => a + (b - a) * t
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0))
  return t * t * (3 - 2 * t)
}

// Accordion crease angles [c1,c2], the vertical-fold angle, and the flip, as a
// function of the single progress P. Folds happen one at a time (see the map in
// guideConfig): the accordion is closed while the vertical (un)folds, and open
// while the accordion moves.
export function poseFromProgress(P) {
  const closed = FOLD_SIGN.map((s) => s * Math.PI)
  let a = [0, 0]
  let phiV = 0
  let phiFlip = 0
  if (P <= 1) {
    a = [closed[0], closed[1]]
    phiV = lerp(Math.PI, 0, clamp01(P))
  } else if (P <= 2) {
    a = [lerp(closed[0], 0, clamp01(P - 1)), closed[1]]
  } else if (P <= 3) {
    a = [0, lerp(closed[1], 0, clamp01(P - 2))]
  } else if (P <= 4) {
    phiFlip = clamp01(P - 3) * Math.PI
  } else if (P <= 5) {
    a = [0, lerp(0, closed[1], clamp01(P - 4))]
    phiFlip = Math.PI
  } else if (P <= 6) {
    a = [lerp(0, closed[0], clamp01(P - 5)), closed[1]]
    phiFlip = Math.PI
  } else {
    a = [closed[0], closed[1]]
    phiV = lerp(0, Math.PI, clamp01(P - 6))
    phiFlip = Math.PI
  }
  return { a, phiV, phiFlip }
}

// A subdivided plane covering the fully-open sheet: x∈[0, panels·W], y∈[-W, W].
// The vertical crease is the line y=0; accordion creases are at x=k·W.
export function makePaperGeometry() {
  const { panelW, panels, segX, segY } = SHEET
  const totalW = panels * panelW
  const g = new THREE.PlaneGeometry(totalW, panelW * 2, segX, segY)
  g.translate(totalW / 2, 0, 0) // x: [0, totalW]; y already [-W, W]
  g.userData.rest = Float32Array.from(g.attributes.position.array)
  return g
}

// Deform the sheet in place for progress P. Bends the strip along its length
// (soft accordion creases), folds the bottom half up behind the top (soft
// vertical crease), and adds a gentle bow. Flip + framing are handled by the
// caller. `bowAmp` (× W) lets the caller pump extra flex from fold velocity /
// the page curl.
export function deformPaper(geometry, P, bowAmp = FLEX.bow) {
  const { panelW: W, panels, creaseBand, thickness } = SHEET
  const totalW = panels * W
  const nx = SHEET.segX + 1
  const dx = totalW / SHEET.segX
  const band = creaseBand * W
  const rest = geometry.userData.rest
  const pos = geometry.attributes.position.array

  const { a, phiV } = poseFromProgress(P)
  const stackAmt = (Math.abs(a[0]) + Math.abs(a[1])) / (2 * Math.PI)

  // Per-column frame: integrate the folded centreline C(x) and carry the
  // tangent T and surface normal N.
  const Cx = new Float64Array(nx)
  const Cz = new Float64Array(nx)
  const Tx = new Float64Array(nx)
  const Tz = new Float64Array(nx)
  const Nx = new Float64Array(nx)
  const Nz = new Float64Array(nx)
  let cx = 0
  let cz = 0
  for (let ix = 0; ix < nx; ix++) {
    const x = ix * dx
    let h = 0
    let layer = 0 // crease-crossings so far = stacking depth of this column
    for (let k = 1; k < panels; k++) {
      const r = smoothstep(k * W - band, k * W + band, x)
      h += a[k - 1] * r
      layer += r
    }
    const dxd = Math.cos(h)
    const dzd = -Math.sin(h)
    if (ix > 0) {
      cx += dxd * dx
      cz += dzd * dx
    }
    // Push each successive folded layer strictly behind the previous one — a
    // clean physical stack (front panel toward the camera). Ramps at the creases
    // only, so each panel stays flat; vanishes when unfolded.
    Cx[ix] = cx
    Cz[ix] = cz - layer * thickness * 5 * stackAmt
    Tx[ix] = dxd
    Tz[ix] = dzd
    Nx[ix] = Math.sin(h)
    Nz[ix] = Math.cos(h)
  }

  const amp = bowAmp * W
  const waveAmp = FLEX.wave * W
  const n = pos.length / 3
  for (let vi = 0; vi < n; vi++) {
    const ix = vi % nx
    const rx = rest[vi * 3]
    const ry = rest[vi * 3 + 1]

    const panelIdx = Math.min(panels - 1, Math.max(0, Math.floor(rx / W)))
    const fracX = (rx - panelIdx * W) / W
    // per-panel bulge + a gentle whole-sheet undulation so paper is never flat
    const bow =
      amp * Math.sin(Math.PI * fracX) * Math.sin((Math.PI * (ry + W)) / (2 * W)) +
      waveAmp * Math.sin(rx * 1.7 + ry * 0.7)

    if (ry >= 0) {
      pos[vi * 3] = Cx[ix] + Nx[ix] * bow
      pos[vi * 3 + 1] = ry
      pos[vi * 3 + 2] = Cz[ix] + Nz[ix] * bow
    } else {
      // rotate the up·ry offset about the tangent axis by the (eased) fold angle
      const ease = smoothstep(0, -band, ry)
      const theta = VFOLD_SIGN * phiV * ease
      const s = Math.sin(theta)
      const co = Math.cos(theta)
      // tuck the folded bottom half AWAY from the camera (world −z), not along
      // the local normal — a folded panel's normal points at the camera, which
      // would poke its back half forward.
      const sepWorld = thickness * (1 - co) * 0.5
      pos[vi * 3] = Cx[ix] - Tz[ix] * ry * s + Nx[ix] * bow
      pos[vi * 3 + 1] = ry * co
      pos[vi * 3 + 2] = Cz[ix] + Tx[ix] * ry * s + Nz[ix] * bow - sepWorld
    }
  }

  geometry.attributes.position.needsUpdate = true
  geometry.computeVertexNormals()
  geometry.computeBoundingBox()
}
