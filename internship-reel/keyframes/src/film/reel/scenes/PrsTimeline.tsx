import type { ReactNode } from "react"
import { clamp, easeOut, seg } from "../../kit"
import { GROUND_POOL, PR_TILES, STATUS_BAR } from "../data"
import type { PrTile } from "../data"
import { Browser, display, H, Screen, Still, W, Words } from "../kit"
import { centre, cue, endOf, LABEL, LINE, LIT, LIT_QUIET, piece, released, T } from "../shared"
import type { Scene } from "../shared"
import { useDecodedAhead } from "./prs-timeline/ahead"
import { cameraOf, HP, layout, LINE_Y, project, quant } from "./prs-timeline/line"
import type { Item } from "./prs-timeline/line"

/*
 * C (timeline): 35 pull requests, shipped. Six months on one line. Out of Mint's tokens window, still pulling back, a
 * hard cut to the 35 standing in a row in merge order on a dark ground, spaced by their real dates (the busy weeks
 * close up, the quiet stretch before November opens out), the line receding a little to the right, what's still to
 * come further off. The camera is already racing along it, out of June: the screens come out of the distance and stream
 * left, the count stepping as each one passes the centre, the month names passing under them, as the camera comes in
 * closer. It slows through October, crosses the quiet stretch, and eases out onto the last one at the centre as the
 * count lands on 35: PR 35 is the watchlists window itself, big and still pushing in (1× at the cut) when the
 * watchlists scene cuts to the same page close.
 *
 * Nothing here plays video: every screen is a still, decoded ahead in the warm-up, all mounted for the whole scene in
 * one fixed order (the earlier, the nearer, the higher; the window above all), each phone laid out at about its size
 * on screen (zoom, in steps) and moved by a transform, the window laid out at exactly its size: no seeks, no late
 * decodes, no order flips, no layer the GPU stretches soft.
 */
const t0 = T.prs
const END = endOf("prs")
const LEN = END - t0 // 3.8 s
const at = (u: number) => t0 + u

const GROUND = GROUND_POOL.find((g) => g.id === "deep-teal") ?? GROUND_POOL[0]
/** PR 33 (the design agent harness) is a web page: it stands in a browser window, not a phone */
const WEB = new Set([33])
const PICK = 35
/** The window PR 35 is: the kit Browser at 1152 × 752, the watchlists page (as its scene first shows it) under its bar */
const WIN = { w: 1152, h: 752 }
const WIN_BAR = Math.round(WIN.w * 0.028)
const WIN_STILL = "prs/watch-window-r9.png" // 1152 × 720, the page under the bar at 1× (never drawn bigger)

/** Each screen's own top colour (measured, the orb's), for the kit's clean status bar */
const TILE_BAR: Record<number, string> = {
  1: "#f3f3f3", 2: "#0b0b0b", 3: "#f0f0f0", 4: "#0b0b0b", 5: "#0c0f0c", 6: "#000000", 7: STATUS_BAR["bar-select"] ?? "#efefef", 8: "#0c0c0c", 9: "#000000",
  10: "#f0f0f0", 11: "#000000", 12: "#0b0b0b", 13: "#acadbc", 14: "#000000", 15: "#dfdfdf", 16: "#000000", 17: "#f5f5f5", 18: "#232323",
  19: "#000000", 20: "#000000", 21: "#f0f0f0", 22: "#0c0f0c", 23: "#bcbcbc", 24: "#080909", 25: "#f3f3f3", 26: "#c5c5c5", 27: "#f3f3f3",
  28: "#bcbcbc", 29: "#cee5d3", 30: "#232323", 31: "#f5f5f5", 32: "#f6f6f6", 34: "#c5c5c5",
}

const BY_N = new Map(PR_TILES.map((p) => [p.n, p]))
const tileOf = (n: number): PrTile => BY_N.get(n) ?? { n, date: "", title: "", tile: "", w: 290, h: 600 }

/** The line: PR 1 … 35 in date order, each a phone screen HP tall at its own aspect, PR 33 a browser, PR 35 the window */
const ITEMS: Item[] = (PR_TILES.length ? PR_TILES : Array.from({ length: 35 }, (_, i) => tileOf(i + 1)))
  .slice()
  .sort((a, b) => a.n - b.n)
  .map((p) => (p.n === PICK ? { n: p.n, date: p.date || "Nov 30", w: WIN.w, h: WIN.h, web: true } : { n: p.n, date: p.date || "Jun 8", w: (HP * p.w) / p.h, h: HP, web: WEB.has(p.n) }))
const LINE_ = layout(ITEMS)
const LAST = LINE_[LINE_.length - 1]

/** The camera: out of the cut at full speed (PR 1 just right of the centre) and pushing in from far back (k0); the
    travel holds its speed on the frame to U1, then eases out onto PR 35 by U2; the push eases onto a slow push that
    carries into the cut, PR 35 at exactly 1× there */
const PLAN = { end: LEN, k0: 0.48, tauK: 0.9, rc: 0.1, u1: 1.5, u2: 2.95, start: 40, from: LINE_[0].s, to: LAST.s }
const CAM = cameraOf(PLAN)

/** The count steps as each screen's centre passes this line, just right of the frame's centre */
const COUNT_X = W / 2 + 20
const placeAt = (u: number) => {
  const c = CAM.at(u)
  const k = CAM.k(u)
  return LINE_.map((it) => ({ it, ...project(it.s, c, k) }))
}
const countAt = (u: number) => placeAt(u).filter((q) => q.x < COUNT_X).length
/** When each screen passes the count's line (s into the scene), found once */
const PASS: Record<number, number> = (() => {
  const out: Record<number, number> = {}
  for (let f = 0; f <= LEN * 240; f++) {
    const u = f / 240
    for (const q of placeAt(u)) if (q.x < COUNT_X && out[q.it.n] === undefined) out[q.it.n] = +u.toFixed(3)
  }
  return out
})()
const LANDS = PASS[PICK] ?? LEN - 0.8

/** The words come in with the race */
const LINE_AT = 0.06

/** The ground, far off behind the line, mirrored: its teal light on the right, where the line comes from, so the empty
    start of the line at the cut is on its calm dark, and at the cut out the light fills the space past the line's end,
    across the window from PR 34. It drifts left a little with the travel and grows a little with the push */
function Ground({ u }: { u: number }) {
  const travel = (CAM.at(u) - CAM.at(0)) / (LAST.s - CAM.at(0))
  const push = Math.log(CAM.k(u) / PLAN.k0) / -Math.log(PLAN.k0)
  const bleed = 90
  return (
    <img
      src={`${import.meta.env.BASE_URL}media/${GROUND?.src ?? "grounds/deep-teal.jpg"}`}
      alt=""
      draggable={false}
      style={{ position: "absolute", left: -bleed, top: -bleed, width: W + 2 * bleed, height: H + 2 * bleed, objectFit: "cover", transform: `translate3d(${(-60 * travel).toFixed(2)}px, 0, 0) scale(${(-(1 + 0.035 * push)).toFixed(5)}, ${(1 + 0.035 * push).toFixed(5)})`, willChange: "transform" }}
    />
  )
}

/** A screen at its size on the line (px at k = 1): in its phone body, or for the web one a browser window */
function Face({ n, w, h, pub }: { n: number; w: number; h: number; pub: boolean }) {
  const p = tileOf(n)
  const veil = pub && p.released === false
  if (WEB.has(n)) {
    return (
      <Browser w={w} h={h} veil={veil} style={{ left: 0, top: 0 }}>
        {p.tile && <Still src={p.tile} w={w} h={h - Math.round(w * 0.028)} fit="cover" focus={[0.5, 0]} />}
      </Browser>
    )
  }
  return (
    <Screen w={w} h={h} dark shadow={false} veil={veil} bar={TILE_BAR[n] ?? false} style={{ left: 0, top: 0 }}>
      {p.tile && <Still src={p.tile} w={w} h={h} />}
    </Screen>
  )
}

/** The kit Browser's shadow, drawn on its own and scaled (a blur reads the same at any size), as Watchlists draws it */
const BROWSER_SHADOW = "0 0 0 1px rgb(0 0 0 / 0.06), 0 1px 2px rgb(0 0 0 / 0.08), 0 30px 60px -20px rgb(0 0 0 / 0.28), 0 80px 140px -50px rgb(0 0 0 / 0.3)"

/**
 * PR 35, the watchlists window, on the line: laid out at exactly its size on screen (zoom, no scale left to a
 * transform, so the page is never resampled: at the cut it is the page at 1×), its shadow one layer, scaled.
 */
function WindowOnLine({ x, sc, pub }: { x: number; sc: number; pub: boolean }) {
  // until it comes over the frame's right edge it waits just past it, laid out once (nothing to lay out every frame)
  const off = x - (WIN.w / 2) * sc > W + 40
  if (off) {
    sc = 0.7
    x = W + 80 + (WIN.w / 2) * sc
  }
  const left = x - (WIN.w / 2) * sc
  const top = LINE_Y - (WIN.h / 2) * sc
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: WIN.w, height: WIN.h, borderRadius: 14, boxShadow: BROWSER_SHADOW, transformOrigin: "0 0", transform: `translate3d(${left.toFixed(2)}px, ${top.toFixed(2)}px, 0) scale(${sc.toFixed(5)})`, zIndex: 199, willChange: "transform", pointerEvents: "none" }} />
      <div style={{ position: "absolute", left, top, width: WIN.w * sc, height: WIN.h * sc, zIndex: 200, pointerEvents: "none" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: WIN.w, height: WIN.h, zoom: sc }}>
          <Browser w={WIN.w} h={WIN.h} veil={pub && !released("watchlists")} style={{ left: 0, top: 0, boxShadow: "none" }}>
            <Still src={WIN_STILL} w={WIN.w} h={WIN.h - WIN_BAR} />
          </Browser>
        </div>
      </div>
    </>
  )
}

/** A phone tile's source is 600 px tall: it may be laid out up to that size */
const TILE_MAX = 600 / HP

/** A box on the line: laid out at k CSS px per line px (k in steps, so it's drawn about its size on screen and laid out
    again only now and then), the rest of its scale and its place a transform */
function OnLine({ x, sc, w, h, z, step, children }: { x: number; sc: number; w: number; h: number; z: number; step: number; children: ReactNode }) {
  // off the frame, laid out again only in coarse steps (on it, about its size on screen)
  const on = x + (w / 2 + 30) * sc > -60 && x - (w / 2 + 30) * sc < W + 60
  const k = quant(sc, on ? step : 0.3, TILE_MAX)
  const left = x - (w / 2) * sc
  const top = LINE_Y - (h / 2) * sc
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: w * k, height: h * k, transformOrigin: "0 0", transform: `translate3d(${left.toFixed(2)}px, ${top.toFixed(2)}px, 0) scale(${(sc / k).toFixed(5)})`, zIndex: z, willChange: "transform", pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: w, height: h, zoom: k }}>{children}</div>
    </div>
  )
}

/** The count, coming into focus with the line's first word (the orb's) */
function Count({ t, at, n }: { t: number; at: number; n: number }) {
  const p = easeOut(seg(t, at, at + 0.5))
  return (
    <span style={{ display: "inline-block", minWidth: "1.12em", textAlign: "right", fontVariantNumeric: "tabular-nums", opacity: clamp(p * 1.4), filter: p < 0.999 ? `blur(${(1 - p) * 10}px)` : undefined, transform: `translateY(${(1 - p) * 0.22}em)` }}>
      {n}
    </span>
  )
}

/** A month's name, small and quiet under the first screen merged in it, at its left edge (there from the cut: "Jun"
    under PR 1 is the first word on screen) */
function Month({ name, x, y }: { name: string; x: number; y: number }) {
  return (
    <div style={{ position: "absolute", left: 0, top: 0, transform: `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`, ...display(LABEL.size, 400, LIT_QUIET), mixBlendMode: "plus-lighter", willChange: "transform", pointerEvents: "none" }}>
      {name}
    </div>
  )
}

/** Every picture the line draws, decoded ahead in the warm-up */
const AHEAD = [GROUND?.src ?? "grounds/deep-teal.jpg", WIN_STILL, ...LINE_.map((it) => tileOf(it.n).tile).filter(Boolean)].map((src) => `${import.meta.env.BASE_URL}media/${src}`)

function Line({ t, pub }: { t: number; pub: boolean }) {
  useDecodedAhead(AHEAD)
  const u = t - t0
  const placed = placeAt(u)
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: "#0b1420" }}>
      <Ground u={u} />
      {placed.map(({ it, x, sc }) =>
        it.n === PICK ? (
          <WindowOnLine key={it.n} x={x} sc={sc} pub={pub} />
        ) : (
          <OnLine key={it.n} x={x} sc={sc} w={it.w} h={it.h} z={100 - it.n} step={0.04}>
            <Face n={it.n} w={it.w} h={it.h} pub={pub} />
          </OnLine>
        ),
      )}
      {placed
        .filter(({ it }) => it.first)
        .map(({ it, x, sc }) => (
          <Month key={it.month} name={it.month} x={x - (it.bw / 2) * sc} y={LINE_Y + (it.h / 2) * sc + 22 * sc + 14} />
        ))}
      <div style={{ ...centre(LINE.top), ...display(LINE.size, 400, LIT), mixBlendMode: "plus-lighter", zIndex: 200 }}>
        <Count t={u} at={LINE_AT} n={countAt(u)} />
        <Words t={u} at={LINE_AT + 0.07} text="pull requests, shipped." lead={["shipped."]} size={LINE.size} ink={LIT} quiet={LIT_QUIET} />
      </div>
    </div>
  )
}

export const PRS_TIMELINE: Scene = {
  id: "prs",
  label: "35 PRs: timeline",
  from: T.prs,
  to: END,
  Render: ({ t, pub }) => <Line t={t} pub={pub} />,
  beats: [
    { id: "r10-prs-timeline-in", t: +at(0.1).toFixed(2), label: "Six months on one line", note: "Out of Mint's window, a hard cut to the 35 standing in a row in merge order, spaced by their dates, the camera already racing along it out of June." },
    { id: "r10-prs-timeline-race", t: +at(1.0).toFixed(2), label: "The busy weeks", note: "August and September stream left in clusters as the camera comes in; the count steps as each passes the centre, the month names pass under them." },
    { id: "r10-prs-timeline-35", t: +at(Math.min(LEN - 0.3, LANDS + 0.25)).toFixed(2), label: "35, shipped", note: "Across the quiet stretch to November; the camera eases out onto PR 35, the watchlists window, at the centre as the count lands on 35, and keeps pushing in." },
  ],
  moves: [
    piece("m-prs-tl-travel", t0, at(PLAN.u2), "Travel along the line", `out of the cut at ${Math.round(CAM.v0)} px/s on the frame (${(CAM.v0 / 60).toFixed(0)} px a frame at 60 Hz), held to ${at(PLAN.u1).toFixed(2)}, then a raised cosine down onto PR 35 at the centre by ${at(PLAN.u2).toFixed(2)}`),
    piece("m-prs-tl-push", t0, END, "Push in", `${PLAN.k0} → 1× at the centre, fastest out of the cut, easing onto ${PLAN.rc}/s in ln scale that carries into the cut`),
  ],
  words: [piece("w-prs-tl", at(LINE_AT), END, "35 pull requests, shipped.", `the count steps as each screen passes the centre, lands on 35 at ${at(LANDS).toFixed(2)} and holds ${(LEN - LANDS).toFixed(2)} s; month names under the row`)],
  footage: [
    piece("f-prs-tl", t0, END, `${PR_TILES.length || 35} PR tiles`, "prs.json stills in phone bodies (PR 33 in a browser), each with its measured status-bar colour, drawn at most about 0.9× their 600 px source"),
    piece("f-prs-tl-window", t0, END, WIN_STILL, "PR 35: the watchlists window, the kit Browser at 1152 × 752, 1× at the cut"),
    piece("f-prs-tl-ground", t0, END, GROUND?.src ?? "grounds/deep-teal.jpg", "deep-teal, mirrored, far off: drifts 60 px left with the travel"),
  ],
  cues: [
    cue("c-prs-tl-in", t0, "cut", "Mint's window cuts to the line, already racing"),
    // the count steps as each PR passes its line: a cue per step, the first keeping the old span's id
    ...Object.entries(PASS)
      .map(([n, u]) => [+n, u] as const)
      .filter(([n]) => n < PICK)
      .sort((a, b) => a[1] - b[1])
      .map(([n, u], i) => cue(i ? `c-prs-tl-pass-${n}` : "c-prs-tl-ticks", at(u), "tick", `PR ${n} passes the centre: the count reads ${n}`)),
    cue("c-prs-tl-35", at(LANDS), "chime", "the count lands on 35 as the watchlists window settles at the centre"),
    cue("c-prs-tl-out", END, "cut", "the window, still pushing in, cuts to the watchlists page close"),
  ],
}
