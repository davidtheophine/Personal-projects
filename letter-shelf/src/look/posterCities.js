// City stamps: the sender's own city, drawn — its landmark and skyline, printed in two or three
// inks like a travel poster — with the city's name as the title. Every word on it is about the
// place in the picture. Registered as the 'city' motif (posterMotifs.js MORE_MOTIFS).
//
//   Toronto      the CN Tower and the Rogers Centre's dome over the lake, the towers downtown
//   Vancouver    the North Shore mountains and the Lions' twin peaks, Harbour Centre, the inlet
//   Montréal     the Olympic Stadium, its tower leaning out over the roof on its cables
//   Stockholm    the City Hall's tower and its three crowns, over Riddarfjärden
//   Otaru        the canal: stone warehouses, snow on their roofs, the gas lamps, falling snow
//   Torino       the Mole Antonelliana's spire, the Alps behind
//   Beirut       Pigeon Rocks off the Corniche, the arch through the big one
//   Halifax      a lighthouse on the granite, as at Peggy's Cove
//   Guelph       the Basilica of Our Lady on its hill, its twin towers over the town
//   Hamburg      the Elbphilharmonie's wave of a roof on the old warehouse, the harbour's cranes
//   Dublin       the Ha'penny Bridge over the Liffey, the quays behind
//   Lisbon       tram 28 climbing a steep street, the houses stepping up the hill
//   Mississauga  the Absolute World towers, curving as they rise
//   and anywhere else: a town of towers, a clock tower and a dome
//
// The scene sits on the horizon, over water where the city has it (the skyline reflected in it,
// broken by ripples), the city's name knocked out of a band of the skyline's ink below. Shapes
// are drawn in units of the scene's height, so they keep their proportions in any shape of stamp.

import { BlendMode, PathOp } from './enums.js'
import { capHeight, caps, fill, fitSize, hash, poly, rect, rnd, stroke, type } from './posterKit.js'

const d = (def, min, max, step, label, options) => (options ? { default: def, min, max, step, label, options } : { default: def, min, max, step, label })

export const CITY_PARAMS = {
  sky: d(0, 0, 2, 1, 'Sky', ['Sun', 'Moon', 'None']),
  water: d(1, 0, 1, 1, 'Water', ['Off', 'On']),
  size: d(1, 0.75, 1.25, 0.01, 'Landmark size'),
  horizon: d(0.66, 0.52, 0.74, 0.01, 'Horizon'),
}

// --- colour --------------------------------------------------------------------------------------
const rgbOf = (h) => [1, 3, 5].map((o) => parseInt(String(h).slice(o, o + 2), 16) / 255)
const hexOf = (c) => `#${c.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('')}`
/** `a` mixed toward `b` by t (0 … 1), as hex. */
export function mixInk(a, b, t) {
  const A = rgbOf(a)
  const B = rgbOf(b)
  return hexOf(A.map((x, i) => x + (B[i] - x) * t))
}
const lum = (h) => {
  const [r, g, b] = rgbOf(h)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

// --- drawing -------------------------------------------------------------------------------------
const PB = (Skia) => Skia.PathBuilder.Make()

// a point (x, y) in the landmark's own units — x across from its middle, y up from its foot, both
// in units of its height h — on the stamp
const unit = (cx, base, h) => (x, y) => [cx + x * h, base - y * h]

// a symmetric outline about x = 0 in unit coordinates: [[halfWidth, y], …] from the foot up
function profile(Skia, P, rows) {
  const b = PB(Skia)
  b.moveTo(...P(-rows[0][0], rows[0][1]))
  for (const [w, y] of rows) b.lineTo(...P(-w, y))
  for (let i = rows.length - 1; i >= 0; i--) b.lineTo(...P(rows[i][0], rows[i][1]))
  b.close()
  return b.build()
}

// buildings on `base`: [x, w, h, roof] in pt; roof 0 flat, 1 a set-back storey, 2 a spire,
// 3 a slanted roof, 4 a gable, 5 a mast
function skyline(Skia, base, list) {
  const b = PB(Skia)
  for (const [x, w, h, roof = 0] of list) {
    b.addRect(rect(Skia, x, base - h, w, h + 0.6))
    const t = base - h
    if (roof === 1) b.addRect(rect(Skia, x + w * 0.18, t - Math.min(h * 0.08, w * 0.5), w * 0.64, Math.min(h * 0.08, w * 0.5) + 0.3))
    else if (roof === 2) {
      b.moveTo(x + w * 0.36, t + 0.2)
      b.lineTo(x + w * 0.5, t - Math.max(w * 1.4, h * 0.22))
      b.lineTo(x + w * 0.64, t + 0.2)
      b.close()
    } else if (roof === 3) {
      b.moveTo(x, t + 0.2)
      b.lineTo(x + w, t - w * 0.42)
      b.lineTo(x + w, t + 0.2)
      b.close()
    } else if (roof === 4) {
      b.moveTo(x - w * 0.05, t + 0.2)
      b.lineTo(x + w * 0.5, t - w * 0.42)
      b.lineTo(x + w * 1.05, t + 0.2)
      b.close()
    } else if (roof === 5) b.addRect(rect(Skia, x + w * 0.47, t - h * 0.16, Math.max(0.25, w * 0.06), h * 0.16 + 0.3))
  }
  return b.build()
}

// a mountain range across the stamp: peaks [x, height] (pt), rounded `soft` (0 sharp … 1 round)
function range(Skia, x0, x1, base, peaks, soft) {
  const b = PB(Skia)
  b.moveTo(x0, base + 1)
  const pts = [[x0, base - peaks[0][1] * 0.55], ...peaks.map(([x, h]) => [x, base - h]), [x1, base - peaks[peaks.length - 1][1] * 0.55]]
  b.lineTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) {
    const [px, py] = pts[i - 1]
    const [x, y] = pts[i]
    // a saddle between each pair of peaks, lower than both
    const sx = (px + x) / 2
    const sy = Math.max(py, y) + Math.abs(x - px) * 0.32
    if (soft > 0) {
      b.quadTo(px + (sx - px) * (1 - soft * 0.5), py + (sy - py) * soft * 0.3, sx, Math.min(base, sy))
      b.quadTo(sx + (x - sx) * soft * 0.5, y + (sy - y) * soft * 0.3, x, y)
    } else {
      b.lineTo(sx, Math.min(base, sy))
      b.lineTo(x, y)
    }
  }
  b.lineTo(x1, base + 1)
  b.close()
  return b.build()
}

// snow on a range's peaks (as `range` draws them, sharp): each cap follows its peak's flanks down
// to `depth` of the way to the saddles either side, its foot ragged
function snowCaps(Skia, x0, x1, base, peaks, depth, seed) {
  const b = PB(Skia)
  const pts = [[x0, peaks[0][1] * 0.55], ...peaks, [x1, peaks[peaks.length - 1][1] * 0.55]]
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, h] = pts[i]
    const top = base - h
    const side = (j) => {
      const [px, ph] = pts[j]
      const sx = (px + x) / 2
      const sy = Math.min(base, Math.max(base - ph, top) + Math.abs(x - px) * 0.32)
      return [x + (sx - x) * depth, top + (sy - top) * depth]
    }
    const [lx, ly] = side(i - 1)
    const [rx, ry] = side(i + 1)
    b.moveTo(x, top - 0.15)
    b.lineTo(rx, ry)
    // a ragged foot, from the right flank back to the left
    const n = 4
    for (let q = 1; q < n; q++) {
      const t = q / n
      const fx = rx + (lx - rx) * t
      const fy = ry + (ly - ry) * t + (q % 2 ? 1 : -0.4) * (ry - top) * (0.18 + 0.12 * rnd(seed, i * 7 + q, 3))
      b.lineTo(fx, fy)
    }
    b.lineTo(lx, ly)
    b.close()
  }
  return b.build()
}

// windows: a seeded scatter of small lit panes over the front buildings
function windows(Skia, list, base, seed, pane) {
  const b = PB(Skia)
  list.forEach(([x, w, h], k) => {
    if (w < pane * 3.2 || h < pane * 5) return
    const cols = Math.floor((w - pane) / (pane * 2))
    const rows = Math.floor((h - pane * 2) / (pane * 2.2))
    for (let r = 0; r < rows; r++) {
      for (let q = 0; q < cols; q++) {
        if (rnd(seed, k * 97 + r * 13 + q, 7) > 0.34) continue
        b.addRect(rect(Skia, x + pane + q * pane * 2, base - h + pane * 1.6 + r * pane * 2.2, pane, pane * 1.2))
      }
    }
  })
  return b.build()
}

const star = (Skia, cx, cy, r) => {
  const pts = []
  for (let i = 0; i < 10; i++) {
    const t = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 ? r * 0.42 : r
    pts.push([cx + Math.cos(t) * rr, cy + Math.sin(t) * rr])
  }
  return poly(Skia, pts)
}

// --- the cities ----------------------------------------------------------------------------------
// Each draws its scene standing on S.base, no higher than S.top: S = { u, v, base, top, H (base −
// top), k (the landmark's size), ink (the front plate), back (the far plate), accent, cut (the
// ground, for what's cut out of the ink), snow, seed }. Fractions of u place things across.

function toronto(Skia, c, S) {
  const { u, base, H, k } = S
  // far towers, then the dome, the tower, and downtown in front
  c.drawPath(skyline(Skia, base, [[u * 0.02, u * 0.07, H * 0.16], [u * 0.58, u * 0.06, H * 0.42, 1], [u * 0.7, u * 0.07, H * 0.5], [u * 0.83, u * 0.06, H * 0.36], [u * 0.9, u * 0.09, H * 0.3, 1]]), fill(Skia, S.back))
  const h = H * 0.98 * k
  const cx = u * 0.38
  const P = unit(cx, base, h)
  // the CN Tower: a splayed foot, a tapering shaft, the main pod, the SkyPod, the mast
  const shaft = profile(Skia, P, [[0.07, 0], [0.042, 0.03], [0.03, 0.08], [0.022, 0.42], [0.017, 0.605]])
  const upper = profile(Skia, P, [[0.016, 0.66], [0.012, 0.79]])
  const mast = profile(Skia, P, [[0.0065, 0.815], [0.0045, 0.9], [0.0018, 1]])
  const pod = profile(Skia, P, [[0.017, 0.598], [0.054, 0.615], [0.058, 0.628], [0.058, 0.64], [0.05, 0.652], [0.03, 0.664], [0.016, 0.668]])
  const sky = profile(Skia, P, [[0.012, 0.785], [0.024, 0.795], [0.024, 0.808], [0.012, 0.818]])
  for (const p of [shaft, upper, mast, pod, sky]) c.drawPath(p, fill(Skia, S.ink))
  // the pod's window band, and its rim
  c.drawPath(profile(Skia, P, [[0.056, 0.622], [0.056, 0.633]]), fill(Skia, S.accent))
  // the Rogers Centre: a low dome at the tower's foot, its ribs
  const dome = PB(Skia)
  const dx = u * 0.2
  const dw = u * 0.3
  const dh = H * 0.1
  dome.moveTo(dx - dw / 2, base + 0.5)
  dome.cubicTo(dx - dw / 2, base - dh * 1.2, dx + dw / 2, base - dh * 1.2, dx + dw / 2, base + 0.5)
  dome.close()
  c.drawPath(dome.build(), fill(Skia, S.ink))
  const ribs = PB(Skia)
  for (let i = 1; i < 6; i++) {
    const t = i / 6
    const x = dx - dw / 2 + dw * t
    ribs.moveTo(x, base)
    ribs.lineTo(dx + (x - dx) * 0.55, base - dh * (0.86 - Math.abs(t - 0.5) * 0.5))
  }
  c.drawPath(ribs.build(), stroke(Skia, S.cut, Math.max(0.28, H * 0.006)))
  // downtown: the bank towers, one black and square-topped, one with its notched crown
  const front = [[u * 0.52, u * 0.08, H * 0.3], [u * 0.61, u * 0.07, H * 0.47, 1], [u * 0.69, u * 0.06, H * 0.38], [u * 0.755, u * 0.075, H * 0.55], [u * 0.84, u * 0.06, H * 0.33, 3], [u * 0.905, u * 0.1, H * 0.24]]
  c.drawPath(skyline(Skia, base, front), fill(Skia, S.ink))
  c.drawPath(windows(Skia, front, base, S.seed, Math.max(0.3, H * 0.012)), fill(Skia, S.cut))
}

// a smooth ridge across the stamp through [x, height] points, from the left edge to the right
function ridge(Skia, base, pts) {
  const b = PB(Skia)
  b.moveTo(pts[0][0], base + 1)
  b.lineTo(pts[0][0], base - pts[0][1])
  for (let i = 1; i < pts.length; i++) {
    const [px, ph] = pts[i - 1]
    const [x, h] = pts[i]
    const mx = (px + x) / 2
    b.cubicTo(mx, base - ph, mx, base - h, x, base - h)
  }
  b.lineTo(pts[pts.length - 1][0], base + 1)
  b.close()
  return b.build()
}

function vancouver(Skia, c, S) {
  const { u, base, H, k } = S
  // the North Shore: a far range, then the near one with the Lions' two rounded knobs on it
  c.drawPath(ridge(Skia, base, [[-1, H * 0.42], [u * 0.18, H * 0.56], [u * 0.34, H * 0.48], [u * 0.86, H * 0.62], [u + 1, H * 0.5]]), fill(Skia, S.far))
  const near = ridge(Skia, base, [[-1, H * 0.3], [u * 0.22, H * 0.4], [u * 0.44, H * 0.52 * k], [u * 0.52, H * 0.5 * k], [u * 0.62, H * 0.6 * k], [u * 0.7, H * 0.58 * k], [u * 0.84, H * 0.44], [u + 1, H * 0.34]])
  c.drawPath(near, fill(Skia, S.back))
  // the Lions: two knobs of rock on the ridge, snow on their shoulders
  const lions = PB(Skia)
  for (const [x, hh, w] of [[0.6, 0.74, 0.07], [0.69, 0.7, 0.065]]) {
    const cx = u * x
    const top = base - H * hh * k
    lions.moveTo(cx - u * w, base - H * 0.55 * k)
    lions.cubicTo(cx - u * w * 0.9, top - H * 0.02, cx + u * w * 0.9, top - H * 0.02, cx + u * w, base - H * 0.55 * k)
    lions.close()
  }
  c.drawPath(lions.build(), fill(Skia, S.back))
  const snow = PB(Skia)
  for (const [x, hh, w] of [[0.6, 0.74, 0.07], [0.69, 0.7, 0.065]]) {
    const cx = u * x
    const top = base - H * hh * k
    snow.moveTo(cx - u * w * 0.62, top + H * 0.055)
    snow.cubicTo(cx - u * w * 0.5, top - H * 0.012, cx + u * w * 0.5, top - H * 0.012, cx + u * w * 0.62, top + H * 0.055)
    snow.lineTo(cx + u * w * 0.2, top + H * 0.035)
    snow.lineTo(cx, top + H * 0.07)
    snow.lineTo(cx - u * w * 0.25, top + H * 0.04)
    snow.close()
  }
  c.drawPath(snow.build(), fill(Skia, S.snow))
  // downtown's slim glass towers along the water, Harbour Centre's lookout among them
  const front = [[u * 0.02, u * 0.06, H * 0.22], [u * 0.09, u * 0.05, H * 0.32], [u * 0.15, u * 0.045, H * 0.27], [u * 0.21, u * 0.05, H * 0.36], [u * 0.47, u * 0.055, H * 0.3], [u * 0.54, u * 0.05, H * 0.38], [u * 0.62, u * 0.06, H * 0.33], [u * 0.71, u * 0.05, H * 0.26], [u * 0.78, u * 0.07, H * 0.3], [u * 0.87, u * 0.06, H * 0.22], [u * 0.94, u * 0.06, H * 0.16]]
  c.drawPath(skyline(Skia, base, front), fill(Skia, S.ink))
  const hh = H * 0.5 * k
  const P = unit(u * 0.355, base, hh)
  c.drawPath(profile(Skia, P, [[0.045, 0], [0.04, 0.86]]), fill(Skia, S.ink))
  const disc = PB(Skia)
  disc.addOval(rect(Skia, ...P(-0.15, 0.96), 0.3 * hh, 0.1 * hh))
  c.drawPath(disc.build(), fill(Skia, S.ink))
  c.drawPath(profile(Skia, P, [[0.14, 0.9], [0.14, 0.915]]), fill(Skia, S.accent))
  c.drawPath(profile(Skia, P, [[0.01, 0.96], [0.003, 1.1]]), fill(Skia, S.ink))
  c.drawPath(windows(Skia, front, base, S.seed, Math.max(0.3, H * 0.012)), fill(Skia, S.cut))
}

function montreal(Skia, c, S) {
  const { u, base, H, k } = S
  c.drawPath(skyline(Skia, base, [[u * 0.7, u * 0.08, H * 0.24], [u * 0.8, u * 0.07, H * 0.34, 1], [u * 0.89, u * 0.09, H * 0.22]]), fill(Skia, S.back))
  // the stadium: a broad shell, its concrete consoles reaching down to the ground all round
  const sx0 = u * 0.04
  const sx1 = u * 0.96
  const sh = H * 0.4
  const shell = PB(Skia)
  shell.moveTo(sx0, base + 0.5)
  shell.cubicTo(sx0 + (sx1 - sx0) * 0.06, base - sh * 1.0, sx0 + (sx1 - sx0) * 0.62, base - sh * 1.14, sx1, base - sh * 0.32)
  shell.lineTo(sx1, base + 0.5)
  shell.close()
  c.drawPath(shell.build(), fill(Skia, S.ink))
  // the consoles: ribs curving up the shell
  const ribs = PB(Skia)
  const n = 10
  for (let i = 1; i < n; i++) {
    const t = i / n
    const x = sx0 + (sx1 - sx0) * t
    const yTop = base - sh * (0.62 + 0.3 * Math.sin(Math.PI * Math.min(1, t * 1.15)))
    ribs.moveTo(x, base + 0.3)
    ribs.quadTo(x + u * 0.006, (base + yTop) / 2, x + u * 0.022, yTop + sh * 0.22)
  }
  c.drawPath(ribs.build(), stroke(Skia, S.cut, Math.max(0.3, H * 0.009)))
  // the roof's opening, and the band of glass round the shell's crown
  c.drawPath(profile(Skia, unit(u * 0.56, base - sh * 0.86, sh), [[0.42, 0], [0.4, 0.05]]), fill(Skia, S.accent))
  // the tower: from the shell's end, leaning out over the roof at 45°, its back a long, gently
  // convex line, its front a little hollow, tapering to the observatory at its tip
  const h = H * 0.98 * k
  const fx = u * 0.14
  const tx = fx + h * 0.58
  const ty = base - h
  const tower = PB(Skia)
  tower.moveTo(fx - h * 0.07, base + 0.5)
  tower.cubicTo(fx - h * 0.02, base - h * 0.4, tx - h * 0.2, ty + h * 0.14, tx - h * 0.035, ty - h * 0.005)
  tower.lineTo(tx + h * 0.04, ty + h * 0.055)
  tower.cubicTo(tx - h * 0.1, ty + h * 0.22, fx + h * 0.15, base - h * 0.36, fx + h * 0.1, base + 0.5)
  tower.close()
  c.drawPath(tower.build(), fill(Skia, S.ink))
  // its spine of windows, the observatory's glass at the top
  const spine = PB(Skia)
  for (let i = 0; i < 8; i++) {
    const t = 0.42 + i * 0.065
    const x = fx + (tx - fx) * (t * t * 0.3 + t * 0.7) + h * 0.03
    const y = base - h * t
    spine.addCircle(x, y, Math.max(0.22, h * 0.008))
  }
  c.drawPath(spine.build(), fill(Skia, S.cut))
  const obs = PB(Skia)
  obs.moveTo(tx - h * 0.045, ty + h * 0.025)
  obs.lineTo(tx + h * 0.022, ty + h * 0.065)
  obs.lineTo(tx - h * 0.004, ty + h * 0.088)
  obs.lineTo(tx - h * 0.065, ty + h * 0.05)
  obs.close()
  c.drawPath(obs.build(), fill(Skia, S.accent))
  // the cables down from the tower that held the roof
  const cables = PB(Skia)
  for (let i = 0; i < 6; i++) {
    const t = 0.5 + i * 0.07
    const ax = fx + (tx - fx) * (t * t * 0.3 + t * 0.7) + h * 0.05
    const ay = base - h * t + h * 0.02
    cables.moveTo(ax, ay)
    cables.lineTo(u * (0.42 + i * 0.065), base - sh * (1.02 - i * 0.03))
  }
  c.drawPath(cables.build(), stroke(Skia, S.ink, Math.max(0.22, H * 0.005)))
}

function stockholm(Skia, c, S) {
  const { u, base, H, k } = S
  // far off: Riddarholmen's open spire and the old town's roofs
  c.drawPath(skyline(Skia, base, [[u * 0.02, u * 0.1, H * 0.16, 4], [u * 0.13, u * 0.05, H * 0.36, 2], [u * 0.2, u * 0.1, H * 0.14, 4], [u * 0.85, u * 0.12, H * 0.18, 4]]), fill(Skia, S.back))
  // the City Hall: its long hall with a pitched roof, and the tower at its corner
  const h = H * 0.92 * k
  const tx = u * 0.66
  const tw = h * 0.16
  const hall = PB(Skia)
  hall.addRect(rect(Skia, u * 0.24, base - h * 0.2, tx - u * 0.24, h * 0.2 + 0.6))
  hall.moveTo(u * 0.24, base - h * 0.2)
  hall.lineTo(u * 0.27, base - h * 0.27)
  hall.lineTo(tx, base - h * 0.27)
  hall.lineTo(tx, base - h * 0.2)
  hall.close()
  // a small round corner tower at the hall's far end
  hall.addRect(rect(Skia, u * 0.215, base - h * 0.34, h * 0.06, h * 0.34 + 0.6))
  hall.moveTo(u * 0.21, base - h * 0.34)
  hall.lineTo(u * 0.215 + h * 0.03, base - h * 0.42)
  hall.lineTo(u * 0.22 + h * 0.06, base - h * 0.34)
  hall.close()
  c.drawPath(hall.build(), fill(Skia, S.ink))
  const P = unit(tx + tw / 2, base, h)
  // the tower: square, a gallery round its top, then a smaller stage, the copper lantern, the spire
  c.drawPath(profile(Skia, P, [[0.08, 0], [0.08, 0.64], [0.094, 0.64], [0.094, 0.665], [0.08, 0.665], [0.08, 0.71], [0.062, 0.71], [0.062, 0.76], [0.05, 0.775], [0.034, 0.775], [0.034, 0.81], [0.02, 0.84], [0.01, 0.86], [0.005, 0.935]]), fill(Skia, S.ink))
  c.drawPath(profile(Skia, P, [[0.03, 0.785], [0.03, 0.805]]), fill(Skia, S.accent))
  // its arcade along the water, and the windows of the tower's top
  const arc = PB(Skia)
  for (let i = 0; i < 9; i++) arc.addRRect(Skia.RRectXY(rect(Skia, u * 0.27 + i * (tx - u * 0.27) / 9 + 0.15, base - h * 0.09, (tx - u * 0.27) / 9 - 0.5, h * 0.09 + 0.2), h * 0.03, h * 0.03))
  for (let i = 0; i < 3; i++) arc.addRect(rect(Skia, ...P(-0.06 + i * 0.045, 0.61), h * 0.022, h * 0.05))
  c.drawPath(arc.build(), fill(Skia, S.cut))
  // the three crowns, gold, at the spire's tip
  const crowns = PB(Skia)
  const [kx, ky] = P(0, 0.965)
  const cr = h * 0.026
  for (const [ox, oy] of [[-1, 0], [1, 0], [0, 1.15]]) {
    const x = kx + ox * cr * 1.1
    const y = ky + oy * cr
    crowns.moveTo(x - cr, y + cr * 0.6)
    crowns.lineTo(x - cr, y - cr * 0.3)
    crowns.lineTo(x - cr * 0.5, y + cr * 0.1)
    crowns.lineTo(x, y - cr * 0.6)
    crowns.lineTo(x + cr * 0.5, y + cr * 0.1)
    crowns.lineTo(x + cr, y - cr * 0.3)
    crowns.lineTo(x + cr, y + cr * 0.6)
    crowns.close()
  }
  c.drawPath(crowns.build(), fill(Skia, S.accent))
}

function otaru(Skia, c, S) {
  const { u, base, H, k, seed } = S
  const h = H * 0.62 * k
  // the warehouses along the far bank: stone, two storeys, a gable each
  const houses = [[0.0, 0.24, 0.62], [0.245, 0.2, 0.7], [0.45, 0.25, 0.6], [0.705, 0.2, 0.74], [0.91, 0.2, 0.58]]
  const body = PB(Skia)
  const roofs = []
  for (const [x0, w0, h0] of houses) {
    const x = x0 * u
    const w = w0 * u
    const hh = h * h0
    body.addRect(rect(Skia, x, base - hh, w, hh + 0.6))
    const rise = w * 0.36
    body.moveTo(x - w * 0.05, base - hh)
    body.lineTo(x + w / 2, base - hh - rise)
    body.lineTo(x + w * 1.05, base - hh)
    body.close()
    roofs.push([x, w, hh, rise])
  }
  c.drawPath(body.build(), fill(Skia, S.ink))
  // snow on every roof, and the windows and doors cut into the stone
  const snow = PB(Skia)
  const cut = PB(Skia)
  roofs.forEach(([x, w, hh, rise], i) => {
    const t = base - hh
    snow.moveTo(x - w * 0.06, t + 0.25)
    snow.lineTo(x + w / 2, t - rise - 0.25)
    snow.lineTo(x + w * 1.06, t + 0.25)
    snow.lineTo(x + w * 0.86, t - rise * 0.32)
    snow.lineTo(x + w * 0.5, t - rise * 0.68)
    snow.lineTo(x + w * 0.14, t - rise * 0.32)
    snow.close()
    // an arched window high in the gable, two below, a door
    cut.addRRect(Skia.RRectXY(rect(Skia, x + w * 0.44, t - rise * 0.25, w * 0.12, hh * 0.14), w * 0.06, w * 0.06))
    for (const f of [0.18, 0.66]) cut.addRect(rect(Skia, x + w * f, t + hh * 0.22, w * 0.16, hh * 0.18))
    if (i % 2 === 0) cut.addRRect(Skia.RRectXY(rect(Skia, x + w * 0.4, base - hh * 0.38, w * 0.2, hh * 0.38 + 0.3), w * 0.08, w * 0.08))
  })
  c.drawPath(snow.build(), fill(Skia, S.snow))
  c.drawPath(cut.build(), fill(Skia, S.accent))
  // the gas lamps along the bank, lit
  const lamps = PB(Skia)
  const heads = PB(Skia)
  for (let i = 0; i < 3; i++) {
    const x = u * (0.17 + i * 0.33)
    const lh = H * 0.46 * k
    lamps.addRect(rect(Skia, x - H * 0.009, base - lh, H * 0.018, lh + 0.4))
    lamps.addRect(rect(Skia, x - H * 0.034, base - lh - H * 0.014, H * 0.068, H * 0.014))
    lamps.moveTo(x - H * 0.04, base - lh - H * 0.08)
    lamps.lineTo(x, base - lh - H * 0.105)
    lamps.lineTo(x + H * 0.04, base - lh - H * 0.08)
    lamps.close()
    heads.addRRect(Skia.RRectXY(rect(Skia, x - H * 0.028, base - lh - H * 0.078, H * 0.056, H * 0.064), H * 0.012, H * 0.012))
  }
  const lp = lamps.build()
  const hp = heads.build()
  for (const pth of [lp, hp]) c.drawPath(pth, stroke(Skia, S.cut, Math.max(0.5, H * 0.02)))
  c.drawPath(lp, fill(Skia, S.ink))
  c.drawPath(hp, fill(Skia, S.accent))
  // snow falling
  const flakes = PB(Skia)
  for (let i = 0; i < 46; i++) flakes.addCircle(rnd(seed, i, 61) * u, S.top * 0.3 + rnd(seed, i, 62) * (base - S.top * 0.3), Math.max(0.18, H * (0.006 + 0.008 * rnd(seed, i, 63))))
  c.drawPath(flakes.build(), fill(Skia, S.snow))
}

function torino(Skia, c, S) {
  const { u, base, H, k } = S
  // the Alps behind, Monviso's pyramid among them
  const peaks = [[u * 0.1, H * 0.4], [u * 0.28, H * 0.5], [u * 0.44, H * 0.42], [u * 0.78, H * 0.62], [u * 0.95, H * 0.44]]
  c.drawPath(range(Skia, -1, u + 1, base, peaks, 0), fill(Skia, S.back))
  c.drawPath(snowCaps(Skia, -1, u + 1, base, peaks, 0.42, S.seed), fill(Skia, S.snow))
  // the town's roofs
  c.drawPath(skyline(Skia, base, [[0, u * 0.12, H * 0.12, 4], [u * 0.11, u * 0.1, H * 0.16, 3], [u * 0.62, u * 0.12, H * 0.14, 4], [u * 0.74, u * 0.1, H * 0.18], [u * 0.85, u * 0.16, H * 0.12, 4]]), fill(Skia, S.ink))
  // the Mole Antonelliana: its square hall, the tall ribbed dome, the two-storey temple, the spire
  const h = H * 0.98 * k
  const P = unit(u * 0.52, base, h)
  c.drawPath(profile(Skia, P, [[0.15, 0], [0.15, 0.2], [0.16, 0.2], [0.16, 0.225]]), fill(Skia, S.ink))
  const dome = PB(Skia)
  dome.moveTo(...P(-0.145, 0.225))
  dome.cubicTo(...P(-0.14, 0.37), ...P(-0.07, 0.47), ...P(-0.05, 0.56))
  dome.lineTo(...P(0.05, 0.56))
  dome.cubicTo(...P(0.07, 0.47), ...P(0.14, 0.37), ...P(0.145, 0.225))
  dome.close()
  c.drawPath(dome.build(), fill(Skia, S.ink))
  c.drawPath(profile(Skia, P, [[0.062, 0.56], [0.062, 0.575], [0.052, 0.575], [0.052, 0.64], [0.06, 0.64], [0.06, 0.652], [0.044, 0.652], [0.044, 0.7], [0.03, 0.71]]), fill(Skia, S.ink))
  c.drawPath(profile(Skia, P, [[0.022, 0.71], [0.017, 0.77], [0.026, 0.775], [0.026, 0.785], [0.013, 0.79], [0.009, 0.87], [0.016, 0.875], [0.016, 0.883], [0.006, 0.888], [0.002, 0.965]]), fill(Skia, S.ink))
  c.drawPath(star(Skia, ...P(0, 0.985), h * 0.022), fill(Skia, S.accent))
  // the hall's colonnade, the dome's ribs, the temple's columns: cut out
  const cut = PB(Skia)
  for (let i = 0; i < 7; i++) cut.addRect(rect(Skia, ...P(-0.125 + i * 0.039, 0.17), h * 0.014, h * 0.12))
  for (let i = 0; i < 5; i++) cut.addRect(rect(Skia, ...P(-0.04 + i * 0.018, 0.63), h * 0.007, h * 0.045))
  c.drawPath(cut.build(), fill(Skia, S.cut))
  const rib = PB(Skia)
  for (const s of [-0.5, 0, 0.5]) {
    rib.moveTo(...P(0.145 * s, 0.23))
    rib.cubicTo(...P(0.14 * s, 0.37), ...P(0.07 * s, 0.47), ...P(0.05 * s, 0.555))
  }
  c.drawPath(rib.build(), stroke(Skia, S.cut, Math.max(0.25, h * 0.006)))
}

// a craggy outline through [x, y] points (pt), each corner nicked a little, closed along `base`
function crag(Skia, pts, base, seed, jag) {
  const b = PB(Skia)
  b.moveTo(pts[0][0], base + 0.6)
  pts.forEach(([x, y], i) => {
    if (i > 0) {
      const [px, py] = pts[i - 1]
      const mx = (px + x) / 2 + (rnd(seed, i, 31) - 0.5) * jag
      const my = (py + y) / 2 + (rnd(seed, i, 32) - 0.5) * jag
      b.lineTo(mx, my)
    }
    b.lineTo(x, y)
  })
  b.lineTo(pts[pts.length - 1][0], base + 0.6)
  b.close()
  return b.build()
}

function beirut(Skia, c, S) {
  const { u, base, H, k, seed } = S
  // the Corniche's cliff, the city along its top
  c.drawPath(skyline(Skia, base - H * 0.2, [[u * 0.75, u * 0.06, H * 0.22], [u * 0.82, u * 0.05, H * 0.34], [u * 0.88, u * 0.08, H * 0.26], [u * 0.96, u * 0.06, H * 0.32]]), fill(Skia, S.back))
  c.drawPath(crag(Skia, [[u * 0.7, base - H * 0.02], [u * 0.72, base - H * 0.16], [u * 0.76, base - H * 0.2], [u * 0.86, base - H * 0.22], [u + 1, base - H * 0.24]], base, seed + 4, H * 0.02), fill(Skia, S.ink))
  // Pigeon Rocks: the great rock, sheer-sided and flat-topped, the arch through it, and its
  // slimmer neighbour standing off it
  const h = H * 0.62 * k
  const P = unit(u * 0.33, base, h)
  const big = crag(Skia, [P(-0.58, 0.02), P(-0.62, 0.36), P(-0.58, 0.7), P(-0.46, 0.84), P(-0.24, 0.9), P(-0.02, 0.98), P(0.2, 1.0), P(0.34, 0.9), P(0.4, 0.6), P(0.44, 0.28), P(0.48, 0.02)], base, seed, h * 0.05)
  const arch = PB(Skia)
  arch.moveTo(...P(-0.2, -0.05))
  arch.lineTo(...P(-0.21, 0.14))
  arch.cubicTo(...P(-0.2, 0.36), ...P(0.12, 0.38), ...P(0.14, 0.16))
  arch.lineTo(...P(0.15, -0.05))
  arch.close()
  const rock = Skia.Path.MakeFromOp(big, arch.build(), PathOp.Difference) || big
  c.drawPath(rock, fill(Skia, S.ink))
  // the face in shadow, and the strata across the rock
  c.save()
  c.clipPath(rock, 1, true)
  const shade = PB(Skia)
  shade.moveTo(...P(0.1, 1.1))
  shade.lineTo(...P(0.5, 1.1))
  shade.lineTo(...P(0.5, -0.1))
  shade.lineTo(...P(0.18, -0.1))
  shade.cubicTo(...P(0.24, 0.3), ...P(0.18, 0.7), ...P(0.1, 1.1))
  shade.close()
  c.drawPath(shade.build(), fill(Skia, S.deep))
  const strata = PB(Skia)
  for (const [y, x0, x1] of [[0.46, -0.66, 0.1], [0.62, -0.3, 0.5], [0.76, -0.7, -0.1]]) {
    strata.moveTo(...P(x0, y + 0.03 * rnd(seed, Math.round(y * 100), 33)))
    strata.lineTo(...P((x0 + x1) / 2, y + 0.04))
    strata.lineTo(...P(x1, y - 0.02))
  }
  c.drawPath(strata.build(), stroke(Skia, S.cut, Math.max(0.2, h * 0.012)))
  c.restore()
  const Q = unit(u * 0.62, base, h * 0.86)
  const stack = crag(Skia, [Q(-0.14, 0.02), Q(-0.17, 0.4), Q(-0.12, 0.78), Q(-0.04, 0.96), Q(0.06, 1.0), Q(0.12, 0.74), Q(0.14, 0.36), Q(0.18, 0.02)], base, seed + 9, h * 0.04)
  c.drawPath(stack, fill(Skia, S.ink))
  // pigeons over the rocks
  const birds = PB(Skia)
  for (const [x, y, w] of [[0.5, 0.86, 0.03], [0.56, 0.92, 0.024], [0.2, 1.08, 0.026]]) {
    const [bx, by] = P(x, y)
    const bw = h * w * 1.6
    birds.moveTo(bx - bw, by - bw * 0.25)
    birds.quadTo(bx - bw * 0.45, by - bw * 0.6, bx, by)
    birds.quadTo(bx + bw * 0.45, by - bw * 0.6, bx + bw, by - bw * 0.25)
  }
  c.drawPath(birds.build(), stroke(Skia, S.ink, Math.max(0.25, h * 0.014)))
}

// a boulder: a rounded, uneven lump about (cx, cy), rx × ry
function boulder(Skia, b, cx, cy, rx, ry, seed) {
  const n = 7
  const pts = []
  for (let i = 0; i < n; i++) {
    const t = Math.PI + (i / (n - 1)) * Math.PI
    const r = 0.86 + 0.22 * rnd(seed, i, 41)
    pts.push([cx + Math.cos(t) * rx * r, cy + Math.sin(t) * ry * r])
  }
  b.moveTo(cx - rx, cy + ry * 0.2)
  b.lineTo(...pts[0])
  for (let i = 1; i < n; i++) {
    const [px, py] = pts[i - 1]
    const [x, y] = pts[i]
    b.quadTo(px + (x - px) * 0.5 + (y - py) * 0.18, py + (y - py) * 0.5 - (x - px) * 0.18, x, y)
  }
  b.lineTo(cx + rx, cy + ry * 0.2)
  b.close()
}

function halifax(Skia, c, S) {
  const { u, base, H, k, seed } = S
  // the granite: big rounded boulders, the far ones paler, the near ones dark, their cracks
  const far = PB(Skia)
  for (const [x, y, rx, ry, q] of [[0.1, 0.02, 0.2, 0.12, 1], [0.86, 0.02, 0.22, 0.14, 2], [0.66, 0.06, 0.16, 0.16, 3]]) boulder(Skia, far, u * x, base - H * y, u * rx, H * ry, seed + q)
  c.drawPath(far.build(), fill(Skia, S.back))
  const near = PB(Skia)
  for (const [x, y, rx, ry, q] of [[0.3, 0.0, 0.26, 0.2, 4], [0.52, 0.06, 0.2, 0.24, 5], [0.74, 0.0, 0.2, 0.15, 6], [0.06, -0.02, 0.14, 0.1, 7]]) boulder(Skia, near, u * x, base - H * y, u * rx, H * ry, seed + q)
  const rocks = near.build()
  c.drawPath(rocks, fill(Skia, S.ink))
  c.save()
  c.clipPath(rocks, 1, true)
  const cracks = PB(Skia)
  for (const [x, y0, y1, dx] of [[0.42, 0.02, 0.2, 0.04], [0.62, 0.0, 0.17, -0.03], [0.2, 0.0, 0.12, 0.05]]) {
    cracks.moveTo(u * x, base - H * y0)
    cracks.quadTo(u * (x + dx), base - H * ((y0 + y1) / 2), u * (x + dx * 0.4), base - H * y1)
  }
  c.drawPath(cracks.build(), stroke(Skia, S.cut, Math.max(0.25, H * 0.008)))
  c.restore()
  // the lighthouse on the top boulder: an octagonal tower, a little tapered, its gallery, the
  // lantern, the cap
  const h = H * 0.7 * k
  const P = unit(u * 0.52, base - H * 0.27, h)
  c.drawPath(profile(Skia, P, [[0.12, 0], [0.095, 0.68]]), fill(Skia, S.ink))
  c.drawPath(profile(Skia, P, [[0.135, 0.68], [0.135, 0.71]]), fill(Skia, S.ink))
  c.drawPath(profile(Skia, P, [[0.08, 0.71], [0.08, 0.84]]), fill(Skia, S.accent))
  const cap = PB(Skia)
  cap.moveTo(...P(-0.1, 0.84))
  cap.lineTo(...P(0, 0.93))
  cap.lineTo(...P(0.1, 0.84))
  cap.close()
  c.drawPath(cap.build(), fill(Skia, S.ink))
  c.drawPath(profile(Skia, P, [[0.009, 0.93], [0.004, 1.0]]), fill(Skia, S.ink))
  const cut = PB(Skia)
  for (const x of [-0.05, 0.015]) cut.addRect(rect(Skia, ...P(x, 0.82), h * 0.035, h * 0.09))
  for (const y of [0.56, 0.36]) cut.addRect(rect(Skia, ...P(-0.018, y), h * 0.036, h * 0.055))
  cut.addRRect(Skia.RRectXY(rect(Skia, ...P(-0.028, 0.13), h * 0.056, h * 0.12), h * 0.022, h * 0.022))
  c.drawPath(cut.build(), fill(Skia, S.cut))
}

function guelph(Skia, c, S) {
  const { u, base, H, k } = S
  // the hill, the town below it
  const hill = PB(Skia)
  hill.moveTo(-1, base + 0.5)
  hill.cubicTo(u * 0.2, base - H * 0.26, u * 0.8, base - H * 0.26, u + 1, base + 0.5)
  hill.close()
  c.drawPath(hill.build(), fill(Skia, S.back))
  // the Basilica of Our Lady: the nave's gable and rose window between twin towers, each with its
  // tall pointed roof and pinnacles
  const h = H * 0.78 * k
  const foot = base - H * 0.2
  const P = unit(u * 0.58, foot, h)
  const church = PB(Skia)
  church.addRect(rect(Skia, ...P(-0.15, 0.42), h * 0.3, h * 0.42 + 0.6))
  church.moveTo(...P(-0.15, 0.42))
  church.lineTo(...P(0, 0.6))
  church.lineTo(...P(0.15, 0.42))
  church.close()
  for (const s of [-1, 1]) {
    const x = s * 0.21
    church.addRect(rect(Skia, ...P(x - 0.07, 0.68), h * 0.14, h * 0.68 + 0.6))
    church.moveTo(...P(x - 0.07, 0.68))
    church.lineTo(...P(x, 1))
    church.lineTo(...P(x + 0.07, 0.68))
    church.close()
    for (const q of [-0.07, 0.07]) {
      church.moveTo(...P(x + q - 0.012, 0.68))
      church.lineTo(...P(x + q, 0.77))
      church.lineTo(...P(x + q + 0.012, 0.68))
      church.close()
    }
  }
  c.drawPath(church.build(), fill(Skia, S.ink))
  const cut = PB(Skia)
  cut.addCircle(...P(0, 0.33), h * 0.055)
  cut.moveTo(...P(-0.05, 0))
  cut.lineTo(...P(-0.05, 0.12))
  cut.quadTo(...P(0, 0.2), ...P(0.05, 0.12))
  cut.lineTo(...P(0.05, 0))
  cut.close()
  for (const s of [-1, 1]) {
    const [x0, y0] = P(s * 0.21 - 0.018, 0.56)
    cut.addRRect(Skia.RRectXY(rect(Skia, x0, y0, h * 0.036, h * 0.12), h * 0.018, h * 0.018))
  }
  c.drawPath(cut.build(), fill(Skia, S.accent))
  // the town's roofs at the hill's foot
  c.drawPath(skyline(Skia, base, [[0, u * 0.1, H * 0.1, 4], [u * 0.1, u * 0.09, H * 0.14], [u * 0.2, u * 0.1, H * 0.09, 4], [u * 0.72, u * 0.09, H * 0.12, 4], [u * 0.82, u * 0.08, H * 0.16], [u * 0.9, u * 0.12, H * 0.1, 4]]), fill(Skia, S.ink))
}

function hamburg(Skia, c, S) {
  const { u, base, H, k } = S
  // the harbour's cranes behind, their booms out over the water
  const cranes = PB(Skia)
  const lw = Math.max(0.3, H * 0.012)
  for (const [x, hh] of [[0.16, 0.58], [0.3, 0.5]]) {
    const cx = u * x
    const ch = H * hh
    cranes.moveTo(cx - u * 0.04, base)
    cranes.lineTo(cx - u * 0.02, base - ch)
    cranes.moveTo(cx + u * 0.04, base)
    cranes.lineTo(cx + u * 0.02, base - ch)
    cranes.moveTo(cx - u * 0.16, base - ch * 0.82)
    cranes.lineTo(cx + u * 0.1, base - ch * 0.82)
    cranes.moveTo(cx - u * 0.02, base - ch)
    cranes.lineTo(cx - u * 0.15, base - ch * 0.83)
    cranes.moveTo(cx + u * 0.02, base - ch)
    cranes.lineTo(cx + u * 0.09, base - ch * 0.83)
  }
  c.drawPath(cranes.build(), stroke(Skia, S.back, lw))
  // the Elbphilharmonie: the warehouse's brick block, the glass above it, its roof a wave
  const h = H * 0.86 * k
  const x0 = u * 0.34
  const x1 = u * 0.94
  const brickTop = base - h * 0.34
  c.drawPath(skyline(Skia, base, [[x0, x1 - x0, h * 0.34]]), fill(Skia, S.ink))
  const glass = PB(Skia)
  const crest = [[0, 0.58], [0.14, 0.68], [0.28, 0.62], [0.44, 0.78], [0.6, 0.7], [0.76, 0.92], [0.88, 0.84], [1, 1]]
  glass.moveTo(x0, brickTop + 0.4)
  glass.lineTo(x0, base - h * crest[0][1])
  for (let i = 1; i < crest.length; i++) {
    const [ta, ya] = crest[i - 1]
    const [tb, yb] = crest[i]
    const xa = x0 + (x1 - x0) * ta
    const xb = x0 + (x1 - x0) * tb
    glass.cubicTo(xa + (xb - xa) * 0.45, base - h * ya, xa + (xb - xa) * 0.55, base - h * yb, xb, base - h * yb)
  }
  glass.lineTo(x1, brickTop + 0.4)
  glass.close()
  c.drawPath(glass.build(), fill(Skia, S.accent))
  // the glass's curved panes in rows, and the brick's windows
  const panes = PB(Skia)
  for (let r = 0; r < 4; r++) {
    for (let q = 0; q < 9; q++) {
      const x = x0 + (x1 - x0) * (0.05 + q * 0.105)
      const y = brickTop - h * (0.06 + r * 0.075)
      panes.moveTo(x, y)
      panes.quadTo(x + (x1 - x0) * 0.03, y - h * 0.03, x + (x1 - x0) * 0.06, y)
    }
  }
  c.drawPath(panes.build(), stroke(Skia, S.cut, Math.max(0.25, h * 0.008)))
  const bricks = PB(Skia)
  for (let r = 0; r < 3; r++) for (let q = 0; q < 10; q++) bricks.addRect(rect(Skia, x0 + (x1 - x0) * (0.04 + q * 0.096), brickTop + h * (0.05 + r * 0.09), (x1 - x0) * 0.04, h * 0.045))
  c.drawPath(bricks.build(), fill(Skia, S.cut))
}

function dublin(Skia, c, S) {
  const { u, base, H, k } = S
  // the quays behind: tall Georgian houses, their chimneys
  const houses = []
  for (let i = 0; i < 9; i++) houses.push([u * (i * 0.112 - 0.01), u * 0.106, H * (0.36 + 0.08 * rnd(S.seed, i, 71)), i % 3 === 1 ? 5 : 0])
  c.drawPath(skyline(Skia, base, houses), fill(Skia, S.back))
  const win = PB(Skia)
  houses.forEach(([x, w, hh], i) => {
    for (let r = 0; r < 4; r++) for (let q = 0; q < 3; q++) if (rnd(S.seed, i * 17 + r * 3 + q, 72) < 0.7) win.addRect(rect(Skia, x + w * (0.16 + q * 0.27), base - hh + hh * (0.12 + r * 0.2), w * 0.14, hh * 0.1))
  })
  c.drawPath(win.build(), fill(Skia, S.cut))
  // the Ha'penny Bridge: one shallow iron arch springing from the quays, the deck riding on its
  // crown, rings in the spandrels between, the railings, three lamps on their arches
  const h = H * 0.42 * k
  const x0 = u * 0.02
  const x1 = u * 0.98
  const xs = (t) => x0 + (x1 - x0) * t
  const archY = (t) => base - h * 4 * t * (1 - t)
  const deckY = (t) => base - h * 0.34 - h * 0.66 * 4 * t * (1 - t)
  const deck = PB(Skia)
  const n = 40
  for (let i = 0; i <= n; i++) (i ? deck.lineTo : deck.moveTo).call(deck, xs(i / n), deckY(i / n) - h * 0.11)
  for (let i = n; i >= 0; i--) deck.lineTo(xs(i / n), deckY(i / n))
  deck.close()
  c.drawPath(deck.build(), fill(Skia, S.ink))
  const arch = PB(Skia)
  for (let i = 0; i <= n; i++) (i ? arch.lineTo : arch.moveTo).call(arch, xs(i / n), archY(i / n))
  c.drawPath(arch.build(), stroke(Skia, S.ink, Math.max(0.5, h * 0.1)))
  const rings = PB(Skia)
  for (let i = 1; i < 10; i++) {
    const t = i / 10
    const gap = archY(t) - deckY(t)
    if (gap < h * 0.1) continue
    rings.addCircle(xs(t), (archY(t) + deckY(t)) / 2 - h * 0.03, gap * 0.34)
  }
  c.drawPath(rings.build(), stroke(Skia, S.ink, Math.max(0.3, h * 0.045)))
  const rail = PB(Skia)
  const lamps = PB(Skia)
  for (const t of [0.24, 0.5, 0.76]) {
    const x = xs(t)
    const y = deckY(t) - h * 0.11
    rail.moveTo(x - u * 0.05, y)
    rail.quadTo(x, y - h * 0.95, x + u * 0.05, y)
    lamps.addCircle(x, y - h * 0.62, Math.max(0.5, h * 0.11))
  }
  c.drawPath(rail.build(), stroke(Skia, S.ink, Math.max(0.3, h * 0.05)))
  c.drawPath(lamps.build(), fill(Skia, S.accent))
}

function lisbon(Skia, c, S) {
  const { u, base, H, k } = S
  // the hill's houses stepping up behind, tiled roofs, the castle's walls on top
  const slope = 0.32
  const ground = (x) => base - x * slope
  const houses = []
  for (let i = 0; i < 8; i++) {
    const x = u * (i * 0.135 - 0.02)
    houses.push([x, u * 0.13, base - ground(x + u * 0.13) + H * (0.22 + 0.12 * rnd(S.seed, i, 81)), 3])
  }
  c.drawPath(skyline(Skia, base, houses), fill(Skia, S.back))
  const castle = PB(Skia)
  const cx = u * 0.72
  const cy = ground(u * 0.82) - H * 0.38
  castle.addRect(rect(Skia, cx, cy, u * 0.24, H * 0.1))
  for (let i = 0; i < 5; i++) castle.addRect(rect(Skia, cx + i * u * 0.052, cy - H * 0.035, u * 0.03, H * 0.04))
  castle.addRect(rect(Skia, cx + u * 0.18, cy - H * 0.1, u * 0.06, H * 0.12))
  c.drawPath(castle.build(), fill(Skia, S.back))
  // the street, climbing
  const street = PB(Skia)
  street.moveTo(-1, base + 1)
  street.lineTo(-1, ground(-1) - H * 0.06)
  street.lineTo(u + 1, ground(u + 1) - H * 0.06)
  street.lineTo(u + 1, base + 1)
  street.close()
  c.drawPath(street.build(), fill(Skia, S.ink))
  // tram 28: its car tilted to the hill, a row of windows, its trolley pole to the wire
  const h = H * 0.34 * k
  const tx = u * 0.5
  const ty = ground(tx) - H * 0.06
  const ang = -Math.atan(slope)
  c.save()
  c.translate(tx, ty)
  c.rotate((ang * 180) / Math.PI, 0, 0)
  const L = h * 1.75
  const car = PB(Skia)
  car.addRRect(Skia.RRectXY(rect(Skia, -L / 2, -h, L, h * 0.86), h * 0.16, h * 0.16))
  car.addRect(rect(Skia, -L / 2 + h * 0.06, -h * 1.06, L - h * 0.12, h * 0.1))
  c.drawPath(car.build(), fill(Skia, S.accent))
  const win = PB(Skia)
  for (let i = 0; i < 6; i++) win.addRRect(Skia.RRectXY(rect(Skia, -L / 2 + h * 0.18 + i * (L - h * 0.36) / 6, -h * 0.82, (L - h * 0.36) / 6 - h * 0.06, h * 0.32), h * 0.04, h * 0.04))
  win.addRect(rect(Skia, -L / 2, -h * 0.34, L, h * 0.07))
  c.drawPath(win.build(), fill(Skia, S.ink))
  const wheels = PB(Skia)
  for (const x of [-L * 0.3, L * 0.3]) wheels.addCircle(x, -h * 0.1, h * 0.13)
  c.drawPath(wheels.build(), fill(Skia, S.ink))
  const pole = PB(Skia)
  pole.moveTo(-L * 0.1, -h * 1.06)
  pole.lineTo(L * 0.18, -h * 2.0)
  c.drawPath(pole.build(), stroke(Skia, S.ink, Math.max(0.25, h * 0.04)))
  c.restore()
  // the wire overhead
  const wire = PB(Skia)
  const wy = (x) => ground(x) - H * 0.06 - h * 2.0 * Math.cos(ang) - 0.3
  wire.moveTo(-1, wy(-1))
  wire.lineTo(u + 1, wy(u + 1))
  c.drawPath(wire.build(), stroke(Skia, S.ink, Math.max(0.2, H * 0.005)))
}

function mississauga(Skia, c, S) {
  const { u, base, H, k } = S
  c.drawPath(skyline(Skia, base, [[u * 0.02, u * 0.1, H * 0.22], [u * 0.13, u * 0.07, H * 0.32, 1], [u * 0.22, u * 0.09, H * 0.26], [u * 0.33, u * 0.08, H * 0.4, 1]]), fill(Skia, S.back))
  // the Absolute World towers: their outlines sway as each floor turns, the balconies' bands
  const draw = (cx, hh, w0, phase) => {
    const n = 40
    const left = []
    const right = []
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const y = base - hh * t
      const sway = Math.sin(t * Math.PI * 1.6 + phase) * w0 * 0.18
      const waist = 1 - 0.18 * Math.sin(t * Math.PI)
      left.push([cx - (w0 / 2) * waist + sway, y])
      right.push([cx + (w0 / 2) * waist + sway * 0.6, y])
    }
    const b = PB(Skia)
    b.moveTo(...left[0])
    for (const p of left.slice(1)) b.lineTo(...p)
    // a rounded crown
    const [lx, ly] = left[n]
    const [rx, ry] = right[n]
    b.quadTo((lx + rx) / 2, Math.min(ly, ry) - w0 * 0.18, rx, ry)
    for (const p of right.slice(0, n).reverse()) b.lineTo(...p)
    b.close()
    const body = b.build()
    c.drawPath(body, fill(Skia, S.ink))
    c.save()
    c.clipPath(body, 1, true)
    const bands = PB(Skia)
    const gap = Math.max(0.55, hh / 30)
    for (let y = base - gap * 0.6; y > base - hh; y -= gap) bands.addRect(rect(Skia, cx - w0, y, w0 * 2, Math.max(0.2, gap * 0.28)))
    c.drawPath(bands.build(), fill(Skia, S.cut))
    c.restore()
  }
  draw(u * 0.56, H * 0.98 * k, u * 0.2, 0)
  draw(u * 0.79, H * 0.84 * k, u * 0.18, 1.4)
  // the podium they stand on
  c.drawPath(skyline(Skia, base, [[u * 0.4, u * 0.58, H * 0.06]]), fill(Skia, S.ink))
}

// anywhere else: a town of towers, a clock tower, a dome
function elsewhere(Skia, c, S) {
  const { u, base, H, k, seed } = S
  const back = []
  for (let i = 0; i < 9; i++) back.push([u * (i * 0.115 - 0.02), u * 0.09, H * (0.24 + 0.22 * rnd(seed, i, 91)), i % 4 === 0 ? 4 : 0])
  c.drawPath(skyline(Skia, base, back), fill(Skia, S.back))
  const h = H * 0.86 * k
  const P = unit(u * 0.5, base, h)
  c.drawPath(profile(Skia, P, [[0.08, 0], [0.08, 0.66], [0.095, 0.66], [0.095, 0.7]]), fill(Skia, S.ink))
  const roof = PB(Skia)
  roof.moveTo(...P(-0.1, 0.7))
  roof.lineTo(...P(0, 1))
  roof.lineTo(...P(0.1, 0.7))
  roof.close()
  c.drawPath(roof.build(), fill(Skia, S.ink))
  c.drawCircle(...P(0, 0.58), h * 0.05, fill(Skia, S.accent))
  const dome = PB(Skia)
  dome.addRect(rect(Skia, u * 0.64, base - H * 0.24, u * 0.24, H * 0.24 + 0.6))
  dome.addOval(rect(Skia, u * 0.665, base - H * 0.42, u * 0.19, H * 0.36))
  c.drawPath(dome.build(), fill(Skia, S.ink))
  const front = [[0, u * 0.14, H * 0.18], [u * 0.14, u * 0.12, H * 0.26, 1], [u * 0.88, u * 0.12, H * 0.2]]
  c.drawPath(skyline(Skia, base, front), fill(Skia, S.ink))
}

const SCENES = {
  toronto: { draw: toronto, water: true },
  vancouver: { draw: vancouver, water: true },
  montreal: { draw: montreal, water: false },
  stockholm: { draw: stockholm, water: true },
  otaru: { draw: otaru, water: true },
  torino: { draw: torino, water: false },
  turin: { draw: torino, water: false },
  beirut: { draw: beirut, water: true },
  halifax: { draw: halifax, water: true },
  guelph: { draw: guelph, water: false },
  hamburg: { draw: hamburg, water: true },
  dublin: { draw: dublin, water: true },
  lisbon: { draw: lisbon, water: false },
  lisboa: { draw: lisbon, water: false },
  mississauga: { draw: mississauga, water: false },
}
/** The cities drawn as themselves (any other gets the town of towers). */
export const CITY_SCENES = Object.keys(SCENES)
const keyOf = (name) =>
  String(name || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

// --- the stamp -----------------------------------------------------------------------------------
const cityOf = (P, mail) => (P.city !== undefined && P.city !== null ? P.city : mail.city || '')
const captionOf = (P, mail) => (P.caption !== undefined && P.caption !== null ? P.caption : mail.from || '')
const face = (P, def) => P.font || def
const heavy = (P, def) => (P.weight !== undefined ? P.weight : def)

function cityMotif(Skia, lib, c, u, v, mail, P) {
  const p = (key) => (P.params && P.params[key] !== undefined && P.params[key] !== null ? P.params[key] : CITY_PARAMS[key].default)
  const { ground, a, b, type: ty } = P.palette
  const name = cityOf(P, mail)
  const scene = SCENES[keyOf(name)] || { draw: elsewhere, water: true }
  const seed = (hash(String(mail?.id || '') + keyOf(name)) % 997) / 31
  c.drawRect(rect(Skia, 0, 0, u, v), fill(Skia, ground))
  // the band the name is knocked out of, the water above it, the scene above that
  const bandH = v * 0.2
  const bandTop = v - bandH
  const water = p('water') > 0.5 && scene.water
  const base = water ? Math.min(bandTop - v * 0.05, v * p('horizon')) : bandTop
  const top = v * 0.06
  const light = lum(ground) > 0.5
  const S = {
    u,
    v,
    base,
    top,
    H: base - top,
    k: p('size'),
    ink: a,
    back: mixInk(a, ground, 0.5),
    far: mixInk(a, ground, 0.72),
    deep: mixInk(a, '#000000', 0.3),
    accent: b,
    cut: ground,
    snow: light ? mixInk(ground, '#FFFFFF', 0.6) : '#FFFFFF',
    seed,
  }
  // the sun, or the moon, behind everything
  const sky = Math.round(p('sky'))
  const sx = u * 0.76
  const sy = top + S.H * 0.3
  const sr = u * 0.12 * P.su
  if (sky === 0) c.drawCircle(sx, sy, sr, fill(Skia, b))
  else if (sky === 1) {
    const disc = Skia.PathBuilder.Make()
    disc.addCircle(sx, sy, sr * 0.9)
    const bite = Skia.PathBuilder.Make()
    bite.addCircle(sx + sr * 0.42, sy - sr * 0.24, sr * 0.78)
    const moon = Skia.Path.MakeFromOp(disc.build(), bite.build(), PathOp.Difference)
    if (moon) c.drawPath(moon, fill(Skia, b))
  }
  scene.draw(Skia, c, S)
  if (water) {
    // the water: the skyline in it, upside down and pressed flat, broken into ripples
    const wt = base
    const wb = bandTop
    c.drawRect(rect(Skia, 0, wt, u, wb - wt + 0.5), fill(Skia, mixInk(a, ground, 0.62)))
    c.save()
    c.clipRect(rect(Skia, 0, wt, u, wb - wt), 1, true)
    const tint = Skia.Paint()
    tint.setColorFilter(Skia.ColorFilter.MakeBlend(Skia.Color(mixInk(a, ground, 0.28)), BlendMode.SrcIn))
    c.saveLayer(tint)
    c.translate(0, wt)
    c.scale(1, -0.55)
    c.translate(0, -wt)
    if (sky === 0) c.drawCircle(sx, sy, sr, fill(Skia, b))
    scene.draw(Skia, c, S)
    c.restore()
    // the ripples: thin bands of the water's own colour, finer toward the horizon
    const rip = Skia.PathBuilder.Make()
    let y = wt + 0.35
    let gap = Math.max(0.45, (wb - wt) * 0.07)
    let i = 0
    while (y < wb) {
      const w0 = gap * (0.26 + 0.1 * rnd(seed, i, 51))
      rip.addRect(rect(Skia, -1, y, u + 2, w0))
      y += gap
      gap *= 1.16
      i++
    }
    c.drawPath(rip.build(), fill(Skia, mixInk(a, ground, 0.62)))
    // and the sun's path on it
    if (sky === 0) {
      const path = Skia.PathBuilder.Make()
      for (let j = 0; j < 3; j++) {
        const yy = wt + (wb - wt) * (0.2 + j * 0.28)
        const ww = sr * (1.1 - j * 0.28)
        path.addRect(rect(Skia, sx - ww / 2, yy, ww, Math.max(0.3, (wb - wt) * 0.08)))
      }
      c.drawPath(path.build(), fill(Skia, b))
    }
    c.restore()
  }
  // the band, and the city's name knocked out of it
  c.drawRect(rect(Skia, 0, bandTop, u, bandH + 0.5), fill(Skia, a))
  const title = caps(name)
  // (the band is a share of the stamp's height, so its type takes the design's own size only:
  // P.ts relative to P.su, which is 1 unless the design sets a size)
  const typeK = P.ts && P.su ? P.ts / P.su : 1
  const o = { font: face(P, 'inter'), size: bandH * 0.62 * typeK, weight: heavy(P, 900), color: ground, tracking: -0.02 }
  o.size = fitSize(Skia, lib, title, o, u * 0.86)
  const ch = capHeight(Skia, lib, o.font, o.size)
  const small = { font: 'inter', size: u * 0.038 * P.ts, weight: 600, color: ground, tracking: 0.1 }
  const line = caps(captionOf(P, mail))
  small.size = Math.min(small.size, fitSize(Skia, lib, line, small, u * 0.86))
  const sch = capHeight(Skia, lib, 'inter', small.size)
  const room = bandH - ch
  const both = room > sch * 3.2
  const ty0 = bandTop + (both ? (bandH - ch - sch - bandH * 0.12) / 2 : (bandH - ch) / 2)
  type(Skia, lib, c, title, u * 0.07, ty0, o)
  if (both) type(Skia, lib, c, line, u * 0.07, ty0 + ch + bandH * 0.12, small)
  // the denomination, in the sky
  const vo = { font: face(P, 'inter'), size: u * 0.17 * P.ts, weight: heavy(P, 900), color: ty, tracking: -0.04 }
  const val = String(P.value || '')
  vo.size = Math.min(vo.size, fitSize(Skia, lib, val, vo, u * 0.32))
  type(Skia, lib, c, val, u * 0.07, v * 0.06, vo)
}

/** The 'city' motif, for posterMotifs.js. */
export const CITY_MOTIF = {
  label: 'City',
  palettes: [
    { ground: '#F3EAD7', a: '#1D4FB8', b: '#EC5A28', type: '#1D4FB8' },
    { ground: '#F4B71E', a: '#17171A', b: '#D62631', type: '#17171A' },
    { ground: '#A9A3E6', a: '#2C2470', b: '#F4B71E', type: '#2C2470' },
    { ground: '#EC5A28', a: '#17171A', b: '#F3EAD7', type: '#17171A' },
  ],
  params: CITY_PARAMS,
  draw: cityMotif,
}
