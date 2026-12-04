// An envelope swiped away shreds: it tears into small scraps, a wave of tearing running across it
// in the direction it was swiped, each scrap kicked up into the air and drifting down as paper
// does — air drag slows it to a gentle fall, it flutters side to side, and it spins and tumbles,
// showing its plain back as it turns over.
//
// The motion is closed-form physics (gravity with linear air drag, plus a flutter), a pure
// function of the time since the scrap tore free: one clock drives every scrap, nothing is
// stepped, and a frame anywhere in it can be drawn on its own. Worklets, helpers above callers.

import { BlendMode, Skia } from '@shopify/react-native-skia'
import { mapPoint } from '../lib/homography.js'

/** The shredding's look and physics. pt, seconds. */
export const SHRED = {
  cols: 12, // scraps across the envelope …
  rows: 6, // … and down it
  jag: 0.34, // how far the tears wander from a straight grid, in scraps
  wave: 0.26, // s for the tearing to cross the envelope
  gravity: 980, // pt/s²
  drag: [3.4, 5.6], // 1/s: light scraps slow fast (terminal speed g/drag: a gentle fall)
  kickUp: [380, 760], // pt/s: thrown up into the air as they tear …
  kickOut: [60, 260], // … the few that carry on the way the envelope was swiped
  carryOn: 0.18, // of the scraps: the rest are thrown back in toward the middle of the screen
  spread: 0.6, // of the screen's width they land spread across, about its middle
  flutter: [6, 22], // pt side to side as they fall
  flutterHz: [0.8, 1.7],
  spin: [1.5, 7], // rad/s, in the screen's plane
  tumble: [3.5, 10], // rad/s, turning over
  duration: 3.6, // s until the last has fallen off the screen
}

// a repeatable random in [0, 1) for scrap i, draw k
function rnd(seed, i, k) {
  'worklet'
  const x = Math.sin(seed * 127.1 + i * 311.7 + k * 74.7) * 43758.5453
  return x - Math.floor(x)
}

function between(r, range) {
  'worklet'
  return range[0] + (range[1] - range[0]) * r
}

// the tear grid's point (c, r): a jittered grid whose outer edge is the envelope's own
function gridPoint(seed, c, r, w, h) {
  'worklet'
  const cw = w / SHRED.cols
  const ch = h / SHRED.rows
  let x = c * cw
  let y = r * ch
  if (c > 0 && c < SHRED.cols) x += (rnd(seed, c * 31 + r, 1) - 0.5) * 2 * SHRED.jag * cw
  if (r > 0 && r < SHRED.rows) y += (rnd(seed, c * 31 + r, 2) - 0.5) * 2 * SHRED.jag * ch
  return { x, y }
}

/**
 * Draw a shredding envelope `t` s after it was let go. sh: { face (its baked face, a shader in its
 * own points), back (rgb of its plain stock), w, h, m (its piece matrix as it was let go), sign
 * (the way it was swiped), vx (pt/s), seed }. view: { h }.
 */
export function drawShred(c, sh, t, view) {
  'worklet'
  const S = SHRED
  const n = S.cols * S.rows
  for (let i = 0; i < n; i++) {
    const col = i % S.cols
    const row = Math.floor(i / S.cols)
    const a = gridPoint(sh.seed, col, row, sh.w, sh.h)
    const b = gridPoint(sh.seed, col + 1, row, sh.w, sh.h)
    const d = gridPoint(sh.seed, col + 1, row + 1, sh.w, sh.h)
    const e = gridPoint(sh.seed, col, row + 1, sh.w, sh.h)
    const ux = (a.x + b.x + d.x + e.x) / 4
    const uy = (a.y + b.y + d.y + e.y) / 4
    const path = Skia.PathBuilder.Make()
    path.moveTo(a.x, a.y)
    path.lineTo(b.x, b.y)
    path.lineTo(d.x, d.y)
    path.lineTo(e.x, e.y)
    path.close()
    const shape = path.build()
    // the tearing runs across it the way it was swiped, from the edge it was swiped away from
    const along = sh.sign >= 0 ? col : S.cols - 1 - col
    const delay = 0.02 + (S.wave * along) / (S.cols - 1) + 0.05 * rnd(sh.seed, i, 3)
    const tau = t - delay
    if (tau <= 0) {
      // still in one piece with the rest
      c.save()
      c.concat(sh.m)
      const p = Skia.Paint()
      p.setAntiAlias(true)
      p.setShader(sh.face)
      c.drawPath(shape, p)
      c.restore()
      continue
    }
    // where it tore from, and how big it is there
    const p0 = mapPoint(sh.m, ux, uy)
    const k1 = mapPoint(sh.m, ux + 1, uy)
    const scale = Math.max(0.2, Math.hypot(k1.x - p0.x, k1.y - p0.y))
    // gravity with linear drag, from the kick it tore free with
    const k = between(rnd(sh.seed, i, 4), S.drag)
    const vt = S.gravity / k
    // thrown back in toward the middle of the screen, to land spread about it (with drag k, a kick
    // of vx carries vx/k pt across) — and a few carrying on the way it was swiped
    const out = rnd(sh.seed, i, 15) < S.carryOn
    const aim = view.cx + (rnd(sh.seed, i, 16) - 0.5) * view.w * S.spread
    const vx0 = out ? sh.sign * between(rnd(sh.seed, i, 5), S.kickOut) + 0.15 * sh.vx : (aim - p0.x) * k * between(rnd(sh.seed, i, 6), [0.75, 1.15])
    const vy0 = -between(rnd(sh.seed, i, 7), S.kickUp) * (0.75 + 0.5 * (1 - row / (S.rows - 1)))
    const ease = (1 - Math.exp(-k * tau)) / k
    // a flutter that grows as it slows into its fall
    const fa = between(rnd(sh.seed, i, 8), S.flutter) * Math.min(1, tau / 0.7)
    const fw = 2 * Math.PI * between(rnd(sh.seed, i, 9), S.flutterHz)
    const fp = rnd(sh.seed, i, 10) * 2 * Math.PI
    const x = p0.x + vx0 * ease + fa * (Math.sin(fw * tau + fp) - Math.sin(fp))
    const y = p0.y + vt * tau + (vy0 - vt) * ease
    if (y > view.h + 60) continue
    const spin = (rnd(sh.seed, i, 11) < 0.5 ? -1 : 1) * between(rnd(sh.seed, i, 12), S.spin)
    const rot = spin * ease + 0.4 * Math.sin(fw * tau + fp * 0.7)
    const tumble = (rnd(sh.seed, i, 13) < 0.5 ? -1 : 1) * between(rnd(sh.seed, i, 14), S.tumble)
    const flip = Math.cos(tumble * tau)
    c.save()
    c.translate(x, y)
    c.rotate((rot * 180) / Math.PI, 0, 0)
    c.scale(scale, scale * (Math.abs(flip) < 0.04 ? 0.04 * Math.sign(flip || 1) : flip))
    c.translate(-ux, -uy)
    const p = Skia.Paint()
    p.setAntiAlias(true)
    // lit as it turns: brightest facing you; its back is the envelope's own plain stock
    const lit = 0.72 + 0.28 * Math.abs(flip)
    if (flip >= 0) {
      p.setShader(sh.face)
      if (lit < 0.999) p.setColorFilter(Skia.ColorFilter.MakeBlend(Skia.Color([lit, lit, lit, 1]), BlendMode.Modulate))
    } else p.setColor(Skia.Color([sh.back[0] * lit, sh.back[1] * lit, sh.back[2] * lit, 1]))
    c.drawPath(shape, p)
    c.restore()
  }
}
