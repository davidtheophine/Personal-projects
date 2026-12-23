import type { ReactNode } from "react"
import { Quaternion, Vector3 } from "three"
import { clamp, lerp, seg } from "../../kit"
import { GROUND_POOL, PR_TILES, STATUS_BAR } from "../data"
import { Browser, display, H, Still, Video, W } from "../kit"
import { ShotPhone } from "../shot"
import { cue, endOf, HANDOFF, INK, lengthOf, LINE, media, PHONE, piece, QUIET, released, T, WHITE } from "../shared"
import type { Scene } from "../shared"
import { MontageShot } from "./Montage"
import { COIN_SIZE, Coin3D, LENS, warmCoin } from "./end/Coin3D"
import { coinToss } from "./end/coinMotion"
import type { CoinPose } from "./end/coinMotion"
import { useDecodedAhead } from "./end/ahead"
import { onFrame, onHalfFrame, playingLive } from "./end/live"
import { Phone } from "./end/Phone"
import { primeOnLoad } from "./end/prime"
import { Words } from "./end/Words"

/*
 * G: the end. The work, then him. One continuous shot, one camera, pulling back the whole time.
 *
 * 1. The bookend: a hard cut to the montage's first frame (Pick a colour on the leaf-shadow ground), drawn by the
 *    montage's own MontageShot at the montage's own camera scale, and already pulling back on the cut.
 * 2. The reveal: the work arrives around the phone, every tile at its full size on a ripple outward from it, the rest
 *    already in place when the pull-back brings them in; once the wall covers the frame the ground under it turns
 *    white, on one frame. The phone was one of a wall of everything he made
 *    in the eight months: his interactions along the middle row, all playing; above and below, the screens his pull
 *    requests changed, watchlists on mobile, and his web work in browser windows (no Active Trader: that work is paused).
 * 3. The shape: the wall's edges arrive and it settles into a rectangle on white.
 * 4. The payoff: the wall folds shut. The rows above and below slide under the middle row (opaque, clipped at its
 *    edges, so nothing shows through anything), the strip of fifteen phones gathers to the size of his name, and it
 *    turns into the name, a phone swapped for a letter on each frame, left to right ("David Theophine" is fifteen
 *    characters, the wall fifteen columns). Then the role and the months, then thank you, in one block.
 * 5. The coin: tossed in, it lands on the block and settles. Once it lies still the page and the type fade to black
 *    as the camera eases in on it, and the film ends on the coin alone, on black.
 */

/* The wall, in its own units: at camera scale 1 every phone is the film's one phone, PHONE.w × PHONE.h */
const SH = PHONE.h
const SW = PHONE.w
const GAP = 130
const U = SW + GAP // a column
const V = SH + GAP // a row
const O = SW * 0.034 + Math.max(2, SW * 0.016) // the phone's body beyond its screen (the kit Screen's bezel and edge)
const COLS = 15

/* The timeline */
const T0 = T.end
/** the montage's camera and ground scale at its first frame (Montage.tsx: one steady pull, HANDOFF.lnRate, passing
    PHONE where the montage ends) */
const CAM0 = Math.exp(-HANDOFF.lnRate * (endOf("montage") - T.montage))
const GS0 = Math.exp(-HANDOFF.lnRate * 0.5 * (endOf("montage") - T.montage))
/** the wall arrives around the phone: each tile at its full size, on a frame, on a ripple outward from the phone at
    VEL world px/s (no tile ever grows, so no two phones on screen are ever at two sizes); the rest are in place
    before the pull-back brings them into view */
const BLOOM = { d0: 0.2, vel: 5400 } // the ring in view from the first frame is all in by about T0 + 0.55
const C0 = T0 + 2.2 // the wall folds shut: the outer rows slide under the middle one …
const SLIDE = [C0, C0 + 0.6]
const C1 = C0 + 0.55 // … as the strip gathers to the name's size, landing here
const COND = [C0 + 0.1, C1]
/** one phone becomes one letter on each frame, from just after the strip lands (half a frame in, so a frame never
    lands on the edge of a swap) */
const FRAME = 1 / 30
const swapAt = (i: number) => C1 + 0.02 + (i + 0.5) * FRAME
const AT_SUB = swapAt(14) + 0.03
const AT_THANKS = AT_SUB + 0.18

/* The type: one system. The film's line size for the role and the thanks, the name twice that. */
const NAME = LINE.size * 2
const SUB = LINE.size
const LH = 1.12
const BLOCK = [NAME * LH, 18, SUB * LH, 40, SUB * LH]
const BLOCK_H = BLOCK.reduce((a, b) => a + b, 0)
const BLOCK_TOP = H / 2 - BLOCK_H / 2
const NAME_TEXT = "David Theophine"
const NAME_W = 665 // the name's width at NAME (measured on the frame: 635 px at lockScale 0.955)
/** Each letter's centre (its ink, px from the frame's centre at the lockup's own size; measured on the frame, the
    space halfway between d and T): the strip's phones gather to exactly these, so each letter lands where its phone
    stood. They are as narrow as the name's tightest pair (v, i) allows. */
const LETTER_X = [-303.7, -250.9, -204.4, -171.2, -136.1, -100.6, -65.2, -12.9, 36.7, 89.0, 142.8, 193.5, 228.2, 261.8, 312.0]
const STRIP_PHONE = 0.068 // the strip's phones: 28 px wide, 58 tall, about a letter's height
const STRIP_K = NAME_W / (COLS * U - GAP) // the rows that slide under it gather at the name's width
const STRIP_Y = BLOCK_TOP + NAME * 0.6 // the cap height's middle
/** The coin: tossed in from below once the thanks has landed, a real one (three.js, end/Coin3D): it rises toward the
    camera turning end over end, comes over the top of its arc W up, falls, lands on its trailing edge, hops onto the
    leading one and settles like Euler's disk, rolling round on its rim, flatter and faster, until it lies still. It
    lies on the type in the middle of the block like a coin dropped on a printed page: over the role, across the
    thanks, its rim just over the foot of the name (COIN_TOUCH px of it; the name's baseline in the middle, the foot of
    T, h and e, is NAME_FOOT below its line's top, measured on the frame). Every contact is on a frame of its own. */
const NAME_FOOT = 85.9
const COIN_TOUCH = 8
const FPS = 30
const COIN_TOP = 800 // the top of its arc, px off the page
/** where it lies, page px from the frame's centre (y up) */
const COIN_REST: [number, number] = [0, H / 2 - (BLOCK_TOP + NAME_FOOT - COIN_TOUCH + COIN_SIZE.r)]
const COIN = coinToss({
  tD: Math.round((AT_THANKS + 1.64) * FPS) / FPS, // the first touch, on its frame (42.0)
  air: 1.2,
  hop: 5 / FPS,
  settle: 18 / FPS,
  from: [160, -630],
  rest: COIN_REST,
  zIn: 100,
  zTop: COIN_TOP,
  carry: 20,
  tiltIn: 0.24,
  tiltOut: 0.15,
  spin0: 2 * Math.PI * 4.5,
  spinMax: 2 * Math.PI * 11,
  decay: 1.5,
  ...COIN_SIZE,
})
const coinPose: CoinPose = { p: new Vector3(), q: new Quaternion() }
/** the coin at t, or none before its first frame */
const coinAt = (t: number) => (t < COIN.tIn ? null : COIN.pose(t, coinPose))
const FLIP = { axis: COIN.axis, yaw: COIN.yaw0 }
const COIN_WARM = COIN.pose(COIN.tTop, { p: new Vector3(), q: new Quaternion() })
warmCoin(COIN_WARM, FLIP)
/** the coin drawn off the frame half a second before its first frame, at the frame's size (under the still lockup) */
const coinAhead = (t: number) => (t >= COIN.tIn - 0.5 && t < COIN.tIn ? COIN_WARM : undefined)

type Src = {
  kind: "phone" | "web" | "montage" | "hero"
  /** a montage shot's id (MontageShot) */
  id?: string
  src: string
  w: number
  h: number
  /** a clip's length (s), or none for a still; it loops in [a0, a1] */
  dur?: number
  a0?: number
  a1?: number
  bar: string | false
  light: boolean
  /** a band of the bar's colour over the recording's own wide pill (the montage's PILL_FOOT) */
  band?: boolean
  tone?: string
  /** unreleased: veiled in the public cut */
  secret?: boolean
  /** a still in a browser window: contained on its own page colour */
  page?: string
}
type Tile = Src & { span: number; col: number; row: number; bloom: number }

/* The montage's fourteen shots, drawn by its own MontageShot (its clean takes, bars, bands and tones), each looping
   through its whole clip; the clips' lengths (ffprobe) */
const MONTAGE_DUR: Record<string, number> = {
  "gyro-wallet-green": 1.7,
  "trade-bloom-nvda": 1.8,
  glance: 1.533,
  "word-burst-late": 1.317,
  receipt: 1.9,
  peek: 2.05,
  "swipe-watch-swipe": 1.6,
  "swipe-account": 2.2,
  "swipe-up-sell-long": 1.5,
  "laser-clean3": 2.183,
  "metal-card-clean": 1.8,
  "card-flip": 1.383,
  "ascii-card": 1.583,
  "bar-select": 2.1,
}
const shot = (id: string, a0 = 0, a1?: number): Src => ({ kind: "montage", id, src: `cuts/${id}.mp4`, w: 850, h: 1800, dur: MONTAGE_DUR[id], a0, a1: a1 ?? MONTAGE_DUR[id] - 0.08, bar: false, light: true })
const HERO_SRC: Src = { ...shot("gyro-wallet-green", 0.12), kind: "hero" }
/** the hero's clip has one blank frame (60 fps, 0.567 s: the product card empty as the wallet turns green): step over it */
const offBlank = (x: number) => (x >= 0.555 && x < 0.595 ? 0.595 : x)
/** The wall's big stills, drawn from copies at twice the most they are ever drawn on the frame (Lanczos, so a 4K
    render still draws them below their pixels): the originals (up to 2880 px across) took 7 to 26 ms each to decode
    as their tiles arrived, and the frames waiting on them dropped in a player */
const PROXIED = new Set(["mint-ramps-cool-dark", "mint-ramps-cool", "mint-rename-table", "mint-three-systems", "wl-web-delete", "wl-web-tabs", "wl-mobile-switcher", "wl-mobile-menu", "wl-mobile-discover-dark", "wl-mobile-discover"])
const proxied = (src: string, dur?: number) => {
  const id = src.replace(/^.*\//, "").replace(/\.(png|jpg)$/, "")
  return !dur && PROXIED.has(id) ? `end/wall/${id}.jpg` : src
}
const wl = (id: string, dark = false, a0 = 0): Src | null => {
  const m = media("watchlists", id)
  const dur = lengthOf(m) || undefined
  return m ? { kind: "phone", src: proxied(m.src, dur), w: m.w, h: m.h, dur, a0, a1: dur ? dur - 0.08 : undefined, bar: STATUS_BAR[id] ?? false, light: !dark, secret: !released("watchlists") } : null
}
const pr = (n: number): Src | null => {
  const p = PR_TILES.find((x) => x.n === n) as ((typeof PR_TILES)[number] & { subject?: string }) | undefined
  return p ? { kind: "phone", src: p.tile, w: p.w, h: p.h, bar: false, light: !/dark/i.test(p.subject ?? ""), secret: p.released === false } : null
}
const web = (k: "watchlists" | "mint", id: string, page?: string, a0 = 0): Src | null => {
  const m = media(k, id)
  const dur = lengthOf(m) || undefined
  return m ? { kind: "web", src: proxied(m.src, dur), w: m.w, h: m.h, dur, a0, a1: dur ? dur - 0.08 : undefined, page, bar: false, light: true, secret: !released(k) } : null
}

/* Five rows of fifteen columns (-7 to 7); the hero, the montage's first shot, at column 0 of row 0. Phones take a
   column, browsers three. Light and dark alternate like a chequerboard (light where row + column is even), no
   browser sits over another, and Discover's orange cube stays off the middle. Every row is whole, so the wall's
   outline is a clean rectangle. */
const ROWS: [number, (Src | null)[]][] = [
  [-2, [web("mint", "mint-three-systems", "#0f0e0d"), pr(7), pr(5), pr(29), web("mint", "mint-ramps-cool", "#f2f1f5"), pr(17), pr(9), wl("wl-mobile-menu-still"), pr(4), wl("wl-mobile-star", false, 0.3), pr(6)]],
  [-1, [pr(10), pr(2), pr(25), web("mint", "mint-ramps-cool-dark", "#0e0d10"), pr(28), pr(12), wl("wl-mobile-switcher"), web("watchlists", "wl-web-create", undefined, 0.4), wl("wl-mobile-menu", false, 0.2), pr(18), pr(13)]],
  [
    0,
    [
      shot("laser-clean3", 0.3), // the clean take: no desktop cursor on Engrave
      wl("wl-mobile-create", false, 0.5),
      shot("swipe-account", 0.5),
      shot("word-burst-late", 0.2),
      shot("peek", 0.4),
      shot("glance", 0.4),
      shot("card-flip", 0.2),
      HERO_SRC,
      shot("receipt", 0.3),
      shot("trade-bloom-nvda", 0.22),
      shot("metal-card-clean", 0.3),
      shot("bar-select", 0.3),
      shot("ascii-card", 0.1),
      shot("swipe-up-sell-long", 0.1, 0.95), // before Sending order turns the screen black under its light bar
      shot("swipe-watch-swipe", 0.3),
    ],
  ],
  [1, [pr(1), web("mint", "mint-gradient-buttons", undefined, 0.3), pr(31), pr(20), pr(3), pr(22), pr(26), pr(24), pr(27), web("watchlists", "wl-web-tabs", "#f2f2f2"), wl("wl-mobile-discover")]],
  [2, [pr(16), pr(23), wl("wl-mobile-discover-dark", true), pr(14), web("watchlists", "wl-web-delete", "#f2f2f2"), pr(21), web("mint", "mint-rename-table", "#181716"), pr(15), pr(30), pr(19), pr(8)]],
]

/*
 * The camera, as speeds in ln(scale), eased between keys with raised cosines (so its position never kinks): it is
 * already pulling back on the cut in, from the montage's own first-frame scale, runs fastest as the wall is
 * revealed, slows as the wall becomes a shape, and keeps drifting back, slower and slower, under the fold and the
 * lockup, until the coin lies still. Then (view, below) it eases in on the coin and comes to rest.
 */
const S_SHAPE = 0.168 // the camera's scale as the wall starts to fold: the whole rectangle in frame, on white
const V_FOLD = 0.32 // its speed then
const V_DRIFT = 0.016 // and its last speed, under the lockup
const ramp = (x: number, L: number, a: number, b: number) => a * x + ((b - a) / 2) * (x - (L / Math.PI) * Math.sin((Math.PI * x) / L))
const keysFor = (m: number): [number, number][] => [
  [T0, 0.7 * m],
  [T0 + 0.8, m],
  [C0, V_FOLD],
  [C1 + 0.5, V_DRIFT],
]
const lnAt = (t: number, keys: [number, number][]) => {
  let d = 0
  for (let i = 0; i < keys.length - 1; i++) {
    const [a, va] = keys[i]
    const [b, vb] = keys[i + 1]
    if (t <= a) break
    d += ramp(Math.min(t, b) - a, b - a, va, vb)
  }
  const [last, vl] = keys[keys.length - 1]
  if (t > last) d += vl * (t - last)
  return Math.log(CAM0) - d
}
const KEYS = (() => {
  // the peak speed that lands the camera on S_SHAPE as the fold begins
  let lo = 0
  let hi = 8
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2
    if (lnAt(C0, keysFor(m)) > Math.log(S_SHAPE)) lo = m
    else hi = m
  }
  return keysFor((lo + hi) / 2)
})()
const PEAK = KEYS[1][1]
const camera = (t: number) => Math.exp(lnAt(t, KEYS))
/** the lockup rides the same camera: its own size at C1, receding with the drift after */
const lockScale = (t: number) => camera(t) / camera(C1)

/*
 * The end: once the coin lies still, the page and the type fade to black together (a raised cosine), and the camera
 * eases in on the coin (one ease-out, out of the drift's own speed), centring it on the frame a touch bigger,
 * and rests there: the coin alone on black for the last second.
 */
const FADE = [T0 + 6.0, T0 + 6.9]
const BLACK = "#000"
const PUSH = [T0 + 6.0, T0 + 6.95]
const PUSH_K = 1.08
const fade = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * seg(t, FADE[0], FADE[1]))
/** rest to rest, its speed peaking a quarter of the way (a critically damped spring's shape, landing in a finite
    time, with no jolt into the hold): x' ∝ u (1 − u)³ */
const easeOut = (u: number) => 1 - (1 - u) ** 4 * (1 + 4 * u)
/** ∫₀ᵘ (1 − easeOut): the drift's speed dying away under it */
const outLag = (u: number) => 1 / 3 - (1 - u) ** 5 + (2 / 3) * (1 - u) ** 6
/** where the coin shows on the frame (px from its top) with the page at scale s, lifted oy (page px): the middle of
    its outline, from its rim's far edge (raised toward the lens, so higher) to its near edge on the page */
const coinY = (s: number, oy: number) => {
  const y = s * COIN_REST[1] + oy
  const R = s * COIN_SIZE.r
  const far = LENS.y + ((y + R - LENS.y) * LENS.dist) / (LENS.dist - 2 * s * COIN_SIZE.h)
  return H / 2 - (far + y - R) / 2
}
/** the lift that shows it at y */
const liftFor = (s: number, y: number) => (coinY(s, 0) - y) / ((LENS.dist / (LENS.dist - 2 * s * COIN_SIZE.h) + 1) / 2)
/** the page's scale and lift: the lockup's, then in on the coin */
const view = (t: number) => {
  if (t <= PUSH[0]) return { s: lockScale(t), dy: 0 }
  const u = seg(t, PUSH[0], PUSH[1])
  const x = easeOut(u)
  const s0 = lockScale(PUSH[0])
  const s = s0 * Math.exp(-V_DRIFT * (PUSH[1] - PUSH[0]) * outLag(u)) * PUSH_K ** x
  return { s, dy: liftFor(s, lerp(coinY(s0, 0), H / 2, x)) }
}

const smooth = (u: number) => u * u * (3 - 2 * u)
/** the strip gathering to the name's size and line (0 → 1) */
const gather = (t: number) => smooth(seg(t, COND[0], COND[1]))
/** a tile's scale: the camera's, then gathering to the strip's phones (which ride the camera's drift) */
const wallScale = (t: number) => Math.exp(lerp(Math.log(camera(t)), Math.log(STRIP_PHONE * lockScale(t)), gather(t)))
const wallDy = (t: number) => gather(t) * (STRIP_Y - H / 2) * lockScale(t)
/** how far (world px) the outer rows have slid in towards the middle: rows ±1 are under it at V, rows ±2 at 2V */
const slid = (t: number) => 2.6 * V * smooth(seg(t, SLIDE[0], SLIDE[1])) // eased towards 2.6 V, so the rows pass under at speed (gone at 2 V), never easing to rest at its edge
const HIDDEN = (() => {
  // the moment the outer rows are all under the middle one
  let t = SLIDE[0]
  while (slid(t) < 2 * V && t < SLIDE[1]) t += 1 / 480
  return t
})()
/** the outer rows' shadows, lifting as they start to slide (else theirs would hang below the middle row, cut at its edge) */
const outerShadow = (t: number) => 1 - smooth(seg(t, SLIDE[0], SLIDE[0] + 0.2))

/** When each tile arrives: the few in view from the first frame (the phone's neighbours) arrive on the ripple out from
    it; every other one is in place just before the pull-back brings it into view, so none ever pops in at the edge */
function bloomOf(cx: number, cy: number, hw: number, hh: number) {
  if (cx === 0 && cy === 0) return -Infinity
  const ripple = T0 + BLOOM.d0 + Math.hypot(cx, cy) / BLOOM.vel
  let seen = C0
  for (let t = T0; t < C0; t += 1 / 240) {
    const c = camera(t)
    if ((Math.abs(cx) - hw) * c < W / 2 && (Math.abs(cy) - hh) * c < H / 2) {
      seen = t
      break
    }
  }
  // in view from the first frame: arrives on the ripple; any other is in place just before the pull-back brings it in
  return seen > T0 + 0.01 ? Math.min(ripple, seen - 0.03) : ripple
}

const WALL: Tile[] = ROWS.flatMap(([row, items]) => {
  let col = -7
  const out: Tile[] = []
  for (const s of items) {
    const span = s?.kind === "web" ? 3 : 1
    if (s) {
      const cx = (col + (span - 1) / 2) * U
      out.push({ ...s, span, col, row, bloom: bloomOf(cx, row * V, (span * U - GAP) / 2 + O + 40, SH / 2 + O + 80) })
    }
    col += span
  }
  return out
})
const HERO_GROUND = GROUND_POOL.find((g) => g.id === "leaf-shadow") ?? GROUND_POOL[0]
/** The ground turns white on one frame (between two frames), two frames after the last tile in view has arrived:
    once the wall covers the frame, so it only ever changes under the wall, in the gaps between its tiles */
const GROUND_OFF = (() => {
  for (let n = Math.ceil(T0 * 30); n < C0 * 30; n++) {
    const t = (n + 0.5) / 30
    const c = camera(t)
    const inView = WALL.filter((m) => {
      const cx = (m.col + (m.span - 1) / 2) * U
      return (Math.abs(cx) - (m.span * U - GAP) / 2 - O) * c < W / 2 && (Math.abs(m.row * V) - SH / 2 - O) * c < H / 2
    })
    if (t > T0 + 0.3 && inView.every((m) => m.bloom <= t - 2 / 30)) return t
  }
  return C0
})()

const wrap = (x: number, a: number, b: number) => a + ((((x - a) % (b - a)) + (b - a)) % (b - a))

function WallTile({ m, t, tv, live, pub }: { m: Tile; t: number; tv: (half: boolean, from?: number) => number; live: boolean; pub: boolean }): ReactNode {
  const G = wallScale(t)
  // Playing, a clip's tile is there, hidden, from half a second before it arrives (and while it is just out of frame), parked
  // inside the frame's edge and already showing the frame it will arrive on: when it shows, its video has nothing
  // to load or seek. A clip that loaded or seeked on the frame it first showed held the whole page until that frame
  // came (40 to 70 ms in a player). Not the first few, on the ripple from the phone: set up that early they would
  // all load in the scene's warm-up, under the last of the one before (a dropped frame there), and they never held
  // the page. Seeked, the tile is drawn exactly as before (from its arrival, only in frame).
  const clip = live && (m.dur !== undefined || m.kind === "hero" || m.kind === "montage")
  const ahead = clip && m.bloom - 0.5 > T0 + 0.2 ? 0.5 : 0
  if (t < m.bloom - ahead) return null
  const early = t < m.bloom
  const park = (out: boolean) => (early || out ? { visibility: "hidden" as const } : {})
  // the middle row's phones turn into the name's letters, one a frame, left to right
  if (m.row === 0 && t >= swapAt(m.col + 7)) return null
  // the outer rows, once they have slid all the way under it
  if (m.row !== 0 && t >= HIDDEN) return null
  const sa = m.row === 0 ? 1 : outerShadow(t)
  const k = G
  const cx = (m.col + (m.span - 1) / 2) * U
  const rowY = m.row * V - Math.sign(m.row) * slid(t)
  const f = gather(t)
  const L = lockScale(t)
  const x = W / 2 + lerp(cx * camera(t), m.row === 0 ? LETTER_X[m.col + 7] * L : cx * STRIP_K * L, f)
  const y = H / 2 + wallDy(t) + rowY * G
  const veil = pub && !!m.secret
  // (the film frame it arrives on; out of step with the rest only once it has been in view a few frames)
  const arrive = Math.ceil(m.bloom * 30 - 1e-6) / 30
  const tc = early ? arrive : tv(t - m.bloom >= 0.1 && ((m.row + m.col) & 1) === 1, arrive)
  const time = m.dur ? (m.kind === "hero" ? offBlank((m.a0 ?? 0) + (tc - T0) * 0.75) : wrap((m.a0 ?? 0) + (tc - T0) * 0.8, 0, m.a1 ?? m.dur - 0.08)) : undefined
  if (m.kind !== "web") {
    const hw = (SW / 2 + O + 60) * k
    const hh = (SH / 2 + O + 120) * k
    const out = x + hw < 0 || x - hw > W || y + hh < 0 || y - hh > H
    if (out && !clip) return null
    const at = { left: 0, top: 0 }
    const px = early || out ? clamp(x, 0, W) : x
    const py = early || out ? clamp(y, 0, H) : y
    return (
      <div style={{ position: "absolute", left: px - SW / 2, top: py - SH / 2, width: SW, height: SH, transform: `scale(${k})`, transformOrigin: "50% 50%", ...park(out) }}>
        {m.kind === "hero" || m.kind === "montage" ? (
          <MontageShot id={m.id ?? "gyro-wallet-green"} time={time ?? 0} style={at} />
        ) : m.row === 0 ? (
          <ShotPhone src={m.src} w={m.w} h={m.h} time={time} dur={m.dur} bar={m.bar} light={m.light} band={m.band} tone={m.tone} veil={veil} style={at} />
        ) : (
          <Phone src={m.src} w={m.w} h={m.h} time={time} dur={m.dur} bar={m.bar} light={m.light} band={m.band} tone={m.tone} veil={veil} style={at} shadow={sa} />
        )}
      </div>
    )
  }
  // a browser window three columns wide, its edges on the phones' bodies
  const bw = (m.span * U - GAP + 2 * O) * k
  const bh = (SH + 2 * O) * k
  const out = x + bw / 2 < -40 || x - bw / 2 > W + 40 || y + bh / 2 < -40 || y - bh / 2 > H + 80
  if (out && !clip) return null
  const left = (early || out ? clamp(x, 0, W) : x) - bw / 2
  const top = (early || out ? clamp(y, 0, H) : y) - bh / 2
  const ch = bh - Math.round(bw * 0.028)
  const sh = (a: number, b: number, c: number) => `0 ${a * k}px ${b * k}px ${c * k}px`
  return (
    <Browser w={bw} h={bh} veil={veil} style={{ left, top, ...park(out), borderRadius: 16 * k, boxShadow: `0 0 0 1px rgb(0 0 0 / 0.06), ${sh(1, 2, 0)} rgb(0 0 0 / ${0.08 * sa}), ${sh(30, 60, -20)} rgb(0 0 0 / ${0.28 * sa}), ${sh(80, 140, -50)} rgb(0 0 0 / ${0.3 * sa})` }}>
      {time !== undefined ? (
        <Video src={m.src} time={time} w={bw} h={ch} dur={m.dur} />
      ) : (
        <div style={{ position: "absolute", inset: 0, background: m.page ?? "#fff" }}>
          <Still src={m.src} w={bw} h={ch} fit="contain" />
        </div>
      )}
    </Browser>
  )
}

/*
 * The wall: the rows above the middle one clipped at its top edge, the rows below at its foot, so as they slide in
 * they pass under it and are cut off at its edge (in the gaps between its phones too): nothing ever shows through
 * anything. The middle row is drawn last, on top.
 */
function Wall({ t, tv, live, pub }: { t: number; tv: (half: boolean, from?: number) => number; live: boolean; pub: boolean }) {
  const G = wallScale(t)
  const mid = H / 2 + wallDy(t)
  const edge = (SH / 2 + O) * G
  const rows = (pick: (r: number) => boolean) => WALL.filter((m) => pick(m.row)).map((m) => <WallTile key={m.src} m={m} t={t} tv={tv} live={live} pub={pub} />)
  return (
    <>
      <div style={{ position: "absolute", inset: 0, clipPath: `inset(0px 0px ${H - (mid - edge)}px 0px)` }}>{rows((r) => r < 0)}</div>
      <div style={{ position: "absolute", inset: 0, clipPath: `inset(${mid + edge}px 0px 0px 0px)` }}>{rows((r) => r > 0)}</div>
      {rows((r) => r === 0)}
    </>
  )
}

/** The montage's ground behind the phone, at the montage's own first-frame scale on the cut in, barely moving (it is
    far behind), until it turns white under the wall. Never smaller than the frame (0.96 with its 40 px bleed). */
function HeroGround({ t }: { t: number }) {
  if (t >= GROUND_OFF || !HERO_GROUND) return null
  const kg = 0.96 + (GS0 - 0.96) * Math.min(1, camera(t) / CAM0)
  return (
    <img
      src={`${import.meta.env.BASE_URL}media/${HERO_GROUND.src}`}
      alt=""
      draggable={false}
      style={{ position: "absolute", left: -40, top: -40, width: W + 80, height: H + 80, objectFit: "cover", transform: `scale(${kg})`, transformOrigin: `${PHONE.cx + 40}px ${PHONE.cy + 40}px` }}
    />
  )
}

/** His name: each letter arrives whole on the frame its phone leaves (no blur, no fade) */
function Name({ t }: { t: number }) {
  return (
    <div style={{ ...display(NAME, 500, INK), mixBlendMode: "multiply" }}>
      {[...NAME_TEXT].map((ch, i) => (
        <span key={i} style={{ visibility: t >= swapAt(i) ? "visible" : "hidden" }}>
          {ch}
        </span>
      ))}
    </div>
  )
}

/* The lockup, on white, in one block laid out whole from the start (nothing moves when a line arrives): his name
   leads; the role and the months, quiet; then thank you, its own beat. It rides the camera's last drift, and its
   move in on the coin as it fades. */
function Lockup({ t }: { t: number }) {
  if (t < swapAt(0) || t >= FADE[1]) return null
  const { s, dy } = view(t)
  const row = (y: number) => ({ position: "absolute" as const, left: 0, right: 0, top: y, display: "flex", justifyContent: "center" })
  return (
    <div style={{ position: "absolute", inset: 0, transform: `translate(0px, ${-dy}px) scale(${s})`, transformOrigin: `${W / 2}px ${H / 2}px` }}>
      <div style={row(BLOCK_TOP)}>
        <Name t={t} />
      </div>
      <div style={row(BLOCK_TOP + BLOCK[0] + BLOCK[1])}>
        <Words t={t} at={AT_SUB} text="Product design. May to December 2026." size={SUB} ink={QUIET} stagger={0.035} />
      </div>
      <div style={row(BLOCK_TOP + BLOCK[0] + BLOCK[1] + BLOCK[2] + BLOCK[3])}>
        <Words t={t} at={AT_THANKS} text="Thank you, Wealthsimple." size={SUB} lead={["Thank", "you,"]} ink={INK} quiet={QUIET} stagger={0.05} />
      </div>
    </div>
  )
}

/** decoded ahead: the ground, on the cut (16 ms at its size). Not the wall's stills: drawn
    smaller than half their size, each is decoded again at that size when its tile arrives, whatever was decoded before */
const AHEAD = [`${import.meta.env.BASE_URL}media/${HERO_GROUND.src}`]

/** `prime`: the first frame drawn once as the page loads (end/prime), not playing and without the coin */
function End({ t, pub, prime = false }: { t: number; pub: boolean; prime?: boolean }) {
  useDecodedAhead(prime ? [] : AHEAD)
  const live = !prime && playingLive(t)
  // the clips' time: live, on the film's 30 fps grid (never before `from`); seeked, exactly t
  const tv = (half: boolean, from = -Infinity) => (live ? Math.max(from, half ? onHalfFrame(t) : onFrame(t)) : t)
  const { s, dy } = view(t)
  const black = fade(t)
  return (
    <div style={{ position: "absolute", inset: 0, background: WHITE, overflow: "hidden" }}>
      <HeroGround t={t} />
      {t < swapAt(14) && <Wall t={t} tv={tv} live={live} pub={pub} />}
      <Lockup t={t} />
      {/* the page and the type fading to black under the coin */}
      {black > 0 && <div style={{ position: "absolute", inset: 0, background: BLACK, opacity: black }} />}
      {!prime && <Coin3D pose={coinAt(t)} L={s} dy={dy} ground={1 - black} flip={FLIP} ahead={coinAhead(t)} />}
    </div>
  )
}
/* The cut's first frame (the ground and the hero phone) drawn once as the player loads, so the GPU has made what it
   needs to draw them before the cut: else, playing from after the montage, the cut held for 50 ms while it did */
primeOnLoad(() => <End t={T0} pub={false} prime />)

export const END: Scene = {
  id: "end",
  label: "Finale",
  from: T.end,
  to: T.length,
  Render: ({ t, pub }) => <End t={t} pub={pub} />,
  beats: [
    { id: "r4-end-wall", t: +(T0 + 1.2).toFixed(2), label: "All of it", note: "From the montage's first frame, already pulling back: the work arrives around the phone, every tile at its full size, and once it covers the frame the ground turns white under it on one frame. A wall of everything he made." },
    { id: "r4-end-fold", t: +(C0 + 0.25).toFixed(2), label: "The wall folds", note: "The wall, a rectangle on white, folds shut: the rows slide under the middle one, clipped at its edges, and the strip of fifteen phones gathers to the size of his name." },
    { id: "r4-end-name", t: +(AT_SUB + 0.2).toFixed(2), label: "David Theophine", note: "The strip turns into his name, a phone swapped for a letter on each frame; then product design, May to December 2026." },
    { id: "r4-end-thanks", t: +(AT_THANKS + 0.5).toFixed(2), label: "Thank you", note: "Thank you, Wealthsimple: its own beat, in the same block." },
    { id: "r4-end-coin", t: +COIN.tS.toFixed(2), label: "The coin", note: "The Wealthsimple coin, a real one: tossed in from below, it rises toward you turning end over end, comes over the top W up, falls and lands on the page, hops once and settles, rolling round on its rim, in the middle of the block, lying on the type and hiding some of it like a coin dropped on a printed page." },
    { id: "r4-end-black", t: +(FADE[1] + 0.5).toFixed(2), label: "The coin on black", note: "Once the coin lies still the page and the type fade to black as the camera eases in on it, centring it a touch bigger; the film ends on the coin alone, on black, lit as it was." },
  ],
  moves: [
    piece("m-end-pull", T0, C0, "Pull back", `scale ${CAM0.toFixed(3)} (the montage's first frame) → ${S_SHAPE}, moving on the cut, fastest (ln ${PEAK.toFixed(2)}/s) at ${(T0 + 0.8).toFixed(2)} s`),
    piece("m-end-bloom", T0 + BLOOM.d0, GROUND_OFF, "The wall arrives", `each tile at full size, on a ripple out from the phone; the ground turns white on one frame at ${GROUND_OFF.toFixed(2)} s, under the wall`),
    piece("m-end-fold", C0, C1, "Fold", "the outer rows slide under the middle one, clipped at its edges; the strip gathers to the name's width"),
    piece("m-end-drift", C1, PUSH[0], "Drift back", `the same camera, slowing to ln ${V_DRIFT}/s`),
    piece("m-end-fade", FADE[0], FADE[1], "Fade to black", "the page and the type fade to black together (a raised cosine), the coin's shadow and caustic with the page; the coin stays, lit as it was"),
    piece("m-end-push", PUSH[0], PUSH[1], "In on the coin", `one ease-out out of the drift's speed (fastest a quarter in): the coin to the frame's centre, ${PUSH_K}× bigger; still from ${PUSH[1].toFixed(2)} s`),
    piece("m-end-hold", PUSH[1], T.length, "The coin on black", "still, alone on black, to the last frame"),
    piece("m-end-coin", COIN.tIn, COIN.tS, "The coin's toss", `in the air ${(COIN.tD - COIN.tIn).toFixed(2)} s, turning ${((COIN.turn * (COIN.tD - COIN.tIn)) / Math.PI).toFixed(1)} half-turns at a steady rate, at the top of its arc (${COIN.tTop.toFixed(2)} s) W up and ${(LENS.dist / (LENS.dist - lockScale(COIN.tTop) * COIN_TOP)).toFixed(2)}× its size on the page; first touch ${COIN.tD.toFixed(2)} s, a hop to the second ${COIN.tB.toFixed(2)} s, settled ${COIN.tS.toFixed(2)} s`),
  ],
  words: [
    piece("w-end-name", swapAt(0), FADE[1], "David Theophine", "a letter a frame, each where its phone was; fading to black from " + FADE[0].toFixed(2) + " s"),
    piece("w-end-role", AT_SUB, FADE[1], "Product design. May to December 2026."),
    piece("w-end-thanks", AT_THANKS, FADE[1], "Thank you, Wealthsimple."),
  ],
  footage: [
    piece("f-end-coin", COIN.tIn, T.length, "The coin", "made in three.js (end/Coin3D): a turned gold body, the serif W of Mint's tier seal on its face, the badge lab's $ (Wealthsimple Sans Display Bold) on its back, a room's reflections and a key light from the upper left; its shadow ray-traced on the page"),
    piece("f-end-hero", T0, swapAt(7), "Pick a colour", "MontageShot gyro-wallet-green, from 0.12 s (the montage's first frame), at 0.75×"),
    piece("f-end-wall", T0 + BLOOM.d0, swapAt(14), "The wall", "14 of the montage's shots (its clean takes: laser-clean3), 30 PR tiles, 7 watchlists phones, 8 browser windows (no Active Trader, no inspector or colour-picker panels)"),
  ],
  cues: [
    cue("c-end-cut", T0, "whoosh", "the cut in: the camera already pulling back"),
    cue("c-end-white", GROUND_OFF, "click", "the ground turns white under the wall, on one frame"),
    piece("c-end-fold", C0, C1, "swipe", "the wall folds shut: the rows slide under the middle one"),
    cue("c-end-shut", C1, "click", "the strip lands at the name's size"),
    piece("c-end-name", swapAt(0), swapAt(14) + FRAME, "type", "a letter a frame, D to e"),
    cue("c-end-role", AT_SUB, "type", "product design, May to December 2026"),
    cue("c-end-thanks", AT_THANKS, "type", "thank you, Wealthsimple"),
    piece("c-end-toss", COIN.tIn, COIN.tD, "whoosh", "the coin's toss: up toward you, turning, and down"),
    cue("c-end-land", COIN.tD, "clink", "the coin's first touch on the page, its trailing edge"),
    cue("c-end-hop", COIN.tB, "clink", "the second touch, smaller: the leading edge, after its hop"),
    piece("c-end-settle", COIN.tB, COIN.tS, "settle", "the coin rolling round on its rim, faster as it flattens, then still"),
    piece("c-end-fade", FADE[0], FADE[1], "fade", "the page and the type fade to black; the camera eases in on the coin"),
    cue("c-end-last", T.length - FRAME, "end", "the last frame: the coin alone on black"),
  ],
}
