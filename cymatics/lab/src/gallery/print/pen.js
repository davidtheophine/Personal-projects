// Clean ink: the figure drawn, not printed (David, 2026-12-17: "cleaner ink variants including a tattoo
// variant that looks more like a tattoo design"). No paper tooth and no salt-grain dots: one black ink
// on white paper (Tattoo: on skin), every edge a clean anti-aliased line.
//
//   Line       the heavy salt as solid shapes of ink, their edges smoothed, the loose grains left out.
//              Every thread of salt is drawn along its middle as an even pen line, a little heavier
//              where the thread is (all three).
//   Outline    the shapes drawn round, hollow, with a fine pen.
//   Tattoo     ink in skin (David, 2026-12-17: "tattoos tend to be hard black… on… a very, very light
//              beige"): the shapes solid and a little fuller, the threads at a liner's weight, no
//              greys and no shading, on light skin with the faintest mottle.
//
// The shapes come from the coverage blurred and cut; a pixel's distance to the cut is the field's
// distance to its level over its slope, so edges are anti-aliased without a distance transform. The
// threads are ridges of a wider blur: where the field curves down hardest across (the Hessian's most
// negative eigenvalue), the line's middle lies g′/|λ| away along that direction.
import { blur, edt, makeImage, vnoise } from './fields.js'
import { PAPER } from './ink.js'

const BLACK = [18, 18, 20] // a neutral black, a pen's
const TATTOO = [10, 10, 12] // tattoo ink: as black as it gets
const SKIN = [246, 239, 231] // very light skin (David, 2026-12-17: "hard black on… a very, very light beige")

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x)

// the salt's heavy shapes: coverage (powder counts) blurred, then the soft field and its cut
function shapes(F, r, cut) {
  const { W, H, n, cover, powder } = F
  const c = new Float32Array(n)
  for (let i = 0; i < n; i++) c[i] = Math.min(1, cover[i] + 0.4 * powder[i])
  const s = blur(c, W, H, Math.max(1, Math.round(r * F.px)), 3)
  // ink share per pixel: the signed distance to the cut, in px, through a 1 px ramp
  const ink = new Float32Array(n)
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      const gx = (s[x < W - 1 ? i + 1 : i] - s[x > 0 ? i - 1 : i]) * 0.5
      const gy = (s[y < H - 1 ? i + W : i] - s[y > 0 ? i - W : i]) * 0.5
      const g = Math.hypot(gx, gy) + 1e-6
      ink[i] = clamp01((s[i] - cut) / g + 0.5)
    }
  }
  return ink
}

// the threads: ridges of the coverage blurred r px; returns ink share per pixel for a line w px wide
// (wider by `swell` px where the thread is heaviest), only where the ridge stands above `floor`
function threads(F, r, w, swell, floor) {
  const { W, H, n, cover, powder } = F
  const c = new Float32Array(n)
  for (let i = 0; i < n; i++) c[i] = Math.min(1, cover[i] + 0.4 * powder[i])
  const g = blur(c, W, H, Math.max(1, Math.round(r * F.px)), 3)
  const ink = new Float32Array(n)
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) {
      const gx = (g[i + 1] - g[i - 1]) * 0.5
      const gy = (g[i + W] - g[i - W]) * 0.5
      const gxx = g[i + 1] - 2 * g[i] + g[i - 1]
      const gyy = g[i + W] - 2 * g[i] + g[i - W]
      const gxy = (g[i + W + 1] - g[i + W - 1] - g[i - W + 1] + g[i - W - 1]) * 0.25
      // the most negative eigenvalue and its direction
      const tr = (gxx + gyy) * 0.5
      const dt = Math.sqrt(((gxx - gyy) * 0.5) ** 2 + gxy * gxy)
      const lam = tr - dt
      if (lam >= 0) continue
      let ex = gxy
      let ey = lam - gxx
      if (Math.abs(ex) + Math.abs(ey) < 1e-9) {
        ex = gxx < gyy ? 1 : 0
        ey = gxx < gyy ? 0 : 1
      }
      const el = Math.hypot(ex, ey)
      ex /= el
      ey /= el
      const slope = gx * ex + gy * ey
      const d = Math.abs(slope / lam) // px from the ridge's middle
      if (d > 4 * F.px + w) continue
      const top = g[i] - (slope * slope) / (2 * lam) // the ridge's height there
      // a real thread: high enough, and curved hard enough across (not a broad gentle hill)
      const sharp = clamp01((-lam * r * r * F.px * F.px) / (top + 1e-4) / 0.35)
      const on = clamp01((top - floor) / floor) * sharp
      if (on <= 0.15) continue
      // a faint thread is drawn thinner, never paler: one ink, no greys
      const half = 0.5 * (w * (0.45 + 0.55 * on) + swell * clamp01((top - floor) / (0.5 - floor))) * F.px
      ink[i] = clamp01(half - d + 0.5)
    }
  }
  return ink
}

function paint(W, H, ink, ground = PAPER, black = BLACK, mottle = 0) {
  const out = makeImage(W, H)
  const o = out.data
  const px = Math.max(W, H) / 2048
  for (let i = 0, j = 0; i < ink.length; i++, j += 4) {
    const a = clamp01(ink[i])
    let g0 = ground[0]
    let g1 = ground[1]
    let g2 = ground[2]
    if (mottle) {
      const x = i % W
      const y = (i - x) / W
      const m = mottle * (vnoise(x / (2.2 * px), y / (2.2 * px), 91) * 0.6 + vnoise(x / (40 * px), y / (40 * px), 92) * 0.4 - 0.5)
      g0 += m
      g1 += m
      g2 += m * 0.9
    }
    o[j] = g0 + (black[0] - g0) * a
    o[j + 1] = g1 + (black[1] - g1) * a
    o[j + 2] = g2 + (black[2] - g2) * a
    o[j + 3] = 255
  }
  return out
}

const union = (a, b) => {
  const o = new Float32Array(a.length)
  for (let i = 0; i < a.length; i++) o[i] = 1 - (1 - a[i]) * (1 - b[i])
  return o
}

// the shapes' signed distance, px: negative inside, positive outside
function signed(ink, W, H) {
  const n = W * H
  const on = new Uint8Array(n)
  const off = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    on[i] = ink[i] >= 0.5 ? 1 : 0
    off[i] = 1 - on[i]
  }
  const out = edt(on, W, H)
  const inn = edt(off, W, H)
  const sd = new Float32Array(n)
  for (let i = 0; i < n; i++) sd[i] = on[i] ? 0.5 - inn[i] : out[i] - 0.5
  return sd
}

// threads, left out inside the shapes and where they'd only fray an edge (within `near` px outside)
function freeThreads(F, sd, w, swell, near) {
  const t = threads(F, 4, w, swell, 0.06)
  for (let i = 0; i < t.length; i++) if (sd[i] < near * F.px) t[i] = 0
  return t
}

export function line(F) {
  const solid = shapes(F, 3.5, 0.36)
  const sd = signed(solid, F.W, F.H)
  return paint(F.W, F.H, union(solid, freeThreads(F, sd, 1.6, 1.6, 6)))
}

export function outline(F) {
  const { W, H, px } = F
  const solid = shapes(F, 4.5, 0.34)
  const sd = signed(solid, W, H)
  const w = 2.4 * px
  const ink = new Float32Array(W * H)
  for (let i = 0; i < ink.length; i++) ink[i] = clamp01(w / 2 - Math.abs(sd[i]) + 0.5)
  return paint(W, H, union(ink, freeThreads(F, sd, 1.6, 0.6, 6)))
}

export function tattoo(F) {
  // hard black, no greys and no shading: the shapes a little fuller, the threads a liner's weight, on
  // skin. A tattoo's ink sits a hair soft in the skin, so its edge is eased over 1.5 px, not 1.
  const solid = shapes(F, 3, 0.3)
  const sd = signed(solid, F.W, F.H)
  const ink = union(solid, freeThreads(F, sd, 2.8, 1.6, 4))
  const soft = blur(ink, F.W, F.H, Math.max(1, Math.round(0.6 * F.px)), 1)
  for (let i = 0; i < soft.length; i++) soft[i] = clamp01((soft[i] - 0.5) * 1.6 + 0.5)
  return paint(F.W, F.H, soft, SKIN, TATTOO, 3)
}
