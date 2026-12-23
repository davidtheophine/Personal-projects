/*
 * The timeline's geometry, with no imports (so a script can probe it in Node: scratch/probe.mjs). The 35 pull requests
 * stand on one line in merge order, each centred on it and facing the camera, spaced by their real dates: the gap
 * between two neighbours is their bodies plus a hair, plus KD px for every √day between their merges, so the busy weeks
 * close up into clusters and the quiet stretch (Oct 15 → Nov 26) opens into space without six weeks of dead air.
 * The line recedes a little to the right (THETA: what's still to come further off), so the work reads as a line in
 * space, not a chart. The camera travels along it at the line's height and pushes in, so its picture is a function of
 * two things: which point of the line is at the frame's centre (c, in line px) and the scale there (k).
 */

export const FRAME = { W: 1920, H: 1080 }
/** The lens: perspective distance (px) */
export const P = 2400
/** A phone screen's height on the line (px at k = 1). PR 35, the watchlists window, is at its own 1× (1152 × 752) */
export const HP = 480
/** Between two bodies merged the same day (px) */
const GAP = 22
/** Extra space per √day between two merges (px) */
const KD = 40
/** The line turns this far about the vertical, its far end to the right: the later, the further off, so each screen
    comes out of the distance, grows as it nears the centre and is nearest as it leaves on the left */
export const THETA = (16 * Math.PI) / 180
/** The row's centre line on the frame */
export const LINE_Y = 568

export type Item = { n: number; date: string; w: number; h: number; web?: boolean }
export type Placed = Item & { s: number; bw: number; month: string; first: boolean }

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const DAYS_BEFORE = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]
/** "Sep 15" → its day of the year, and its month */
export function dayOf(date: string) {
  const [m, d] = date.split(" ")
  const i = MONTHS.indexOf(m)
  return { day: DAYS_BEFORE[Math.max(0, i)] + Number(d), month: m }
}
/** A phone's body round its screen, each side (the kit Screen's bezel + metal edge), plus its buttons' reach */
export const bodyOf = (w: number) => w * 0.034 + Math.max(2, w * 0.016)
const reachOf = (w: number) => bodyOf(w) + 0.9 * Math.max(2, w * 0.016)

/** Every screen's place on the line (s: its centre, px from PR 1's), its width with its body, and whether it opens its
    month (the month's name sits under that one) */
export function layout(items: Item[]): Placed[] {
  const out: Placed[] = []
  let s = 0
  items.forEach((it, i) => {
    const bw = it.web ? it.w : it.w + 2 * reachOf(it.w)
    const { day, month } = dayOf(it.date)
    if (i > 0) {
      const prev = out[i - 1]
      s += prev.bw / 2 + bw / 2 + GAP + KD * Math.sqrt(Math.max(0, day - dayOf(prev.date).day))
    }
    out.push({ ...it, s, bw, month, first: i === 0 || month !== out[i - 1].month })
  })
  return out
}

/* --- the camera ---------------------------------------------------------------------------------------------------- */

export type CameraPlan = {
  /** the scene's length (s) */
  end: number
  /** the scale at the centre: k0 at the cut, 1 at the end; its rate in ln eases out from the cut (an exponential of
      time constant tauK) onto a slow push, rc /s, that carries into the cut */
  k0: number
  tauK: number
  rc: number
  /** the travel: on the frame, at full speed out of the cut until u1, then a raised cosine down to rest by u2 */
  u1: number
  u2: number
  /** where it starts: PR 1 this far right of the centre (line px); where it lands: the last screen at the centre */
  start: number
  from: number
  to: number
}

const A_OF = (p: CameraPlan) => (-Math.log(p.k0) - p.rc * p.end) / (1 - Math.exp(-p.end / p.tauK))
export const lnK = (u: number, p: CameraPlan) => Math.log(p.k0) + A_OF(p) * (1 - Math.exp(-Math.max(0, u) / p.tauK)) + p.rc * u
/** The travel's speed on the frame, as a share of its top speed */
const phi = (u: number, p: CameraPlan) => (u <= p.u1 ? 1 : u >= p.u2 ? 0 : 0.5 * (1 + Math.cos((Math.PI * (u - p.u1)) / (p.u2 - p.u1))))

/**
 * The camera at u (s into the scene): the line point at the centre (c) and the scale there (k). The travel is designed
 * on the frame (its speed there is V0·phi), so along the line it is V0·phi / k: fast while the camera is far back,
 * slowing as it comes in. V0 is whatever lands it exactly on `to` by u2 (a table of the integral, built once).
 */
export function cameraOf(p: CameraPlan) {
  const N = 2000
  const acc = new Float64Array(N + 1)
  for (let i = 0; i < N; i++) {
    const um = ((i + 0.5) * p.u2) / N
    acc[i + 1] = acc[i] + (phi(um, p) / Math.exp(lnK(um, p))) * (p.u2 / N)
  }
  const c0 = p.from - p.start
  const C = p.to - c0
  const v0 = C / acc[N]
  const at = (u: number) => {
    if (u <= 0) return c0 + v0 * u / Math.exp(lnK(0, p))
    if (u >= p.u2) return p.to
    const j = (u / p.u2) * N
    const i = Math.floor(j)
    return c0 + v0 * (acc[i] + (acc[Math.min(i + 1, N)] - acc[i]) * (j - i))
  }
  return { at, k: (u: number) => Math.exp(lnK(u, p)), v0 }
}

/** Nearer than this (px) a screen is behind the left edge for good */
const NEAR = 600
/** A point of the line (s) seen from the camera (c, k): its centre on the frame and its scale (px per line px) */
export function project(s: number, c: number, k: number) {
  const ds = s - c
  const z = P / k + ds * Math.sin(THETA)
  // long gone past the left edge, behind the camera: off the frame, counted
  if (z < NEAR) return { x: -1e5, y: LINE_Y, sc: P / NEAR, gone: true }
  const sc = P / z
  return { x: FRAME.W / 2 + ds * Math.cos(THETA) * sc, y: LINE_Y, sc, gone: false }
}

/** A raster scale in steps of `step` in ln (so a box is laid out again only now and then as it changes size), at most
    `max` (where its source runs out) */
export const quant = (k: number, step = 0.04, max = 1) => Math.min(max, Math.exp(Math.round(Math.log(k) / step) * step))
