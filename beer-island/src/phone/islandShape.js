// The circle island's shape, as worklets (they run on the UI thread every frame of the morph):
//
//   neck    the island's pill part: the hardware pill at rest, the compact pill when folded
//   circle  a drop that swells out of the pill's middle and hangs below it as the island opens
//   bridge  the two fillets that join them, so the pill and the circle read as one liquid shape
//
// All in stage points. Plain JS (islandShape.test.mjs): the 'worklet' strings are no-ops in
// Node. A worklet captures what it calls when it's defined, so helpers come first.
import { CIRCLE, COMPACT, PILL, STAGE } from './islandGeometry.js'
import { mix } from './motion.js'

function f2(v) {
  'worklet'
  return Math.round(v * 100) / 100
}

/** The pill part at `wide` (0 the hardware pill .. 1 the compact one). */
export function neckAt(wide) {
  'worklet'
  const width = mix(PILL.width, COMPACT.width, wide)
  const height = mix(PILL.height, COMPACT.height, wide)
  const top = mix(PILL.top, COMPACT.top, wide)
  const radius = Math.min(mix(PILL.radius, COMPACT.radius, wide), height / 2)
  return { left: (STAGE.width - width) / 2, top, width, height, radius }
}

/**
 * The circle at open progress t (0 tucked inside the pill .. 1 open; a spring takes it a little
 * past 1 and back): it grows from the pill's height to its full size while its centre drops
 * from the pill's middle to its place, so its top stays inside the pill's foot all the way.
 */
export function circleAt(t) {
  'worklet'
  const r0 = PILL.height / 2
  const r = Math.max(0.5, mix(r0, CIRCLE.r, t))
  const cy = mix(PILL.top + r0, CIRCLE.cy, t)
  return { cx: CIRCLE.cx, cy, r }
}

/**
 * The fillets between the neck n (a stadium) and the circle c, as one SVG path: the left one,
 * then its mirror. Each is a circle of radius rf tangent to both shapes from outside: to the
 * neck's flat underside when it lands on it, else to its round end. The filled region runs
 * from inside the neck, along the fillet's arc, to the circle and back up the axis, so it only
 * adds the web between the two (everything else it covers is already black). '' when there's
 * nothing to join (the circle still inside the pill, or hanging free of it).
 */
export function bridgePath(n, c, rf) {
  'worklet'
  const cx = c.cx
  const er = n.radius
  const ex = n.left + er // the left end's centre
  const ey = n.top + er
  const nb = n.top + n.height // the neck's underside
  if (c.cy + c.r <= nb + 0.5) return '' // still inside the pill
  let fx = 0
  let fy = 0
  let tex = 0
  let tey = 0
  let sx = 0
  let sy = 0
  let found = false
  // the fillet on the flat underside: centre rf below it, rf + r from the circle's centre
  const fyA = nb + rf
  const dyA = c.cy - fyA
  const RA = c.r + rf
  if (Math.abs(dyA) < RA) {
    const fxA = cx - Math.sqrt(RA * RA - dyA * dyA)
    if (fxA >= ex) {
      fx = fxA
      fy = fyA
      tex = fxA
      tey = nb
      sx = fxA
      sy = nb - 0.6
      found = true
    }
  }
  if (!found) {
    // on the round end: rf + er from its centre and rf + r from the circle's
    const a = er + rf
    const b = c.r + rf
    const dx = cx - ex
    const dy = c.cy - ey
    const d = Math.sqrt(dx * dx + dy * dy)
    if (d < 1e-6 || d > a + b || d < Math.abs(a - b)) return ''
    const l = (a * a - b * b + d * d) / (2 * d)
    const h = Math.sqrt(Math.max(0, a * a - l * l))
    const ux = dx / d
    const uy = dy / d
    // the outer of the two solutions: left of the line from the end to the circle's centre
    fx = ex + l * ux - h * uy
    fy = ey + l * uy + h * ux
    tex = ex + (er * (fx - ex)) / a
    tey = ey + (er * (fy - ey)) / a
    sx = ex
    sy = ey
  }
  // where the fillet touches the circle
  const gx = fx - cx
  const gy = fy - c.cy
  const gl = Math.sqrt(gx * gx + gy * gy) || 1
  const tbx = cx + (c.r * gx) / gl
  const tby = c.cy + (c.r * gy) / gl
  // the short way round the fillet's centre, from the neck to the circle
  const cross = (tex - fx) * (tby - fy) - (tey - fy) * (tbx - fx)
  const sweep = cross > 0 ? 1 : 0
  const m = (x) => f2(2 * cx - x)
  const left = `M${f2(sx)} ${f2(sy)}L${f2(tex)} ${f2(tey)}A${f2(rf)} ${f2(rf)} 0 0 ${sweep} ${f2(tbx)} ${f2(tby)}L${f2(cx)} ${f2(c.cy)}L${f2(cx)} ${f2(sy)}Z`
  const right = `M${m(sx)} ${f2(sy)}L${m(tex)} ${f2(tey)}A${f2(rf)} ${f2(rf)} 0 0 ${1 - sweep} ${m(tbx)} ${f2(tby)}L${f2(cx)} ${f2(c.cy)}L${f2(cx)} ${f2(sy)}Z`
  return left + right
}

/** The same fillets' circles and tangent points, for the tests (null when there's no join). */
export function bridgeGeometry(n, c, rf) {
  const d = bridgePath(n, c, rf)
  if (!d) return null
  const nums = d.match(/-?\d+(\.\d+)?/g).map(Number)
  // M sx sy L tex tey A rf rf 0 0 sw tbx tby ...
  return { start: [nums[0], nums[1]], te: [nums[2], nums[3]], tb: [nums[9], nums[10]], d }
}
