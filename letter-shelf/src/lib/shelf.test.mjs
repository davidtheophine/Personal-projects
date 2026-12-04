import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cascadeEye, loopDistance, shelfCapacity, shelfPose, wrap } from './shelf.js'
import { paintOrder } from './fold.js'
import { mapPoint, pieceMatrix } from './homography.js'

const close = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg ?? ''} ${a} ≉ ${b}`)

// --- The playground's vertical shelf, as CSS, for reference --------------------------------
// The y-axis branch of shelfPose from portfolio commit 7b77da3^, uncropped, returning the
// numbers its transform string was built from.
function cssPose(d, extent, f, p) {
  const LEAVE = 1.25
  const side = d < 0 ? -1 : 1
  const place = Math.abs(d)
  const t = Math.min(place, 1)
  const behind = Math.max(place - 1, 0)
  const P = p.perspective
  const rad = (p.angle * Math.PI) / 180
  const t2 = t * t
  const t3 = t2 * t
  const ease = t2 * (3 - 2 * t)
  const line = f.centre + side * f.reach
  const pivot0 = f.centre + side * (extent / 2)
  const u0 = extent / 2 - f.reach
  const uV = -(1 - f.vanish) * f.reach
  const lens = P / (P + p.depth + extent * Math.sin(rad))
  const front = uV + extent * Math.cos(rad) - uV / lens
  const atDepth = P / (P + p.depth)
  const frontSeen = uV + (front - uV) * atDepth
  const most = p.gap * atDepth
  const room = side < 0 ? p.roomTop : p.roomBottom
  const gapSeen = p.visible <= 1 ? most : Math.max(8, Math.min(most, (room - frontSeen) / (p.visible - 1)))
  const span = Math.max(frontSeen - u0, 0)
  const leave = Math.min(span * LEAVE, 3 * span)
  const seen = (2 * t3 - 3 * t2 + 1) * u0 + (t3 - 2 * t2 + t) * leave + (3 * t2 - 2 * t3) * frontSeen + (t3 - t2) * gapSeen + behind * gapSeen
  const push = p.depth * ease
  const u = uV + ((seen - uV) * (P + push)) / P
  const pos = line + side * u
  const vp = line + side * uV
  return { move: vp - pivot0, back: pos - vp, push, turn: p.angle * ease * (side < 0 ? -1 : 1), at: side < 0 ? 0 : extent }
}

// 4×4s for column vectors, as CSS defines them.
const mul = (a, b) => a.map((row) => [0, 1, 2, 3].map((j) => row.reduce((s, v, k) => s + v * b[k][j], 0)))
const T = (x, y, z) => [[1, 0, 0, x], [0, 1, 0, y], [0, 0, 1, z], [0, 0, 0, 1]]
const PER = (P) => [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, -1 / P, 1]]
const RX = (deg) => {
  const a = (deg * Math.PI) / 180
  return [[1, 0, 0, 0], [0, Math.cos(a), -Math.sin(a), 0], [0, Math.sin(a), Math.cos(a), 0], [0, 0, 0, 1]]
}

// Where CSS puts the card's local point (x, y), with the card laid out on the focus box.
function cssPoint(pose, x, y, box, P) {
  const ox = box.w / 2
  const oy = pose.at
  const m = [T(ox, oy, 0), T(0, pose.move, 0), PER(P), T(0, pose.back, -pose.push), RX(pose.turn), T(-ox, -oy, 0)].reduce(mul)
  const v = [x, y, 0, 1]
  const r = m.map((row) => row.reduce((s, c, k) => s + c * v[k], 0))
  return { x: box.left + r[0] / r[3], y: box.top + r[1] / r[3] }
}

const W = 350
const H = 160
const CX = 201
const frame = { centre: 470, reach: H / 2 + 22, vanish: 1 }
const params = { angle: 70, depth: 110, gap: 44, perspective: 900, visible: 5, roomTop: 250, roomBottom: 260 }
const box = { left: CX - W / 2, top: frame.centre - H / 2, w: W }

function ours(d) {
  const pose = shelfPose(d, H, frame, params)
  return { pose, m: pieceMatrix(box.left, pose.y0, pose.z0, pose.theta, 0, CX, pose.eyeY, params.perspective) }
}

test('every card lands exactly where the playground CSS chain put it', () => {
  for (let d = -6.5; d <= 6.5; d += 0.25) {
    if (Math.abs(d) < 1e-4) continue
    const css = cssPose(d, H, frame, params)
    const { m } = ours(d)
    for (const [u, v] of [[0, 0], [W, 0], [0, H], [W, H], [W / 2, H / 2]]) {
      const want = cssPoint(css, u, v, box, params.perspective)
      const got = mapPoint(m, u, v)
      close(got.x, want.x, 1e-6, `d=${d} (${u},${v}) x`)
      close(got.y, want.y, 1e-6, `d=${d} (${u},${v}) y`)
    }
  }
})

test('the card in focus is flat and unmoved, and nothing jumps through the focus', () => {
  const { m } = ours(0)
  const tl = mapPoint(m, 0, 0)
  close(tl.x, box.left, 1e-9)
  close(tl.y, box.top, 1e-9)
  for (const e of [2e-4, -2e-4]) {
    const near = mapPoint(ours(e).m, 0, 0)
    close(near.x, box.left, 0.05)
    close(near.y, box.top, 0.05)
  }
})

test('the two shelves are mirror images about the focus', () => {
  for (const d of [0.3, 1, 2.5, 4]) {
    const up = ours(-d).m
    const down = ours(d).m
    // the top card's top edge mirrors the bottom card's bottom edge (rooms equal here)
    const p = { ...params, roomBottom: params.roomTop }
    const dn = pieceMatrix(box.left, shelfPose(d, H, frame, p).y0, shelfPose(d, H, frame, p).z0, shelfPose(d, H, frame, p).theta, 0, CX, shelfPose(d, H, frame, p).eyeY, 900)
    const a = mapPoint(up, 0, 0)
    const b = mapPoint(dn, 0, H)
    close(a.y - frame.centre, -(b.y - frame.centre), 1e-6, `d=${d}`)
    close(a.x, b.x, 1e-6)
    void down
  }
})

test('a shelved card turns its inner edge into the page, face toward the focus', () => {
  const top = shelfPose(-2, H, frame, params)
  // top shelf: hinge at the top edge, the body (larger v) going back into the page
  assert.ok(top.theta < 0)
  const bottom = shelfPose(2, H, frame, params)
  assert.ok(bottom.theta > 0)
  // the bottom card's top edge (its inner edge) is deeper than its hinge
  assert.ok(bottom.z0 < -params.depth + 1e-9)
})

test('the visible cards fit the room, and the next ones have faded', () => {
  const last = ours(params.visible).m
  const lastEdge = mapPoint(last, 0, H) // the bottom shelf's outermost visible card, outer edge
  assert.ok(lastEdge.y <= frame.centre + frame.reach + params.roomBottom + 1)
  assert.equal(shelfPose(params.visible + 1, H, frame, params).opacity, 0)
  assert.equal(shelfPose(params.visible, H, frame, params).opacity, 1)
})

test('loop distance, wrap and capacity', () => {
  assert.equal(loopDistance(15, 0, 16, true), -1)
  assert.equal(loopDistance(1, 15.5, 16, true), 1.5)
  assert.equal(loopDistance(15, 0, 16, false), 15)
  assert.equal(wrap(-1, 16), 15)
  assert.deepEqual(shelfCapacity(16, 5, true), { loop: true, visible: 5 })
  assert.deepEqual(shelfCapacity(11, 5, true), { loop: true, visible: 4 })
  assert.deepEqual(shelfCapacity(4, 5, true), { loop: false, visible: 5 })
})

// --- The bottom shelf arranged like the top (p.cascade) --------------------------------------

const CF = { centre: 437, reach: 80 + 22, vanish: 1 }
const CP = { angle: 70, depth: 110, gap: 44, perspective: 900, visible: 5, roomTop: 230, roomBottom: 260, cascade: true }
const CH = 160

test('cascade: a card turns about its top edge all the way through the focus, with no jump', () => {
  let prev = shelfPose(0, CH, CF, CP)
  for (let d = 0.01; d <= 4; d += 0.01) {
    const p = shelfPose(d, CH, CF, CP)
    assert.ok(p.theta <= 0, `bottom cards lean back like the top shelf's (${d})`)
    close(p.theta, prev.theta, 0.05, 'turn')
    close(p.y0, prev.y0, 6, 'top edge')
    close(p.z0, prev.z0, 4, 'depth')
    prev = p
  }
  const near = shelfPose(1e-3, CH, CF, CP)
  close(near.y0, CF.centre - CH / 2, 0.5, 'leaves from where the focus card sits')
  // the same turn, either side of the focus
  close(shelfPose(1.5, CH, CF, CP).theta, shelfPose(-1.5, CH, CF, CP).theta, 1e-9)
})

test('cascade: each lower card is in front, so every card shows its top (sender, subject)', () => {
  const strips = [1, 2, 3, 4, 5].map((d) => {
    const p = shelfPose(d, CH, CF, CP)
    return { va: 0, vb: CH, y0: p.y0, z0: p.z0, theta: p.theta, k: 1, d, p }
  })
  const order = paintOrder(strips, cascadeEye(CF, CP), CP.perspective)
  assert.deepEqual(order, [0, 1, 2, 3, 4], 'painted near to far: the lower card over the one above')
  // each card's top edge sits above the next card's top edge on screen: its top stays in view
  const top = (s) => mapPoint(pieceMatrix(0, s.p.y0, s.p.z0, s.p.theta, 0, 175, s.p.eyeY, CP.perspective), 175, 0).y
  for (let k = 0; k < 4; k++) assert.ok(top(strips[k]) < top(strips[k + 1]) - 6, `card ${k + 1}'s top shows above card ${k + 2}`)
})

test('cascade: the visible cards fit the room below the focus', () => {
  const p = shelfPose(CP.visible, CH, CF, CP)
  const m = pieceMatrix(0, p.y0, p.z0, p.theta, 0, 175, p.eyeY, CP.perspective)
  const bottom = mapPoint(m, 175, CH).y
  assert.ok(bottom <= CF.centre + CF.reach + CP.roomBottom + 0.5, `${bottom}`)
  assert.ok(mapPoint(pieceMatrix(0, shelfPose(1, CH, CF, CP).y0, shelfPose(1, CH, CF, CP).z0, shelfPose(1, CH, CF, CP).theta, 0, 175, p.eyeY, CP.perspective), 175, 0).y >= CF.centre + CH / 2, 'the first card starts below the focus card')
})

test('past the captioned cards the stack closes up — smoothly, on both shelves', () => {
  const near = 3
  for (const [P0, F0] of [[{ ...params, fit: false }, frame], [{ ...CP, fit: false }, CF]]) {
    const tight = { ...P0, near, farGap: P0.gap / 3 }
    const edge = (p, d) => {
      const pose = shelfPose(d, P0 === params ? H : CH, F0, p)
      return mapPoint(pieceMatrix(0, pose.y0, pose.z0, pose.theta, 0, 175, pose.eyeY, p.perspective), 175, 0).y
    }
    for (const side of [-1, 1]) {
      // the captioned cards sit exactly where they did: nothing moves until past them
      for (const d of [1, 2, 2.5]) close(edge(tight, side * d), edge(P0, side * d), 1e-9, `d=${side * d}`)
      // further out, the gaps are tighter than the captioned ones
      const gap = (p, a) => Math.abs(edge(p, side * (a + 1)) - edge(p, side * a))
      assert.ok(gap(tight, 5) < 0.6 * gap(tight, 1), `side ${side}: ${gap(tight, 5).toFixed(1)} vs ${gap(tight, 1).toFixed(1)}`)
      // and a card moving out through the change never jumps or jolts: its speed changes smoothly
      let prevV = null
      for (let d = 2; d <= 5; d += 0.01) {
        const v = (edge(tight, side * (d + 0.01)) - edge(tight, side * d)) / 0.01
        if (prevV !== null) assert.ok(Math.abs(v - prevV) < 1.5, `side ${side}, d=${d.toFixed(2)}: ${prevV.toFixed(2)} → ${v.toFixed(2)}`)
        prevV = v
      }
    }
  }
})
