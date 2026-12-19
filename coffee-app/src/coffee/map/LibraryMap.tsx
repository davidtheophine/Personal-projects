import { HomeIndicator, StatusBar } from "../../round2/kit"
import { COFFEES, IN_MACHINE } from "../data"
import type { Coffee } from "../types"
import { AxisWords, Point, Territories, axisWords, frameOf, litBy } from "./MapView"
import { place, placeLabels, textWidth, toPx, type Box } from "./geo"
import m from "./map.module.css"
import s from "./spec.module.css"

/**
 * The library as the map itself: every coffee he's had, placed and named, on the same reference map the mark is cut
 * from. Two coffees on one spot sit one above the other (a dodge of one point's width), the one in the machine a size up.
 * Each name sits next to its own point; where a point is hemmed in, its name goes a step out on a hairline.
 */

const W = 354
const H = 620
const PAD: [number, number] = [34, 34]
const NAME = { size: 13, line: 16, sub: 12, subLine: 15 }

type Placed = { c: Coffee; x: number; y: number; r: number; ring: number; label: Box; side: string; leader?: [number, number, number, number] }

function layout(): Placed[] {
  const f = frameOf(W, H, PAD)
  const size = (c: Coffee) => (c.id === IN_MACHINE ? { r: 9, ring: 2.5 } : { r: 7, ring: 2 })
  // dodge coffees that share a place: one above the other, centred on the true place (the washed coffees share a
  // line across the map, so the room is up and down)
  const groups = new Map<string, Coffee[]>()
  for (const c of COFFEES) {
    const k = place(c).map((v) => v.toFixed(3)).join(",")
    groups.set(k, [...(groups.get(k) ?? []), c])
  }
  const pts = COFFEES.map((c) => {
    const [x, y] = toPx(f, place(c))
    const g = groups.get(place(c).map((v) => v.toFixed(3)).join(","))!
    const i = g.indexOf(c)
    const step = Math.max(...g.map((q) => size(q).r + size(q).ring)) * 2 + 2
    return { c, x, y: y + (i - (g.length - 1) / 2) * step, ...size(c) }
  })
  const words = axisWords(f).map((w) => w.box)
  const items = pts.map((p) => {
    const two = p.c.id === IN_MACHINE
    const bw = Math.ceil(Math.max(textWidth(p.c.name, NAME.size, 600), two ? textWidth("In the machine", NAME.sub) : 0)) + 2
    const bh = NAME.line + (two ? NAME.subLine : 0)
    return { p: { x: p.x, y: p.y, r: p.r + p.ring }, bw, bh, prefer: (place(p.c)[0] > 0.6 ? "left" : "right") as "left" | "right" }
  })
  const labels = placeLabels(items, words.map((w) => ({ x: w.x - 3, y: w.y - 2, w: w.w + 6, h: w.h + 4 })), { x: 10, y: 8, w: W - 20, h: H - 16 })
  return pts.map((p, i) => ({ ...p, label: labels[i].box, side: labels[i].side, leader: labels[i].leader }))
}

export function LibraryMapScreen() {
  const f = frameOf(W, H, PAD)
  const roasters = new Set(COFFEES.map((c) => c.roaster)).size
  const placed = layout()
  return (
    <div className={s.phone}>
      <StatusBar ink="#000" />
      <div className={s.page}>
        <div className={s.headRow}>
          <div className={s.head}>
            <h1 className={s.title}>Coffees</h1>
            <p className={s.sub}>
              {COFFEES.length} coffees from {roasters} roasters
            </p>
          </div>
          <div className={s.seg} aria-label="Show as">
            <span>Grid</span>
            <span data-on>Map</span>
          </div>
        </div>
        <div className={m.tile} style={{ width: W, height: H, borderRadius: 22, flex: "none" }}>
          <Territories frame={f} lit={litBy(undefined, "point")} gap={3} cell={10} />
          <AxisWords frame={f} lit={litBy(undefined, "point")} />
          <svg className={m.svg} width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden>
            {placed.map((p) => p.leader && <line key={p.c.id} className={s.leader} x1={p.leader[0]} y1={p.leader[1]} x2={p.leader[2]} y2={p.leader[3]} />)}
          </svg>
          {placed.map((p) => (
            <Point key={p.c.id} c={p.c} x={p.x} y={p.y} r={p.r} ring={p.ring} shadow />
          ))}
          {placed.map((p) => (
            <span key={p.c.id} className={s.name} data-side={p.side} style={{ left: p.label.x, top: p.label.y, width: p.label.w }}>
              <b>{p.c.name}</b>
              {p.c.id === IN_MACHINE && <span>In the machine</span>}
            </span>
          ))}
        </div>
      </div>
      <HomeIndicator ink="#000" />
    </div>
  )
}
