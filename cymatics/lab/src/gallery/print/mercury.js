// Mercury: the salt as one body of liquid metal on the black plate, photographed in a studio.
//
// The grains run together: neighbouring salt merges (a blur of its coverage) and is cut with a soft
// edge, so lines fuse where they meet and a thin line pinches into beads where the salt was sparse; a
// little cluster of loose grains is a droplet of its own. Surface tension makes every thread round
// across, whatever its width: a half cylinder over its spine (the middle of the shape, from its
// distance in from the edge), a droplet a ball, and a pool round at its edge and flat on top past
// `CAP` (mercury's capillary length, about 2 mm, taken as if the plate were a few cm across, so the
// figure's knots stay round rather than spreading into flat puddles).
//
// It's a mirror (Fresnel, F0 0.75, neutral to cool) of a studio lit the way liquid chrome is shot: a
// softbox overhead with a crisp edge, black round it, a pale wall low all round, and two crisp strip
// lights low on either side. So every thread shows the whole studio across it: a bright core, the
// softbox's edge as a sharp line, a dark band, a fine bright line near its edge (the wall) and black at
// the edge itself, where it curves down to the plate; a strip light draws a bright line along every edge
// that faces it. The lens is a little way off, so a flat pool shows the softbox's falloff across it.
import { blur, edt, makeImage, smooth, vnoise } from './fields.js'

const MERGE = 4 // px (on a 2048 print) over which grains run together
const LEVEL = 0.22 // the merged coverage where the liquid's edge is
const DROP = 0.45 // a tight cluster of grains (its own coverage, a little blurred) is a droplet
const CAP = 64 // px: how far a pool's edge rounds before it's flat (mercury's capillary length, 2 mm, on a plate a few cm across)
const SPINE = 0.5 // the shape's middle: where its distance from the edge stops climbing (≤ this per px)
const F0 = 0.75
const TINT = [0.94, 0.965, 1] // mercury is a hair cool
const PLATE = 0.009 // the plate: black steel (linear)

const DEG = Math.PI / 180
const LENS = 2.6 // the camera's distance, in picture widths
// the studio, as the mirror sees it: the light arriving from direction (rx, ry, rz) (y up the picture, z up)
// the softbox overhead: a rectangle (half-sizes in degrees from its middle, turned toward the key), brighter
// toward its middle, its edge crisp
const BOX = { az: 128 * DEG, off: 4 * DEG, long: 26 * DEG, short: 15 * DEG, edge: 1.2 * DEG, light: 1.5 }
// a pale wall low all round, brightest at its foot and toward the key, fading up it
const WALL = { lo: 4 * DEG, hi: 26 * DEG, light: 0.55 }
const ROOM = 0.008 // the studio's dark
const STRIPS = [
  { az: 128 * DEG, half: 3.2 * DEG, lo: 28 * DEG, hi: 48 * DEG, light: 9 }, // the key, top left (az from +x)
  { az: -24 * DEG, half: 2.4 * DEG, lo: 28 * DEG, hi: 44 * DEG, light: 4 }, // a fill strip, low right
]
const BC = Math.cos(BOX.az)
const BS = Math.sin(BOX.az)
const BX = Math.tan(BOX.off) * BC // the box's middle, on the ceiling (per unit height)
const BY = Math.tan(BOX.off) * BS
function studio(rx, ry, rz) {
  const el = Math.asin(Math.max(-1, Math.min(1, rz)))
  if (el < 0) return ROOM * 0.5 // the plate and the floor round it
  const az = Math.atan2(ry, rx)
  let L = ROOM
  if (rz > 0.2) {
    // where the ray meets the ceiling, in the box's own frame, as angles
    const cx = rx / rz - BX
    const cy = ry / rz - BY
    const a = Math.atan(Math.abs(cx * BC + cy * BS))
    const b = Math.atan(Math.abs(-cx * BS + cy * BC))
    const inBox = (1 - smooth(BOX.long - BOX.edge, BOX.long + BOX.edge, a)) * (1 - smooth(BOX.short - BOX.edge, BOX.short + BOX.edge, b))
    const mid = 1 - 0.32 * Math.min(1, (a / BOX.long) ** 2 + (b / BOX.short) ** 2)
    // a little of its light on the ceiling round it
    const out = Math.max(a - BOX.long, b - BOX.short, 0)
    L += BOX.light * inBox * mid + 0.035 * (1 - inBox) * Math.exp(-out / (10 * DEG))
  }
  let da = Math.abs(az - STRIPS[0].az)
  if (da > Math.PI) da = 2 * Math.PI - da
  const up = Math.min(1, Math.max(0, (el - WALL.lo) / (WALL.hi - WALL.lo)))
  L += WALL.light * (0.4 + 0.6 * (0.5 + 0.5 * Math.cos(da))) * (1 - up) ** 1.6 * smooth(WALL.lo - DEG, WALL.lo + DEG, el) * (1 - smooth(WALL.hi - DEG, WALL.hi + DEG, el))
  for (const s of STRIPS) {
    let d = Math.abs(az - s.az)
    if (d > Math.PI) d = 2 * Math.PI - d
    const across = 1 - smooth(s.half - 0.5 * DEG, s.half + 0.5 * DEG, d)
    const along = smooth(s.lo - 1 * DEG, s.lo + 1 * DEG, el) * (1 - smooth(s.hi - 1 * DEG, s.hi + 1 * DEG, el))
    L += s.light * across * along
  }
  return L
}

const toSrgb = (v) => {
  const x = Math.max(0, Math.min(1, v))
  return 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)
}

export function mercury(F, opts = {}) {
  const o = { cap: CAP, smooth: 2, merge: MERGE, level: LEVEL, ...opts }
  const { W, H, n, px, cover, powder } = F
  const merged = blur(cover, W, H, Math.max(1, Math.round(o.merge * px)))
  const tight = blur(cover, W, H, Math.max(1, Math.round(0.8 * px)))
  const on = new Uint8Array(n)
  const off = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    on[i] = merged[i] + 0.3 * powder[i] > o.level || tight[i] > DROP ? 1 : 0
    off[i] = 1 - on[i]
  }
  const inside = edt(off, W, H) // px in from the liquid's edge
  const outside = edt(on, W, H) // px out from it, on the plate
  // the spine: where the distance in stops climbing, the middle of a thread (a droplet's centre)
  const spine = new Uint8Array(n)
  const D = 1 / Math.SQRT2
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x
      if (!on[i]) continue
      const d = inside[i]
      const climb = Math.max(
        inside[i - 1] - d,
        inside[i + 1] - d,
        inside[i - W] - d,
        inside[i + W] - d,
        (inside[i - W - 1] - d) * D,
        (inside[i - W + 1] - d) * D,
        (inside[i + W - 1] - d) * D,
        (inside[i + W + 1] - d) * D,
      )
      if (climb <= SPINE) spine[i] = 1
    }
  }
  const toSpine = edt(spine, W, H)
  // the surface's slope: round across (a half cylinder, its radius the thread's half-width, at most the
  // capillary length), leaning out from the spine; smoothed a hair so it has no steps
  const cap = o.cap * px
  const sx = new Float32Array(n)
  const sy = new Float32Array(n)
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      if (!on[i]) continue
      const d = inside[i]
      const R = Math.min(cap, d + toSpine[i])
      const u = R > 0 ? Math.max(0, Math.min(0.995, (R - d) / R)) : 0
      if (u === 0) continue
      const xl = x > 0 ? i - 1 : i
      const xr = x < W - 1 ? i + 1 : i
      const yu = y > 0 ? i - W : i
      const yd = y < H - 1 ? i + W : i
      const gx = inside[xl] - inside[xr] // outward: toward the edge
      const gy = inside[yu] - inside[yd]
      const gl = Math.hypot(gx, gy)
      if (gl < 1e-6) continue
      sx[i] = (u * gx) / gl
      sy[i] = (u * gy) / gl
    }
  }
  const nxs = blur(sx, W, H, Math.max(1, Math.round(o.smooth * px)))
  const nys = blur(sy, W, H, Math.max(1, Math.round(o.smooth * px)))
  const lens = LENS * W
  const img = makeImage(W, H)
  const out = img.data
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      // the plate round the metal: black steel, faintly brushed, darker where the metal meets it
      const brush = 0.92 + 0.16 * vnoise(x / (40 * px), y / (0.8 * px), 7)
      const contact = 1 - 0.55 * Math.exp(-outside[i] / (1.5 * px))
      const plate = PLATE * brush * contact
      // the metal's edge, antialiased: its own level crossing, or a droplet's
      const a = Math.max(smooth(o.level - 0.04, o.level + 0.04, merged[i] + 0.3 * powder[i]), smooth(DROP - 0.06, DROP + 0.06, tight[i]))
      let r = plate
      let g = plate
      let b = plate
      if (a > 0) {
        // the surface's normal (x right, y up the picture, z up), and the lens's view of it reflected
        let nx = nxs[i]
        let ny = -nys[i]
        const hl = Math.hypot(nx, ny)
        if (hl > 0.995) {
          nx *= 0.995 / hl
          ny *= 0.995 / hl
        }
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
        const vx = (x + 0.5 - W / 2) / lens
        const vy = -(y + 0.5 - H / 2) / lens
        const vl = Math.hypot(vx, vy, 1)
        const dx = vx / vl
        const dy = vy / vl
        const dz = -1 / vl
        const dn = dx * nx + dy * ny + dz * nz
        const cosI = Math.max(0, -dn)
        const fres = F0 + (1 - F0) * (1 - cosI) ** 5
        const L = fres * studio(dx - 2 * dn * nx, dy - 2 * dn * ny, dz - 2 * dn * nz)
        r = plate * (1 - a) + L * TINT[0] * a
        g = plate * (1 - a) + L * TINT[1] * a
        b = plate * (1 - a) + L * TINT[2] * a
      }
      const j = i * 4
      // tone: a soft shoulder so the strips' reflections are white but keep their edges
      out[j] = toSrgb(1 - Math.exp(-r * 1.15))
      out[j + 1] = toSrgb(1 - Math.exp(-g * 1.15))
      out[j + 2] = toSrgb(1 - Math.exp(-b * 1.15))
      out[j + 3] = 255
    }
  }
  return img
}
