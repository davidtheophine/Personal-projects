import type { ReactNode } from "react"
import { clamp, easeOut, seg } from "../../kit"
import { PR_TILES, STATUS_BAR } from "../data"
import type { PrTile } from "../data"
import { Browser, display, H, Screen, Still, W, Words } from "../kit"
import { cue, centre, endOf, LINE, LIT, LIT_QUIET, PHONE, piece, released, T } from "../shared"
import type { Scene } from "../shared"
import { fitShot } from "../shot"
import { boxMatrix, camera, FIRST, folds, HW, landings, layout, lnDistance, P, PICK, place, PLAN, quant, R, smooth } from "./prs/orb"
import type { CameraPlan, Frame3, Slot } from "./prs/orb"

/*
 * C: 35 pull requests, shipped (the orb, round 10: 3.8 s). Out of Mint's tokens window, still pulling back, the cut
 * lands on one phone at PHONE (PR 7), pulling back the same way, on a sky. The pull-back speeds up at once: the other
 * 34 surface round it onto a ball of screens as it turns, and the count climbs with them; the ball reads whole by
 * 1.4 s. The camera turns about through its rest into a push back in, toward the gap at the ball's front, where PR 35,
 * the watchlists window, lands last: the count's 35. The push carries on, easing but moving, with the window turning
 * into the front centre as the ball turns, big, and the scene cuts out on it, still moving.
 *
 * Nothing here plays video: every screen is a still, and the window a still of the watchlists page. Every screen is
 * mounted for the whole scene and drawn in one fixed order with its depth as its zIndex, rasterised at about its size
 * on screen, its phone body clear of its neighbours' and with no shadow to fall on them: no seeks, no late decodes, no
 * order flips, no GPU-shrunk layers, so nothing flickers when it plays live.
 */
const S0 = T.prs
const END = endOf("prs") - S0 // the scene's length, s
const SKY = "grounds/prs-sky.jpg"
const WEB = new Set([33])

/** Each screen's own top colour (the median of its top 3 % at the left and right 6 %), for the kit's clean status bar */
const TILE_BAR: Record<number, string> = {
  1: "#f3f3f3", 2: "#0b0b0b", 3: "#f0f0f0", 4: "#0b0b0b", 5: "#0c0f0c", 6: "#000000", 7: STATUS_BAR["bar-select"] ?? "#efefef", 8: "#0c0c0c", 9: "#000000",
  10: "#f0f0f0", 11: "#000000", 12: "#0b0b0b", 13: "#acadbc", 14: "#000000", 15: "#dfdfdf", 16: "#000000", 17: "#f5f5f5", 18: "#232323",
  19: "#000000", 20: "#000000", 21: "#f0f0f0", 22: "#0c0f0c", 23: "#bcbcbc", 24: "#080909", 25: "#f3f3f3", 26: "#c5c5c5", 27: "#f3f3f3",
  28: "#bcbcbc", 29: "#cee5d3", 30: "#232323", 31: "#f5f5f5", 32: "#f6f6f6", 34: "#c5c5c5",
}
/** PR 7 opens the scene at PHONE, so it shows its full-size screenshot (916 × 1800: 0.48× there), fitted as shot.tsx
    fits a phone (standing on the foot, its status bar under a band of the bar's colour) */
const FIRST_SRC = { src: "prs/07-full.jpg", w: 916, h: 1800 }

const BY_N = new Map(PR_TILES.map((p) => [p.n, p]))
const tileOf = (n: number): PrTile => BY_N.get(n) ?? { n, date: "", title: "", tile: "", w: 290, h: 600 }

/* PR 35, the watchlists window: the kit Browser (its bar round(w × 0.028) px) holding a still of the page, 1152 × 720
   under the bar (scripts/capture-watch-window.mjs), never drawn bigger than that */
const WIN = { w: 1152, h: 720 + Math.round(1152 * 0.028) }
const WIN_BAR = Math.round(WIN.w * 0.028)
const WIN_STILL = "prs/watch-window-r9.png"
const FOLDS = 3
const OVER = 3 // each fold reaches this far (window px) over its neighbours, so no seam shows

/** A screen's width over its height: the first is the film's one phone, PR 35 the window */
const aspect = (n: number) => (n === FIRST ? PHONE.w / PHONE.h : n === PICK ? WIN.w / WIN.h : tileOf(n).w / tileOf(n).h)
const SLOTS = layout(aspect, undefined, (n) => (n === PICK ? FOLDS : 1), (n) => n !== PICK)
const PICKED = SLOTS.find((s) => s.n === PICK)!
const M_BALL = HW / WIN.h // 3D units per window px on the ball

/* The timeline (s into the scene) */
const LINE_AT = 0.5 // the words come with the first neighbour
const LAND_35 = 2.8 // PR 35, the last: the count lands on 35 (END − 1.0) and holds to the cut
const FRONT = 3.55 // the turn has the window at the ball's front centre here, just before the cut

/** The camera: on from Mint's closing pull-back (d ln(scale)/dt −0.03), a cruise that starts from rest takes the ball
    back until it reads whole (the front screens 0.25 × by 1.6 s); a spring from rest from 1.4 s turns that through
    its rest into a push back in (its rate crosses zero at 1.85 s), easing all the way and still pushing at the cut
    (+0.1/s). The ball turns left from rest, the window into the front centre at FRONT; the camera rises 3°; the ball
    sits under the line, its top clear of the words to the cut */
const MINT_OUT = -0.03 // Mint's pull-back as it ends (its RV.b), d ln(scale)/dt
const SPIN_A = 1.2
const PLAN_: CameraPlan = {
  ...PLAN,
  lnRate: MINT_OUT,
  back: 1.45,
  until: 2.1,
  aIn: 0.55,
  aOut: 1.15,
  spin: PICKED.lon / (FRONT - SPIN_A / 2),
  spinA: SPIN_A,
  tilt: 3,
  dy: 115,
  dyEnd: 115,
  tiltU1: 5.5,
  dyU1: 4.6,
  push: 0.6,
  p0: 1.4,
  omega: 0.95,
}
const cam = (u: number) => camera(u, PLAN_)
/** a front screen's scale (frame px per 3D unit) */
const frontScale = (u: number) => P / Math.exp(lnDistance(u, PLAN_))

/** PR 9 lands beside PR 7 first; then the other 32 in a flurry, one a frame at most, by 2.45 s, each once its place is
    in the frame under the line; PR 35 last, into the gap left for it at the front */
const NEXT: [number, number][] = [
  [9, 0.45],
  [PICK, LAND_35],
]
const LAND = landings(SLOTS, aspect, PLAN_, { first: FIRST, next: NEXT, from: 0.62, to: 2.45, pow: 1.25, top: LINE.top + LINE.size * 1.12 + 16, below: 60, gap: 0.07, spread: 0.9, step: 1 / 30 })
const LAST = Math.max(...Object.values(LAND))
const countAt = (u: number) => SLOTS.filter((s) => LAND[s.n] <= u).length

/** The ground: the sky, far behind, moving a fiftieth as much as the ball (1.012 at the cut, 0.982 at the furthest; its
    40 px bleed covers the frame down to 0.958) */
function Ground({ u }: { u: number }) {
  const s = 1.012 * Math.exp(-0.02 * (lnDistance(u, PLAN_) - Math.log(P)))
  return (
    <img
      src={`${import.meta.env.BASE_URL}media/${SKY}`}
      alt=""
      draggable={false}
      style={{ position: "absolute", left: -40, top: -40, width: W + 80, height: H + 80, objectFit: "cover", transform: `scale(${s})`, transformOrigin: `${PHONE.cx + 40}px ${PHONE.cy + 40}px` }}
    />
  )
}

/** A screen's picture at its size on the orb (3D units): in its phone body (no shadow: there is no ground under a
    ball), or for the web one a browser window; dimmed by `shade` as it turns away */
function Face({ p, w, h, shade, pub }: { p: PrTile; w: number; h: number; shade: number; pub: boolean }) {
  const veil = pub && p.released === false
  const web = WEB.has(p.n)
  const o = web ? 0 : w * 0.034 + Math.max(2, w * 0.016)
  const r = web ? 14 : w * 0.14
  let pic: ReactNode
  if (p.n === FIRST) {
    const f = fitShot(FIRST_SRC.w, FIRST_SRC.h)
    const bar = TILE_BAR[FIRST]
    const solid = f.top + (52 / 393) * f.vw
    const end = f.top + (58 / 393) * f.vw
    pic = (
      <Screen w={w} h={h} dark={false} shadow={false} veil={veil} bar={bar} style={{ left: 0, top: 0 }}>
        <Still src={FIRST_SRC.src} w={f.vw} h={f.vh} style={{ left: f.left, top: f.top, right: "auto", bottom: "auto" }} />
        <div style={{ position: "absolute", left: 0, top: 0, width: w, height: end, background: `linear-gradient(${bar} ${Math.max(0, solid)}px, ${bar}00 ${end}px)` }} />
      </Screen>
    )
  } else if (web) {
    pic = (
      <Browser w={w} h={h} veil={veil} style={{ left: 0, top: 0 }}>
        {p.tile && <Still src={p.tile} w={w} h={h - Math.round(w * 0.028)} fit="cover" focus={[0.5, 0]} />}
      </Browser>
    )
  } else {
    pic = (
      <Screen w={w} h={h} dark shadow={false} veil={veil} bar={TILE_BAR[p.n] ?? false} style={{ left: 0, top: 0 }}>
        {p.tile && <Still src={p.tile} w={w} h={h} />}
      </Screen>
    )
  }
  return (
    <>
      {pic}
      {shade > 0.002 && <div style={{ position: "absolute", left: -o, top: -o, width: w + 2 * o, height: h + 2 * o, borderRadius: r + o, background: "#000", opacity: shade }} />}
    </>
  )
}

/** A box in 3D drawn at k CSS px per unit: laid out at w × h units and zoomed by k, so it rasterises at its size on
    screen (the matrix is k's: its axes 1/k long) */
function Box({ w, h, k, matrix, alpha = 1, z, clip = false, children }: { w: number; h: number; k: number; matrix: string; alpha?: number; z: number; clip?: boolean; children: ReactNode }) {
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: w * k, height: h * k, transformOrigin: "0 0", transform: matrix, opacity: alpha, zIndex: z, overflow: clip ? "hidden" : undefined, pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: w, height: h, zoom: k }}>{children}</div>
    </div>
  )
}

/** The watchlists window (a still of the page under the kit's browser bar), dimmed by shade */
function Window({ pub, shade = 0 }: { pub: boolean; shade?: number }) {
  return (
    <>
      <Browser w={WIN.w} h={WIN.h} veil={pub && !released("watchlists")} style={{ left: 0, top: 0 }}>
        <Still src={WIN_STILL} w={WIN.w} h={WIN.h - WIN_BAR} />
      </Browser>
      {shade > 0.002 && <div style={{ position: "absolute", left: 0, top: 0, width: WIN.w, height: WIN.h, borderRadius: 14, background: "#000", opacity: shade }} />}
    </>
  )
}

/** One of the window's folds: its share of the window (OVER px more each side), clipped, its centre on f */
function Fold({ k, kk, f, shade, alpha, z, pub }: { k: number; kk: number; f: Frame3; shade: number; alpha: number; z: number; pub: boolean }) {
  const wf = WIN.w / FOLDS
  const w = wf + 2 * OVER
  return (
    <Box w={w} h={WIN.h} k={kk} matrix={boxMatrix({ ...f, m: f.m / kk }, w * kk, WIN.h * kk)} alpha={alpha} z={z} clip>
      <div style={{ position: "absolute", left: -(k * wf - OVER), top: 0, width: WIN.w, height: WIN.h }}>
        <Window pub={pub} shade={shade} />
      </div>
    </Box>
  )
}

const shadeOf = (facing: number, lit: number) => 0.42 * Math.pow(1 - clamp(facing), 1.5) + 0.12 * (1 - clamp(0.5 + 0.5 * lit))
/** only screens all but edge-on at the limb fade: the ball keeps its round outline */
const fadeOf = (facing: number) => smooth(0, 0.1, facing)
const landOf = (n: number, u: number) => (LAND[n] < 0 ? 1 : easeOut(seg(u, LAND[n], LAND[n] + 0.45)))

/** The count, coming into focus with the line's first word, and going with it */
function Count({ t, at, out, n }: { t: number; at: number; out: number; n: number }) {
  const p = easeOut(seg(t, at, at + 0.5))
  const gone = easeOut(seg(t, out, out + 0.35))
  return (
    <span style={{ display: "inline-block", minWidth: "1.12em", textAlign: "right", fontVariantNumeric: "tabular-nums", opacity: clamp(p * 1.4) * (1 - gone), filter: p < 0.999 ? `blur(${(1 - p) * 10}px)` : undefined, transform: `translateY(${(1 - p) * 0.22}em)` }}>
      {n}
    </span>
  )
}

/** The 34 phones, in one fixed order (the window's folds come after them) */
const PHONES = SLOTS.filter((s) => s.n !== PICK)

function Orb({ t, pub }: { t: number; pub: boolean }) {
  const u = t - S0
  const c = cam(u)
  const shadeIn = smooth(0.05, 1.4, u) // none at the cut: the first phone is clean
  type Item = { key: string; depth: number; el: (z: number) => ReactNode }
  const items: Item[] = PHONES.map((s: Slot) => {
    const p = tileOf(s.n)
    const w = HW * aspect(s.n)
    const a = landOf(s.n, u)
    const q = place(s, w, HW, -(1 - a) * 0.09 * R, c, true) // each surfaces into its place from inside, never past it
    const alpha = clamp(a * 2.2) * fadeOf(q.facing)
    return {
      key: `p${s.n}`,
      depth: q.depth,
      el: (z: number) => (
        <Box key={`p${s.n}`} w={w} h={HW} k={q.k} matrix={q.matrix} alpha={alpha} z={z}>
          <Face p={p} w={w} h={HW} shade={shadeIn * shadeOf(q.facing, q.lit)} pub={pub} />
        </Box>
      ),
    }
  })
  // the window, wrapped round the ball in its folds, surfacing last into the gap at the front
  {
    const a = landOf(PICK, u)
    const lift = -(1 - a) * 0.09 * R
    const q = place(PICKED, HW, HW, lift, c)
    const f: Frame3 = { ...q.pose, m: M_BALL }
    for (const g of folds(f, FOLDS, WIN.w, M_BALL / (R + lift))) {
      const kk = quant((P / (P - g.depth)) * M_BALL)
      const alpha = clamp(a * 2.2) * fadeOf(g.facing)
      items.push({ key: `w${g.k}`, depth: g.depth, el: (z: number) => <Fold key={`w${g.k}`} k={g.k} kk={kk} f={g.frame} shade={shadeIn * shadeOf(g.facing, g.lit)} alpha={alpha} z={z} pub={pub} /> })
    }
  }
  // back to front by depth, as zIndex; the DOM order never changes
  const rank = new Map([...items].sort((a, b) => a.depth - b.depth).map((it, i) => [it.key, i + 1]))
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: "#111" }}>
      <Ground u={u} />
      <div style={{ position: "absolute", inset: 0, transform: c.dx || c.dy ? `translate(${c.dx}px, ${c.dy}px)` : undefined }}>
        <div style={{ position: "absolute", inset: 0, perspective: P, perspectiveOrigin: `${W / 2}px ${H / 2}px` }}>
          {items.map((it) => it.el(rank.get(it.key)!))}
        </div>
      </div>
      {/* the line holds to the cut (the watchlists scene cuts to its own) */}
      <div style={{ ...centre(LINE.top), ...display(LINE.size, 400, LIT), mixBlendMode: "plus-lighter" }}>
        <Count t={u} at={LINE_AT} out={END + 1} n={countAt(u)} />
        <Words t={u} at={LINE_AT + 0.07} text="pull requests, shipped." lead={["shipped."]} size={LINE.size} ink={LIT} quiet={LIT_QUIET} />
      </div>
    </div>
  )
}

const at = (u: number) => S0 + u
/** when the camera's rate crosses zero: the pull-back turns into the push */
const TURN = (() => {
  for (let u = 0.5; u < END; u += 1 / 240) if (lnDistance(u + 1e-3, PLAN_) < lnDistance(u, PLAN_)) return u
  return END
})()
const LEAST = frontScale(TURN)
export const PRS: Scene = {
  id: "prs",
  label: "35 PRs: orb",
  from: T.prs,
  to: endOf("prs"),
  Render: ({ t, pub }) => <Orb t={t} pub={pub} />,
  beats: [
    { id: "r10-prs-orb-open", t: +at(0.1).toFixed(2), label: "One pull request", note: "Out of Mint's window, still pulling back: one phone at PHONE (PR 7), pulling back the same way, on the sky." },
    { id: "r10-prs-orb-land", t: +at(1.3).toFixed(2), label: "They land", note: "The pull-back speeds up at once; the other 34 surface onto the ball as it turns, and the count climbs with them." },
    { id: "r10-prs-orb-35", t: +at(LAST + 0.4).toFixed(2), label: "35, shipped", note: "The push back in has begun; PR 35, the watchlists window, lands last, in the gap at the ball's front: the count lands on 35 and holds." },
    { id: "r10-prs-orb-out", t: +at(END - 0.15).toFixed(2), label: "On the window", note: "Still pushing in, the window turning into the front centre, big, with the colourful screens round it: the cut to watchlists comes on the move." },
  ],
  moves: [
    piece("m-prs-back", at(0), at(TURN), "Pull back", `on from Mint's ${MINT_OUT}/s in ln scale, a cruise from rest on top: the front screens 1 → ${LEAST.toFixed(2)}× by ${at(TURN).toFixed(2)} s`),
    piece("m-prs-push", at(PLAN_.p0 ?? 0), endOf("prs"), "Push in", `a spring from rest (ω ${PLAN_.omega}) through the pull-back's end, never resting: ${LEAST.toFixed(2)} → ${frontScale(END).toFixed(2)}× by the cut, still pushing (+${(lnDistance(END - 0.01, PLAN_) - lnDistance(END, PLAN_)).toFixed(4)} ln a 1/100 s)`),
    piece("m-prs-turn", at(0), endOf("prs"), "Turn + rise", `from rest: the ball turns left (${(PLAN_.spin).toFixed(1)}°/s), the window into its front centre at ${at(FRONT).toFixed(2)} s; the camera rises ${PLAN_.tilt}°`),
  ],
  words: [piece("w-prs", at(LINE_AT), endOf("prs"), "35 pull requests, shipped.", `counts up with the screens to 35 at ${at(LAST).toFixed(2)} s, then holds ${(END - LAST).toFixed(2)} s to the cut`)],
  footage: [
    piece("f-prs-first", S0, endOf("prs"), FIRST_SRC.src, "PR 7's screen at PHONE (0.48× its source)"),
    piece("f-prs", at(NEXT[0][1]), endOf("prs"), `${PR_TILES.length || 35} PR tiles`, "prs.json stills, each with its measured status-bar colour, none drawn above 1.2× its 600 px source"),
    piece("f-prs-window", at(LAND_35), endOf("prs"), WIN_STILL, `the watchlists page (1152 × 720) in the kit's browser, wrapped round the ball in ${FOLDS} folds`),
    piece("f-prs-ground", S0, endOf("prs"), SKY, "the sky (from daisy-sky)"),
  ],
  cues: [
    cue("c-prs-in", S0, "cut", "Mint's window cuts to PR 7's phone on the sky"),
    // the 33 between as one span of ticks (each lands on a frame: LAND), then PR 35's
    piece("c-prs-ticks", at(Math.min(...Object.values(LAND).filter((v) => v >= 0))), at(Math.max(...Object.entries(LAND).filter(([n]) => +n !== PICK).map(([, v]) => v))), "ticks", `${Object.keys(LAND).length - 2} tiles land on the ball, a tick each, the count climbing`),
    cue("c-prs-35", at(LAST), "chime", "PR 35, the watchlists window, lands last: the count lands on 35"),
    cue("c-prs-out", endOf("prs") - 1 / 30, "cut", "the cut to watchlists, on the push"),
  ],
}
