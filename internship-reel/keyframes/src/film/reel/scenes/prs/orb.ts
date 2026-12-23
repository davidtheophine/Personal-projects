/*
 * The orb's geometry, with no imports (so a script can probe it in Node). All 35 pull requests sit on the orb's face,
 * in five rows of tangent screens (4, 10, 7, 10, 4) whose phone bodies sit a hair apart, so every one is in view at
 * once and the face reads as a ball; the camera opens on the one in the middle row (PR 7) at exactly the montage's
 * phone, and pulls back from it. PR 35 is the watchlists window itself, wrapped round the middle row in flat folds; at
 * the end it comes out of the orb to the camera, unbending, as the orb drops away behind it.
 */

export const FRAME = { W: 1920, H: 1080 } // the kit's W and H
export const DEG = Math.PI / 180
export const P = 2400 // the lens: perspective distance (px)
export const HW = 860 // every screen's height on the orb: PHONE.h, so the first one is drawn at scale 1 at the cut
export const RATIO = 0.46 // a screen is RATIO × the orb's radius (to the screens' centres) tall
export const R = HW / RATIO
const GAP = 0.008 // between phone bodies, in R
/** A phone's body round its screen, each side (the kit Screen's bezel + metal edge), in the screen's own units */
export const bodyOf = (w: number) => w * 0.034 + Math.max(2, w * 0.016)
/** The body at the orb's usual screen width (for the rows' spacing) */
const BODY = bodyOf(0.47 * HW)

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const smooth = (a: number, b: number, x: number) => {
  const k = clamp((x - a) / (b - a))
  return k * k * (3 - 2 * k)
}

/** A move's share done at u: its speed rises over aIn (a raised cosine), holds, and falls over aOut. No jolts. */
export function cruise(u: number, u0: number, u1: number, aIn: number, aOut: number) {
  const len = u1 - u0
  const s = clamp(u - u0, 0, len)
  const mid = len - aIn - aOut
  const total = aIn / 2 + mid + aOut / 2
  let d: number
  if (s < aIn) d = s / 2 - (aIn / (2 * Math.PI)) * Math.sin((Math.PI * s) / aIn)
  else if (s < aIn + mid) d = aIn / 2 + (s - aIn)
  else {
    const r = s - aIn - mid
    d = aIn / 2 + mid + r / 2 + (aOut / (2 * Math.PI)) * Math.sin((Math.PI * r) / aOut)
  }
  return d / total
}
/** An amount that starts from rest and goes on at `rate` per s once up to speed (over `a` s) */
export const spinUp = (u: number, rate: number, a: number) => rate * (u < a ? u / 2 - (a / (2 * Math.PI)) * Math.sin((Math.PI * u) / a) : u - a / 2)

export type Slot = { n: number; lat: number; lon: number }

/**
 * The rows, top to bottom, by pull request number. PR 7 (the montage's phone) is third in the middle row and PR 35,
 * the watchlists window, wraps the row right of it: the turn brings the window to the front, so the face the camera
 * ends on is the window with the colourful screens round it (the buying-power circle, the allocation bars, the
 * coloured holdings, the green charts); darks and lights mix along each row.
 */
export const ROWS: number[][] = [
  [26, 24, 33, 10],
  [12, 1, 18, 21, 29, 2, 13, 20, 28, 4],
  [5, 9, 7, 35, 22, 14, 16],
  [17, 8, 31, 30, 3, 25, 6, 15, 11, 27],
  [32, 23, 34, 19],
]
export const FIRST = 7
export const PICK = 35

/** Each screen's place: the rows' latitudes a screen and a gap apart; along a row, screens a gap apart at their
    poleward edge (the tightest), the middle row set so PR 7 is at 0, the others centred on the middle row */
/** folds(n): a screen drawn as that many flat folds round the orb (PR 35's window); body(n): whether it has a phone body */
export function layout(aspect: (n: number) => number, rowsIn: number[][] = ROWS, foldsOf: (n: number) => number = () => 1, body: (n: number) => boolean = () => true): Slot[] {
  const h = HW / R
  const hb = (HW + 2 * BODY) / R
  const half = Math.atan(hb / 2)
  const dlat = 2 * half + GAP
  const mid = (rowsIn.length - 1) / 2
  const rows = rowsIn.map((ns, i) => {
    const f = (mid - i) * dlat
    const rho = Math.cos(f) - (hb / 2) * Math.sin(Math.abs(f))
    const wide = ns.map((n) => {
      const F = foldsOf(n)
      const hw = (aspect(n) * h) / F / 2 + (body(n) ? bodyOf(aspect(n) * HW) / R : 0)
      return F * 2 * Math.atan(hw / rho)
    })
    const gap = GAP / rho
    let at = 0
    const lon = wide.map((w) => {
      const c = at + w / 2
      at += w + gap
      return c
    })
    const span = at - gap
    return { ns, f, lon, span }
  })
  const centre = rows[mid]
  const shift = centre.lon[centre.ns.indexOf(FIRST)]
  const middle = centre.span / 2 - shift // the face's middle, from PR 7
  const out: Slot[] = []
  rows.forEach((r) => {
    const off = r === centre ? -shift : middle - r.span / 2
    r.ns.forEach((n, k) => out.push({ n, lat: r.f / DEG, lon: (r.lon[k] + off) / DEG }))
  })
  return out
}
/** The face's middle, in degrees of longitude from PR 7 */
export const middleOf = (slots: Slot[]) => {
  const row = slots.filter((s) => s.lat === 0)
  return (Math.min(...row.map((s) => s.lon)) + Math.max(...row.map((s) => s.lon))) / 2
}

export type Camera = { L: number; spin: number; tilt: number; dx: number; dy: number }
export type CameraPlan = {
  lnRate: number
  back: number
  until: number
  aIn: number
  aOut: number
  spin: number
  spinA: number
  tilt: number
  dy: number
  /** the end: from e0 the orb drops away (ln distance +recede) and settles to (dxEnd, dyEnd), centred behind the window */
  e0: number
  recede: number
  dxEnd: number
  dyEnd: number
  /** a push back in after the pull-back (round 10): `push` in ln distance, a critically damped spring of `omega` from
      rest at `p0`, so it overlaps the pull-back's end (the rate crosses zero, never rests) and is still easing at the cut */
  push?: number
  p0?: number
  omega?: number
  /** when the rise and the settle under the line end (their cruises), past the cut so neither stops in the scene */
  tiltU1?: number
  dyU1?: number
}

/** A critically damped spring from rest at 0 to 1: s ≥ 0 into it */
export const springTo = (s: number, omega: number) => (s <= 0 ? 0 : 1 - (1 + omega * s) * Math.exp(-omega * s))

/**
 * The camera at u (s into the scene). The eye's distance to the first screen's plane starts at P (scale 1: the
 * montage's phone exactly) and grows at −lnRate per s from the first frame on, the montage's pull-back carried on;
 * a cruise that starts from rest adds the big pull-back on top, so the speed only ever rises out of the cut. The turn,
 * the rise and the frame's settle all start from rest too. At e0 the pull-back picks up again (one way, never back)
 * and the orb drops away behind the screen coming out of it.
 */
/** The eye's distance to the first screen's plane, in ln: P/exp(this) is a front screen's scale */
export const lnDistance = (u: number, c: CameraPlan) =>
  Math.log(P) - c.lnRate * u + c.back * cruise(u, 0, c.until, c.aIn, c.aOut) + c.recede * cruise(u, c.e0, c.e0 + 1.25, 0.5, 0.6) - (c.push ?? 0) * springTo(u - (c.p0 ?? 0), c.omega ?? 1)
export function camera(u: number, c: CameraPlan): Camera {
  const lnD = lnDistance(u, c)
  return {
    L: Math.exp(lnD) + R,
    spin: -spinUp(u, c.spin * DEG, c.spinA), // the face travels left
    tilt: c.tilt * DEG * cruise(u, 0, c.tiltU1 ?? 5.5, 1.4, 2.8), // the camera rises: the top rows turn toward us
    dx: c.dxEnd * cruise(u, c.e0, c.e0 + 1.1, 0.4, 0.6), // behind the window
    dy: c.dy * cruise(u, 0, c.dyU1 ?? 3.6, 1.0, 1.6) + (c.dyEnd - c.dy) * cruise(u, c.e0, c.e0 + 1.1, 0.4, 0.6), // the orb settles under the line, then behind the window
  }
}

type V = [number, number, number]
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const LIGHT: V = (() => {
  const v: V = [-0.45, 0.55, 0.7]
  const l = Math.hypot(...v)
  return [v[0] / l, v[1] / l, v[2] / l]
})()

export type Box = { x0: number; x1: number; y0: number; y1: number }
/** Where a slot's screen is: its CSS matrix (y down, about the frame's centre), how much it faces us, its outline */
/** A raster scale, in 4 % steps (so a box is laid out again only now and then as it changes size) */
export const quant = (k: number) => Math.min(1, Math.exp(Math.round(Math.log(k) / 0.04) * 0.04))
/** raster: draw the box at about its size on screen (k CSS px per unit, k from quant), so it rasterises there and the
    GPU never shrinks a big layer (which shimmers); else at 1 CSS px per unit */
export function place(s: Slot, w: number, h: number, lift: number, cam: Camera, raster = false) {
  const { W, H } = FRAME
  const f = s.lat * DEG
  const l = s.lon * DEG
  const n: V = [Math.cos(f) * Math.sin(l), Math.sin(f), Math.cos(f) * Math.cos(l)]
  const e: V = [Math.cos(l), 0, -Math.sin(l)]
  const N: V = [-Math.sin(f) * Math.sin(l), Math.cos(f), -Math.sin(f) * Math.cos(l)]
  const ca = Math.cos(cam.spin)
  const sa = Math.sin(cam.spin)
  const cb = Math.cos(cam.tilt)
  const sb = Math.sin(cam.tilt)
  const rot = (v: V): V => {
    const x1 = v[0] * ca + v[2] * sa
    const z1 = -v[0] * sa + v[2] * ca
    return [x1, v[1] * cb - z1 * sb, v[1] * sb + z1 * cb]
  }
  const zc = P - cam.L
  const at = (v: V): V => {
    const r = rot(v)
    return [r[0], r[1], r[2] + zc]
  }
  const rr = R + lift
  const c: V = [n[0] * rr, n[1] * rr, n[2] * rr]
  const corner = (sx: number, sy: number): V => at([c[0] + sx * (w / 2) * e[0] + sy * (h / 2) * N[0], c[1] + sx * (w / 2) * e[1] + sy * (h / 2) * N[1], c[2] + sx * (w / 2) * e[2] + sy * (h / 2) * N[2]])
  const e2 = rot(e)
  const N2 = rot(N)
  const n2 = rot(n)
  const p0 = corner(-1, 1)
  const cc = at(c)
  const k = raster ? quant(P / (P - cc[2])) : 1
  const m = [e2[0] / k, -e2[1] / k, e2[2] / k, 0, -N2[0] / k, N2[1] / k, -N2[2] / k, 0, n2[0], -n2[1], n2[2], 0, W / 2 + p0[0], H / 2 - p0[1], p0[2], 1]
  const toEye: V = [-cc[0], -cc[1], P - cc[2]]
  const facing = dot(n2, toEye) / Math.hypot(...toEye)
  const proj = (v: V) => {
    const k = P / (P - v[2])
    return [W / 2 + v[0] * k + cam.dx, H / 2 - v[1] * k + cam.dy]
  }
  const pts = [corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)].map(proj)
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  const box: Box = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
  return { matrix: `matrix3d(${m.map((v) => +v.toFixed(6)).join(",")})`, k, facing, lit: dot(n2, LIGHT), box, depth: cc[2], pts, pose: { c: cc, e: e2, N: N2, n: n2 }, scale: P / (P - cc[2]) }
}

/** The scene's camera: the pull-back cruise ends at 2.9 s with the ball ~740 px tall under the line (the first screen
    ~190 px); lnRate is the cut's, and the turn rate and the end (e0, recede, dxEnd, dyEnd) are set by planFor */
export const PLAN: CameraPlan = { lnRate: -0.03, back: 1.4, until: 2.9, aIn: 0.9, aOut: 1.5, spin: 4, spinA: 1.6, tilt: 3, dy: 76, e0: 99, recede: 0, dxEnd: 0, dyEnd: 76 }

export type Win = { cx: number; cy: number; w: number; h: number }
/** The ball's outline at u (every screen but the picked one) */
export function orbBox(u: number, plan: CameraPlan, slots: Slot[], aspect: (n: number) => number, skip: number) {
  const c = camera(u, plan)
  const b = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 }
  for (const s of slots) {
    if (s.n === skip) continue
    const q = place(s, HW * aspect(s.n), HW, 0, c).box
    b.x0 = Math.min(b.x0, q.x0)
    b.x1 = Math.max(b.x1, q.x1)
    b.y0 = Math.min(b.y0, q.y0)
    b.y1 = Math.max(b.y1, q.y1)
  }
  return b
}
/**
 * The camera for the scene: the turn brings the picked screen to the face's front by e0; from e0 the ball drops away
 * (the least that puts it wholly inside the window, `inset` px in, by `by`, the window then at scale `k`) and settles
 * centred on the window.
 */
export function planFor(o: { lnRate: number; e0: number; slots: Slot[]; aspect: (n: number) => number; pick: number; win: Win; by: number; k: number; inset: number }): CameraPlan {
  const { W, H } = FRAME
  const picked = o.slots.find((s) => s.n === o.pick)!
  const base: CameraPlan = { ...PLAN, lnRate: o.lnRate, spin: picked.lon / (o.e0 - PLAN.spinA / 2), e0: o.e0, dxEnd: o.win.cx - W / 2, dyEnd: o.win.cy - H / 2, recede: 0 }
  const fits = (r: number) => {
    const b = orbBox(o.by, { ...base, recede: r }, o.slots, o.aspect, o.pick)
    const hw = (o.win.w * o.k) / 2 - o.inset
    const hh = (o.win.h * o.k) / 2 - o.inset
    return b.x0 > o.win.cx - hw && b.x1 < o.win.cx + hw && b.y0 > o.win.cy - hh && b.y1 < o.win.cy + hh
  }
  let lo = 0
  let hi = 4
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2
    if (fits(m)) hi = m
    else lo = m
  }
  return { ...base, recede: hi }
}

/**
 * When each screen lands (s into the scene). The first is there at the cut; then two neighbours one at a time; then
 * the rest in a flurry, quick at first and slowing into the last, each one only once its place is wholly in the frame
 * and clear of the line (so none lands half off the frame or under the words).
 */
export function landings(slots: Slot[], aspect: (n: number) => number, plan: CameraPlan, o: { first: number; next: [number, number][]; from: number; to: number; pow: number; top: number; below: number; gap: number; spread: number; step?: number }) {
  const { W, H } = FRAME
  const out: Record<number, number> = { [o.first]: -1 }
  for (const [n, t] of o.next) out[n] = t
  // in view: in the frame (its foot may still be coming in at the bottom) and under the line
  const inView = (s: Slot) => {
    for (let u = 0; u < 4.5; u += 1 / 60) {
      const b = place(s, HW * aspect(s.n), HW, 0, camera(u, plan)).box
      if (b.x0 > 24 && b.x1 < W - 24 && b.y0 > o.top && b.y1 < H + o.below) return u
    }
    return 4.5
  }
  // the ones that come into view together land from the middle out: a little later the further from the first
  const away = (s: Slot) => Math.acos(Math.cos(s.lat * DEG) * Math.cos(s.lon * DEG))
  const rest = slots.filter((s) => out[s.n] === undefined).map((s) => ({ n: s.n, v: inView(s), k: inView(s) + o.spread * away(s) }))
  rest.sort((a, b) => a.k - b.k)
  const t = rest.map((r, i) => Math.max(o.from + (o.to - o.from) * Math.pow(i / (rest.length - 1), o.pow), r.v))
  const step = o.step ?? 1 / 24
  for (let i = 1; i < t.length; i++) t[i] = Math.max(t[i], t[i - 1] + step) // in order, a frame or so apart (the count never skips)
  for (let i = t.length - 2; i >= 0; i--) t[i] = Math.max(t[i], t[i + 1] - o.gap) // no lulls: the early ones wait
  rest.forEach((r, i) => (out[r.n] = t[i]))
  return out
}

/* The screen that comes out of the orb (PICK): its pose blended from where it sat on the orb to facing the camera
   flat (a rotation slerped through quaternions), drawn as a CSS box of any size at scale m */
type Q = [number, number, number, number]
const quatOf = (e: V, N: V, n: V): Q => {
  // the rotation whose columns are e, N, n
  const [m00, m01, m02, m10, m11, m12, m20, m21, m22] = [e[0], N[0], n[0], e[1], N[1], n[1], e[2], N[2], n[2]]
  const tr = m00 + m11 + m22
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2
    return [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, s / 4]
  }
  if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2
    return [s / 4, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]
  }
  if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2
    return [(m01 + m10) / s, s / 4, (m12 + m21) / s, (m02 - m20) / s]
  }
  const s = Math.sqrt(1 + m22 - m00 - m11) * 2
  return [(m02 + m20) / s, (m12 + m21) / s, s / 4, (m10 - m01) / s]
}
const slerpToIdentity = (q: Q, p: number): Q => {
  const id: Q = [0, 0, 0, 1]
  let d = q[3]
  const a = d < 0 ? (q.map((v) => -v) as Q) : q
  d = Math.abs(d)
  if (d > 0.9995) {
    const r = a.map((v, i) => v + (id[i] - v) * p) as Q
    const l = Math.hypot(...r)
    return r.map((v) => v / l) as Q
  }
  const th = Math.acos(d)
  const sa = Math.sin((1 - p) * th) / Math.sin(th)
  const sb = Math.sin(p * th) / Math.sin(th)
  return a.map((v, i) => v * sa + id[i] * sb) as Q
}
const axesOf = ([x, y, z, w]: Q): [V, V, V] => [
  [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
  [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
  [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)],
]
export type Pose = { c: V; e: V; N: V; n: V }
/** A box's frame in camera space: its centre, its axes (right, up, out) and m 3D units per CSS px */
export type Frame3 = Pose & { m: number }
/**
 * The picked thing at progress p: its pose blended from `from` (where it sat on the orb) to flat to the camera with its
 * centre at `to` (camera space; `turned` is how far its turn has got, if that leads), drawn at `scale` frame px per CSS
 * px at its centre's depth.
 */
export function pickFrame(from: Pose, to: V, p: number, scale: number, turned = p): Frame3 {
  const [e, N] = axesOf(slerpToIdentity(quatOf(from.e, from.N, from.n), turned))
  const n: V = [e[1] * N[2] - e[2] * N[1], e[2] * N[0] - e[0] * N[2], e[0] * N[1] - e[1] * N[0]]
  const c: V = [from.c[0] + (to[0] - from.c[0]) * p, from.c[1] + (to[1] - from.c[1]) * p, from.c[2] + (to[2] - from.c[2]) * p]
  return { c, e, N, n, m: (scale * (P - c[2])) / P }
}
/** The CSS matrix of a w × h CSS px box centred on f.c with f's axes (the same frame as place's) */
export function boxMatrix(f: Frame3, w: number, h: number) {
  const { W, H } = FRAME
  const { c, e, N, n, m } = f
  const p0: V = [c[0] - (m * w * e[0]) / 2 + (m * h * N[0]) / 2, c[1] - (m * w * e[1]) / 2 + (m * h * N[1]) / 2, c[2] - (m * w * e[2]) / 2 + (m * h * N[2]) / 2]
  const mat = [m * e[0], -m * e[1], m * e[2], 0, -m * N[0], m * N[1], -m * N[2], 0, n[0], -n[1], n[2], 0, W / 2 + p0[0], H / 2 - p0[1], p0[2], 1]
  return `matrix3d(${mat.map((v) => +v.toFixed(6)).join(",")})`
}
/**
 * A sheet w CSS px wide (f is its middle) bent round an upright axis behind it, curvature kappa per CSS px (0: flat),
 * as F flat folds tangent to that cylinder, so they meet edge to edge at any bend. Each fold: its frame, how much it
 * faces the eye and the light, its depth.
 */
export function folds(f: Frame3, F: number, w: number, kappa: number) {
  const wf = w / F
  const bent = kappa > 1e-12
  const d = bent ? 2 * Math.atan((wf * kappa) / 2) : 0
  return Array.from({ length: F }, (_, k) => {
    const j = k - (F - 1) / 2
    const th = j * d
    const x = bent ? Math.sin(th) / kappa : j * wf
    const z = bent ? (-2 * Math.sin(th / 2) ** 2) / kappa : 0
    const ct = Math.cos(th)
    const st = Math.sin(th)
    const e: V = [f.e[0] * ct - f.n[0] * st, f.e[1] * ct - f.n[1] * st, f.e[2] * ct - f.n[2] * st]
    const n: V = [f.e[0] * st + f.n[0] * ct, f.e[1] * st + f.n[1] * ct, f.e[2] * st + f.n[2] * ct]
    const c: V = [f.c[0] + f.m * (x * f.e[0] + z * f.n[0]), f.c[1] + f.m * (x * f.e[1] + z * f.n[1]), f.c[2] + f.m * (x * f.e[2] + z * f.n[2])]
    const toEye: V = [-c[0], -c[1], P - c[2]]
    return { k, frame: { c, e, N: f.N, n, m: f.m }, facing: dot(n, toEye) / Math.hypot(...toEye), lit: dot(n, LIGHT), depth: c[2] }
  })
}
