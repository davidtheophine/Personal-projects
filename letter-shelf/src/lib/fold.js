// The letter: one sheet folded in thirds as an accordion (a Z), seen side-on.
//
// Every fold, the flip and the bow turn about the screen's x axis, so the sheet is a ruled
// surface: its shape is a curve in the y–z plane (the cross-section), extruded across x. The
// curve is cut into flat strips; each strip is drawn as one perspective piece
// (homography.js), and the strips are painted back to front in an order that is exact for a
// curve seen from a point (paintOrder).
//
// Sheet coordinates: v runs down the sheet from 0 (the top edge of the letter) to L. The
// panels are T (top, v 0–h), M (middle, h–2h) and B (bottom, 2h–L), with creases at h and 2h.
// Heading is the angle of the sheet's direction of travel from +y (down the screen) toward
// +z (out of the screen, toward the viewer).
//
// The accordion: crease 1 turns the sheet back into the page by φ1, crease 2 turns it out
// again by φ2. Folded (φ = π) the stack is T in front, M behind it facing away, B behind M
// facing front — so the packet's back is B's back, which carries the sender and subject.
// Flipped over (rotated π about x) that back faces the viewer: the card on the shelf.

const PI = Math.PI
const DEG = PI / 180
/** Half-width of a crease's bend when it's fully closed: about the paper's own thickness, so
 *  the closed packet is as thin as a card (two U-turns of radius ~0.5 pt). */
export const CLOSED_BAND = 0.75
const MAX_TURN = 8 * DEG // the most a single strip in a crease band turns
const MIN_STRIP = 0.5 // pt: band strips are never thinner than this
const PANEL_STRIPS = 4 // panels are flat at rest; a few strips let the bow curve them

function smooth(e0, e1, x) {
  'worklet'
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

/**
 * The crease angles and bend widths for a pose. o1, o2: how open each crease is (0 folded,
 * 1 open; a spring may carry them slightly past 1, which bends the paper past flat — the
 * flutter). soft: the bend's half-width, in pt, when open.
 */
export function creases(L, panels, o1, o2, soft) {
  'worklet'
  const h = L / panels
  return {
    v1: h,
    v2: 2 * h,
    phi1: PI * (1 - o1),
    phi2: PI * (1 - o2),
    b1: CLOSED_BAND + (soft - CLOSED_BAND) * Math.min(1, Math.max(0, o1)),
    b2: CLOSED_BAND + (soft - CLOSED_BAND) * Math.min(1, Math.max(0, o2)),
  }
}

/** The sheet's heading at v, before the flip. */
export function heading(c, v) {
  'worklet'
  return -c.phi1 * smooth(c.v1 - c.b1, c.v1 + c.b1, v) + c.phi2 * smooth(c.v2 - c.b2, c.v2 + c.b2, v)
}

function bandStrips(phi, b) {
  'worklet'
  const byTurn = Math.ceil(Math.abs(phi) / MAX_TURN)
  const byWidth = Math.max(1, Math.floor((2 * b) / MIN_STRIP))
  return Math.max(1, Math.min(byTurn, byWidth))
}

/** The v positions the sheet is cut at. */
export function cuts(L, c) {
  'worklet'
  const out = [0]
  const span = (a, b, n) => {
    for (let i = 1; i <= n; i++) out.push(a + ((b - a) * i) / n)
  }
  span(0, c.v1 - c.b1, PANEL_STRIPS)
  span(c.v1 - c.b1, c.v1 + c.b1, bandStrips(c.phi1, c.b1))
  span(c.v1 + c.b1, c.v2 - c.b2, PANEL_STRIPS)
  span(c.v2 - c.b2, c.v2 + c.b2, bandStrips(c.phi2, c.b2))
  span(c.v2 + c.b2, L, PANEL_STRIPS)
  return out
}

/**
 * The sheet laid out on screen, as strips.
 *
 * pose: {
 *   o1, o2      crease openness (see creases)
 *   soft        open crease half-width, pt
 *   flip        0 = the outside (address) toward the viewer, 1 = the letter toward the viewer
 *   flipDir     which way it turns over (±1)
 *   lift        pt toward the viewer, on top of everything
 *   bow         pt: the whole sheet bows by this much at its middle (all layers together)
 *   cy          screen y the sheet is centred on; dy: an extra drop (the flick-down drag)
 * }
 * Returns { strips: [{ va, vb, y0, z0, theta, k }], top, bottom } with each strip running
 * from (y0, z0) along heading theta, stretched by k, and the sheet's screen y extent.
 */
export function layoutSheet(L, panels, pose) {
  'worklet'
  const c = creases(L, panels, pose.o1, pose.o2, pose.soft)
  const vs = cuts(L, c)
  const n = vs.length
  // Integrate the cross-section from the top edge.
  const ys = new Array(n)
  const zs = new Array(n)
  ys[0] = 0
  zs[0] = 0
  for (let i = 1; i < n; i++) {
    const len = vs[i] - vs[i - 1]
    const th = heading(c, (vs[i] + vs[i - 1]) / 2)
    ys[i] = ys[i - 1] + len * Math.cos(th)
    zs[i] = zs[i - 1] + len * Math.sin(th)
  }
  let ymin = Infinity
  let ymax = -Infinity
  let zmin = Infinity
  let zmax = -Infinity
  for (let i = 0; i < n; i++) {
    if (ys[i] < ymin) ymin = ys[i]
    if (ys[i] > ymax) ymax = ys[i]
    if (zs[i] < zmin) zmin = zs[i]
    if (zs[i] > zmax) zmax = zs[i]
  }
  // Turn the whole thing over about its middle, centre it on cy, lift it toward the viewer.
  const yc = (ymin + ymax) / 2
  const zc = (zmin + zmax) / 2
  const psi = pose.flipDir * PI * (1 - pose.flip)
  const cp = Math.cos(psi)
  const sp = Math.sin(psi)
  let top = Infinity
  let bottom = -Infinity
  for (let i = 0; i < n; i++) {
    const dy = ys[i] - yc
    const dz = zs[i] - zc
    ys[i] = pose.cy + dy * cp - dz * sp + pose.dy
    zs[i] = zc + dy * sp + dz * cp + pose.lift
    if (ys[i] < top) top = ys[i]
    if (ys[i] > bottom) bottom = ys[i]
  }
  // The bow: every layer at the same height moves the same way, so a folded stack bends as
  // one and its layers never pass through each other.
  if (pose.bow !== 0 && bottom > top) {
    const mid = (top + bottom) / 2
    const half = (bottom - top) / 2
    for (let i = 0; i < n; i++) {
      const q = (ys[i] - mid) / half
      zs[i] += pose.bow * Math.max(0, 1 - q * q)
    }
  }
  const strips = new Array(n - 1)
  for (let i = 0; i < n - 1; i++) {
    const dy = ys[i + 1] - ys[i]
    const dz = zs[i + 1] - zs[i]
    const len = vs[i + 1] - vs[i]
    strips[i] = {
      va: vs[i],
      vb: vs[i + 1],
      y0: ys[i],
      z0: zs[i],
      theta: Math.atan2(dz, dy),
      k: Math.hypot(dy, dz) / len,
    }
  }
  return { strips, top, bottom, creases: c, psi }
}

// --- Paint order --------------------------------------------------------------------------

/** Where the strip's line crosses the eye's ray through screen y `ys`: its depth z there. */
function depthAt(s, ys, ey, P) {
  'worklet'
  const len = (s.vb - s.va) * s.k
  const ya = s.y0
  const za = s.z0
  const yb = ya + len * Math.cos(s.theta)
  const zb = za + len * Math.sin(s.theta)
  const den = yb - ya + ((ys - ey) * (zb - za)) / P
  if (Math.abs(den) < 1e-9) return Math.max(za, zb)
  let t = ((ys - ey) * (1 - za / P) - (ya - ey)) / den
  t = Math.min(1, Math.max(0, t))
  return za + t * (zb - za)
}

/** The strip's extent in screen y, as seen from the eye. */
function screenSpan(s, ey, P) {
  'worklet'
  const len = (s.vb - s.va) * s.k
  const ya = s.y0
  const za = s.z0
  const yb = ya + len * Math.cos(s.theta)
  const zb = za + len * Math.sin(s.theta)
  const a = ey + (ya - ey) / (1 - za / P)
  const b = ey + (yb - ey) / (1 - zb / P)
  return a < b ? [a, b] : [b, a]
}

function meanZ(s) {
  'worklet'
  return s.z0 + 0.5 * (s.vb - s.va) * s.k * Math.sin(s.theta)
}

/**
 * Back-to-front order for strips seen from (ey, P). Two strips only constrain each other
 * where their screen extents overlap; along a ray through the middle of the overlap the
 * nearer one (larger z) is painted later. A topological sort of those constraints is exact
 * for a curve that doesn't cross itself, which a folded sheet never does.
 */
export function paintOrder(strips, ey, P) {
  'worklet'
  const n = strips.length
  const spans = new Array(n)
  for (let i = 0; i < n; i++) spans[i] = screenSpan(strips[i], ey, P)
  const after = new Array(n) // after[i]: strips that must be painted after i
  const indeg = new Array(n)
  for (let i = 0; i < n; i++) {
    after[i] = []
    indeg[i] = 0
  }
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const lo = Math.max(spans[i][0], spans[j][0])
      const hi = Math.min(spans[i][1], spans[j][1])
      if (hi - lo <= 0.01) continue
      const ym = (lo + hi) / 2
      const zi = depthAt(strips[i], ym, ey, P)
      const zj = depthAt(strips[j], ym, ey, P)
      if (zi > zj + 1e-6) {
        after[j].push(i)
        indeg[i]++
      } else if (zj > zi + 1e-6) {
        after[i].push(j)
        indeg[j]++
      }
    }
  }
  const order = []
  const ready = []
  for (let i = 0; i < n; i++) if (indeg[i] === 0) ready.push(i)
  while (ready.length) {
    // among the free ones, the deepest first: keeps ties stable
    let best = 0
    for (let r = 1; r < ready.length; r++) if (meanZ(strips[ready[r]]) < meanZ(strips[ready[best]])) best = r
    const i = ready.splice(best, 1)[0]
    order.push(i)
    for (const j of after[i]) if (--indeg[j] === 0) ready.push(j)
  }
  if (order.length < n) {
    // a numerical cycle: paint what's left deepest first
    const left = []
    for (let i = 0; i < n; i++) if (order.indexOf(i) < 0) left.push(i)
    left.sort((a, b) => meanZ(strips[a]) - meanZ(strips[b]))
    for (const i of left) order.push(i)
  }
  return order
}

// --- Light --------------------------------------------------------------------------------

/**
 * How bright paper is at heading θ (after the flip), on its front (side 1) or back (side −1),
 * relative to the same paper lying flat facing the viewer. Light comes from in front of the
 * sheet, `tilt` above the eye line.
 */
export function brightness(theta, side, light) {
  'worklet'
  const ly = -Math.sin(light.tilt * DEG)
  const lz = Math.cos(light.tilt * DEG)
  const ny = -Math.sin(theta) * side
  const nz = Math.cos(theta) * side
  const diffuse = Math.max(0, ny * ly + nz * lz)
  const flat = light.ambient + (1 - light.ambient) * lz
  return Math.min(1, (light.ambient + (1 - light.ambient) * diffuse) / flat)
}

/**
 * Gradient stops along the sheet (positions 0–1 over v, and a brightness each) for one side.
 * Each strip contributes its middle; crease bands also take the inside-of-the-fold shadow on
 * the side that's concave (crease 1's back, crease 2's front), which is the side a closed
 * packet hides, so the shelf card never shows it. `memory`, in degrees, tilts the middle panel
 * as a letter that was once folded does, eased in over `memoryWidth` pt either side of each
 * crease: shading only, so the open letter stays geometrically flat and crisp.
 */
export function shadeStops(sheet, L, side, light) {
  'worklet'
  const c = sheet.creases
  const open = Math.min(1, Math.max(0, Math.min(1 - c.phi1 / PI, 1 - c.phi2 / PI)))
  const mem = light.memory * DEG * open
  const pos = []
  const val = []
  const strips = sheet.strips
  for (let i = 0; i < strips.length; i++) {
    const s = strips[i]
    const v = (s.va + s.vb) / 2
    const spread = light.memoryWidth || 4
    const m = -mem * smooth(c.v1 - c.b1 - spread, c.v1 + c.b1 + spread, v) + mem * smooth(c.v2 - c.b2 - spread, c.v2 + c.b2 + spread, v)
    let b = brightness(s.theta + m, side, light)
    const shut = side < 0 ? Math.min(1, Math.max(0, c.phi1 / PI)) : Math.min(1, Math.max(0, c.phi2 / PI))
    const at = side < 0 ? c.v1 : c.v2
    const reach = (side < 0 ? c.b1 : c.b2) + 6
    const q = (v - at) / reach
    b *= 1 - light.creaseShadow * shut * Math.exp(-q * q)
    pos.push(v / L)
    val.push(b)
  }
  if (pos[0] > 0) {
    pos.unshift(0)
    val.unshift(val[0])
  }
  if (pos[pos.length - 1] < 1) {
    pos.push(1)
    val.push(val[val.length - 1])
  }
  return { pos, val }
}
