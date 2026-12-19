// Foil: the figure hot-foil stamped into thick black card, in two foils.
//
//   Silver       polished silver foil
//   Holographic  a rainbow foil: round the lamp's reflection its light is split into the foil hues by the
//                angle (pink, lilac, blue, cyan, mint, deep, as the Look Lab's rays; never orange)
//
// The die presses the salt's footprint into the card (each loose grain a speck of foil of its own), so
// the foil sits a hair below the card, with crisp walls a px or two wide: the far wall faces the lamp
// and catches it, the near one is in shadow. The foil takes the die's relief, a low dome along every
// line from the piles under it, with foil's fine crinkle on top. It's a mirror of a dark studio with
// one softbox high at the top left, seen through a lens a little way off: the silver is dark where it
// faces the room and bright where a facet of its crinkle or a line's dome turns to the lamp, so it
// glitters; the rainbow foil's colour follows the dome and the lens's view (the crinkle only sets how
// brightly each facet shows it), so it sweeps across the lines in bands, with dark between the orders.
import { blur, makeImage, smooth, vnoise } from './fields.js'
import { paperOf } from './ink.js'

const CARD = 0.012 // black card (linear)
const DEG = Math.PI / 180
const LAMP = { az: 128 * DEG, el: 70, radius: 14 } // az from +x (y up the picture); el and radius in degrees
const LENS = 2.6 // the camera's distance, in picture widths
const SILVER = [0.93, 0.95, 0.98]
// the foil hues (linear), round a circle
const HUES = [
  [1, 0.42, 0.72], // pink
  [0.72, 0.52, 1], // lilac
  [0.38, 0.55, 1], // blue
  [0.32, 0.92, 1], // cyan
  [0.55, 1, 0.78], // mint
]
const hueAt = (t) => {
  const u = (((t % 1) + 1) % 1) * HUES.length
  const k = Math.floor(u)
  const f = u - k
  const a = HUES[k]
  const b = HUES[(k + 1) % HUES.length]
  const w = f * f * (3 - 2 * f)
  return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w]
}

const toSrgb = (v) => {
  const x = Math.max(0, Math.min(1, v))
  return 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)
}

export const silverFoil = (F, opts) => foil(F, false, opts)
export const holoFoil = (F, opts) => foil(F, true, opts)

function foil(F, holo, opts = {}) {
  const o = { el: LAMP.el, radius: LAMP.radius, fill: 0.05, crinkle: 0.38, grain: 1.1, dome: 0.3, bands: 3.6, wander: 0.25, color: 1.2, deep: 2, orders: 1.7, gap: 0.2, ...opts }
  const { W, H, n, px, cover, powder } = F
  const pile = F.pile()
  const { tooth } = paperOf(F)
  const salt = blur(cover, W, H, Math.max(1, Math.round(0.8 * px)))
  const a0 = new Float32Array(n)
  for (let i = 0; i < n; i++) a0[i] = smooth(0.3, 0.55, salt[i] + 0.4 * powder[i])
  // the impression's depth (the walls), and the die's relief under the foil
  const dent = blur(a0, W, H, Math.max(1, Math.round(1.2 * px)))
  const dome = blur(pile, W, H, Math.max(1, Math.round(2.5 * px)))
  // the foil's crinkle: fine facets, each tilted its own way, so it glitters where the lamp's reflection
  // crosses it; and (on the rainbow foil) the grating's own patches, each splitting the light its own way
  const crinkle = new Float32Array(n)
  const patch = new Float32Array(n)
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      crinkle[i] = vnoise(x / (o.grain * px), y / (o.grain * px), 51) + 0.5 * vnoise(x / (2.6 * px), y / (2.6 * px), 52)
      if (holo) patch[i] = vnoise(x / (90 * px), y / (90 * px), 54)
    }
  }
  const lampAz = LAMP.az
  const el = o.el * DEG
  const L = [Math.cos(el) * Math.cos(lampAz), Math.cos(el) * Math.sin(lampAz), Math.sin(el)]
  const cosIn = Math.cos(o.radius * DEG)
  const cosOut = Math.cos((o.radius + 2.5) * DEG)
  const lens = LENS * W
  const img = makeImage(W, H)
  const out = img.data
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      const xl = x > 0 ? i - 1 : i
      const xr = x < W - 1 ? i + 1 : i
      const yu = y > 0 ? i - W : i
      const yd = y < H - 1 ? i + W : i
      const sx = xr - xl || 1
      const sy = (yd - yu) / W || 1
      // the card, and the impression's walls: lit where the wall faces the lamp (its far side)
      const wx = -(dent[xr] - dent[xl]) / sx
      const wy = (dent[yd] - dent[yu]) / sy // y up the picture
      const wall = (wx * L[0] + wy * L[1]) * 3.2 * px
      const card = CARD * (0.82 + 0.36 * tooth[i]) * (1 + Math.max(-0.7, Math.min(4, wall)))
      const a = a0[i]
      let r = card
      let g = card
      let b = card
      if (a > 0) {
        // the foil's surface: the die's dome, and the crinkle (x right, y up, z out of the card)
        const crx = ((crinkle[xr] - crinkle[xl]) / sx) * o.crinkle
        const cry = (-(crinkle[yd] - crinkle[yu]) / sy) * o.crinkle
        const gx = (o.dome * (dome[xr] - dome[xl])) / sx + crx
        const gy = (-o.dome * (dome[yd] - dome[yu])) / sy + cry
        const inv = 1 / Math.hypot(gx, gy, 1)
        const nx = -gx * inv
        const ny = -gy * inv
        const nz = inv
        // the lens looks down at this point from a little way off: the view reflected
        const vx = (x + 0.5 - W / 2) / lens
        const vy = -(y + 0.5 - H / 2) / lens
        const vl = Math.hypot(vx, vy, 1)
        const dx = vx / vl
        const dy = vy / vl
        const dz = -1 / vl
        const k = 2 * (dx * nx + dy * ny + dz * nz)
        const rx = dx - k * nx
        const ry = dy - k * ny
        const rz = dz - k * nz
        const toLamp = Math.max(-1, Math.min(1, rx * L[0] + ry * L[1] + rz * L[2]))
        const box = smooth(cosOut, cosIn, toLamp) // the lamp itself, its edge crisp
        // the dark studio round it: a dim diffuser overhead, a little brighter toward the lamp
        const room = 0.012 + o.fill * smooth(Math.cos(50 * DEG), Math.cos(10 * DEG), rz) + 0.08 * smooth(Math.cos(40 * DEG), 1, toLamp) ** 3
        if (holo) {
          // the grating splits the lamp into its hues by the angle: the hue follows the foil's broad shape
          // (the die's dome, not the crinkle), so the colour sweeps across the sheet in bands; the crinkle
          // only sets how brightly each facet shows it, and the facets that face the lamp flash white
          const ux = (o.dome * (dome[xr] - dome[xl])) / sx
          const uy = (-o.dome * (dome[yd] - dome[yu])) / sy
          const ui = 1 / Math.hypot(ux, uy, 1)
          const mx = -ux * ui
          const my = -uy * ui
          const mz = ui
          const q = 2 * (dx * mx + dy * my + dz * mz)
          const sxr = dx - q * mx
          const syr = dy - q * my
          const szr = dz - q * mz
          const offS = Math.acos(Math.max(-1, Math.min(1, sxr * L[0] + syr * L[1] + szr * L[2])))
          const ring = smooth(2 * DEG, 7 * DEG, offS) * (1 - smooth(34 * DEG, 60 * DEG, offS))
          const phase = o.bands * ((sxr - L[0]) * 0.8 + (syr - L[1]) * 0.6) + o.wander * patch[i]
          const h0 = hueAt(phase)
          // deep (the hues squared, as the Look Lab's rays), and banded: the orders the grating throws to the
          // lens come and go, so the colour lies in bright bands with dark between
          const hue = [h0[0] ** o.deep, h0[1] ** o.deep, h0[2] ** o.deep]
          const order = (0.5 + 0.5 * Math.cos(2 * Math.PI * (o.orders * phase + 0.3))) ** 1.5
          const sheen = o.color * ring * (o.gap + (1 - o.gap) * order) * (0.55 + 0.9 * smooth(Math.cos(40 * DEG), Math.cos(8 * DEG), toLamp))
          const glint = 4 * smooth(Math.cos(5 * DEG), Math.cos(1.5 * DEG), toLamp)
          r = room + sheen * hue[0] + glint
          g = room + sheen * hue[1] + glint
          b = room + sheen * hue[2] + glint
        } else {
          const lit = room + 6 * box
          r = lit * SILVER[0]
          g = lit * SILVER[1]
          b = lit * SILVER[2]
        }
        r = card * (1 - a) + 0.9 * r * a
        g = card * (1 - a) + 0.9 * g * a
        b = card * (1 - a) + 0.9 * b * a
      }
      const j = i * 4
      out[j] = toSrgb(1 - Math.exp(-r * 1.1))
      out[j + 1] = toSrgb(1 - Math.exp(-g * 1.1))
      out[j + 2] = toSrgb(1 - Math.exp(-b * 1.1))
      out[j + 3] = 255
    }
  }
  return img
}
