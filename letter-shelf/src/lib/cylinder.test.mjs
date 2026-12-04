import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blendPose, curledStrips, drumBlend, drumScale, stackPose, stackReach, turnMs } from './cylinder.js'
import { facesViewer, mapPoint, pieceMatrix } from './homography.js'
import { phoneShelf, shelfPose } from './shelf.js'
import { CYLINDER, TUNING } from '../config.js'

const close = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg ?? ''} ${a} ≉ ${b}`)
const H = 172 // an envelope's height
const view = { w: 402, h: 874, cx: 201, cy: 432, margin: 100, footer: 109 }
const P = TUNING.perspective
const DEG = Math.PI / 180

test('turning as a stack: every envelope tipped back like the shelved ones, the one in the middle too, evenly spaced', () => {
  const g = phoneShelf(view, TUNING, H, true, TUNING.visible, 0)
  const tilt = -g.params.angle * DEG
  const seen = (pose) => mapPoint(pieceMatrix(21, pose.y0, pose.z0, pose.theta, 0, view.cx, pose.eyeY, P), H, 0).y
  for (let d = -3; d <= 3; d += 0.5) {
    const p = stackPose(d, H, g.frame, g.params, CYLINDER)
    close(p.theta, tilt, 1e-12, `tipped back at ${d}`)
    // its face toward the eye it's seen from (none shows its back)
    const m = pieceMatrix(21, p.y0, p.z0, p.theta, 0, view.cx, p.eyeY, P)
    assert.ok(facesViewer(m, 0), `facing at ${d}`)
  }
  // near the middle, a gap a place on screen; further out, closer (the spine bends away round the drum)
  const gap0 = seen(stackPose(1, H, g.frame, g.params, CYLINDER)) - seen(stackPose(0, H, g.frame, g.params, CYLINDER))
  const gap3 = seen(stackPose(4, H, g.frame, g.params, CYLINDER)) - seen(stackPose(3, H, g.frame, g.params, CYLINDER))
  assert.ok(Math.abs(gap0 - CYLINDER.gap) < CYLINDER.gap * 0.15, `${gap0.toFixed(1)} pt a place in the middle`)
  assert.ok(gap3 < gap0, `${gap3.toFixed(1)} pt a place further out, curving away`)
  // and the middle of the stack in the middle of the screen
  const mid = seen(stackPose(0, H, g.frame, g.params, CYLINDER))
  assert.ok(Math.abs(mid - view.cy) < 40, `${mid.toFixed(0)} near ${view.cy}`)
  // it fades past its reach
  assert.equal(stackPose(0, H, g.frame, g.params, CYLINDER).opacity, 1)
  assert.ok(stackPose(stackReach(CYLINDER), H, g.frame, g.params, CYLINDER).opacity < 1e-6)
})

test('the blend leaves the shelf exactly as it rests, and lands exactly on the stack', () => {
  const g = phoneShelf(view, TUNING, H, true, TUNING.visible, 0)
  for (const d of [-3, -1.4, -0.3, 0, 0.6, 1, 2.2, 3]) {
    const a = shelfPose(d, H, g.frame, g.params)
    const b = stackPose(d, H, g.frame, g.params, CYLINDER)
    assert.deepEqual(blendPose(a, b, 0, H), a, `at rest ${d}`)
    assert.deepEqual(blendPose(a, b, 1, H), b, `the stack ${d}`)
    const h = blendPose(a, b, 0.5, H)
    close(h.theta, (a.theta + b.theta) / 2, 1e-12, `turn ${d}`)
    const q = mapPoint(pieceMatrix(21, h.y0, h.z0, h.theta, 0, 201, h.eyeY, P), 0, 0)
    assert.ok(Number.isFinite(q.x) && q.w > 0, `drawable ${d}`)
  }
  // the one in focus tips back on the way (flat at rest, the stack's tilt at the end)
  const a = shelfPose(0, H, g.frame, g.params)
  const b = stackPose(0, H, g.frame, g.params, CYLINDER)
  assert.equal(a.theta, 0)
  assert.ok(blendPose(a, b, 0.5, H).theta < 0)
  // only a little zoomed out
  assert.equal(drumBlend(0), 0)
  assert.equal(drumBlend(1), 1)
  assert.equal(drumScale(0, CYLINDER.scale), 1)
  close(drumScale(1, CYLINDER.scale), CYLINDER.scale, 1e-12)
  assert.ok(CYLINDER.scale >= 0.8, 'a little, not much')
})

test('an envelope curling in the air: flat at rest, its free end turning more than its hinge, never turning its back', () => {
  const pose = { y0: 300, z0: -110, theta: -76 * DEG, eyeY: 400 }
  const flat = curledStrips(pose, H, 0, 24 * DEG, 6, -88 * DEG, 70 * DEG)
  for (const st of flat.strips) close(st.theta, pose.theta, 1e-12)
  close(flat.tip.y, pose.y0 + H * Math.cos(pose.theta), 1e-9)
  close(flat.tip.z, pose.z0 + H * Math.sin(pose.theta), 1e-9)
  const up = curledStrips(pose, H, 1, 24 * DEG, 6, -88 * DEG, 70 * DEG)
  // the strips join end to end, each turned further than the one before
  for (let i = 1; i < up.strips.length; i++) {
    const a = up.strips[i - 1]
    const b = up.strips[i]
    close(b.y0, a.y0 + (a.vb - a.va) * Math.cos(a.theta), 1e-9)
    close(b.z0, a.z0 + (a.vb - a.va) * Math.sin(a.theta), 1e-9)
    assert.ok(b.theta > a.theta, `strip ${i} turned further`)
    assert.equal(b.va, a.vb)
  }
  close(up.strips[0].y0, pose.y0, 1e-12, 'hinged where it was')
  assert.ok(up.tip.theta - pose.theta > 15 * DEG && up.tip.theta - pose.theta <= 24 * DEG)
  // the other way it's held short of edge-on
  const down = curledStrips(pose, H, -1, 24 * DEG, 6, -88 * DEG, 70 * DEG)
  for (const st of down.strips) assert.ok(st.theta >= -88 * DEG - 1e-12)
})

test('a turn takes longer the further it goes, within its bounds', () => {
  assert.equal(turnMs(0, CYLINDER), CYLINDER.msMin)
  assert.ok(turnMs(3, CYLINDER) <= turnMs(9, CYLINDER))
  assert.equal(turnMs(-9, CYLINDER), turnMs(9, CYLINDER))
  assert.equal(turnMs(100, CYLINDER), CYLINDER.msMax)
})
