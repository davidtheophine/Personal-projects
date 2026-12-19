import { useId } from "react"
import { Spec } from "../../board/Board"
import type { FrameSpec } from "../../directions/types"
import { ATTRIBUTES, COFFEES, ROASTS, coffeeOf, coffeeStops, familyColour, familyOf, meets, roastDepth, roastOf, tone } from "../data"
import type { Coffee, FamilyId } from "../types"
import { Mark } from "./Mark"
import { Radar } from "./Radar"
import { ANGLE, EDGE, SINKS, fillFor, needsEdge } from "./fill"
import { FLOOR, radarPoints, rimPoints, roundedPath } from "./geometry"
import { SIZE, nameAt, shapeOf, tasteOf } from "./Radar"
import y from "./system.module.css"

/**
 * The key: how a coffee becomes the mark, each step drawn at 1× with its spec in Figma's inspector style, then the
 * seven families round the wheel, then the nine coffees as the proof, on white and on black.
 */

const W = 360
const H = 240
const KEY = "geisha"
/** Roast shows best on families that deepen a long way (lemon's deep is gold, on purpose) */
const DEPTH_KEY = "hambela"
const INK = "#111113"
const pc = (n: number) => `${+(n * 100).toFixed(1)}%`

/** A family's ramp as a CSS gradient, sampled along it (the browser blends in sRGB; the samples keep it on the ramp) */
const rampCss = (id: FamilyId, dark?: boolean) => `linear-gradient(90deg, ${[0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1].map((t) => tone(id, t, dark)).join(", ")})`
/** The coffee's one gradient (the palette's stops), laid flat */
const stopsCss = (stops: { at: number; colour: string }[]) => `linear-gradient(90deg, ${stops.map((st) => `${st.colour} ${+(st.at * 100).toFixed(2)}%`).join(", ")})`
/** The families round the wheel, in tasting order (the palette's), so related flavours sit side by side */
const WHEEL: FamilyId[] = ["citrus", "herbal", "roast", "berry", "floral", "cocoa", "fruit"]

/** Measures to shape: the spokes, the floor, the shape's outline and its five points */
function ShapeStep({ c }: { c: Coffee }) {
  // smaller than the hero, so the names with their figures stay inside the column
  const R = 84
  const cx = W / 2
  const cy = 116
  const sp = SIZE.hero
  const values = tasteOf(c)
  const pts = radarPoints(values, cx, cy, R)
  const rim = rimPoints(cx, cy, R)
  return (
    <svg width={W} height={H} className={y.svg}>
      <path d={roundedPath(rim, sp.corner * 1.5)} fill="none" stroke={INK} strokeOpacity={0.1} />
      <path d={roundedPath(rimPoints(cx, cy, R * FLOOR), 1)} fill="none" stroke={INK} strokeOpacity={0.22} />
      {rim.map((p, i) => (
        <line key={i} x1={cx} y1={cy} x2={p[0]} y2={p[1]} stroke={INK} strokeOpacity={0.1} />
      ))}
      <path d={roundedPath(pts, sp.corner)} fill="none" stroke={INK} strokeWidth={1.5} strokeLinejoin="round" />
      {pts.map((p, i) => (
        <circle key={i} cx={p[0]} cy={p[1]} r={3} fill={INK} />
      ))}
      {ATTRIBUTES.map((a, i) => {
        const at = nameAt(i, cx, cy, R)
        return (
          <text key={a.id} className={y.name} x={at.x} y={at.y} textAnchor={at.anchor}>
            {a.name} <tspan className={y.value}>{values[i].toFixed(2)}</tspan>
          </text>
        )
      })}
    </svg>
  )
}

/** Families to colour: the shape filled, Figma's gradient handle across it, the cuts where each family's share ends */
function FillStep({ c }: { c: Coffee }) {
  const R = 86
  const cx = W / 2
  const cy = 98
  const { paths, polys } = shapeOf(c, "spider", cx, cy, R, SIZE.hero)
  const fill = fillFor(c, polys)
  const [fx, fy] = fill.from
  const [tx, ty] = fill.to
  const ux = tx - fx
  const uy = ty - fy
  const len = Math.hypot(ux, uy)
  const n = [-uy / len, ux / len]
  const cuts = fill.bands.slice(0, -1).map((b) => b.to)
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  return (
    <svg width={W} height={H} className={y.svg}>
      <defs>
        <linearGradient id={`f${id}`} gradientUnits="userSpaceOnUse" x1={fx} y1={fy} x2={tx} y2={ty}>
          {fill.stops.map((st, i) => (
            <stop key={i} offset={st.offset} stopColor={st.colour} />
          ))}
        </linearGradient>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="1" y2="0">
          {fill.stops.map((st, i) => (
            <stop key={i} offset={st.offset} stopColor={st.colour} />
          ))}
        </linearGradient>
        <clipPath id={`c${id}`}>
          <path d={paths[0]} />
        </clipPath>
      </defs>
      <path d={roundedPath(rimPoints(cx, cy, R), SIZE.hero.corner * 1.5)} fill="none" stroke={INK} strokeOpacity={0.1} />
      <path d={paths[0]} fill={`url(#f${id})`} />
      <g clipPath={`url(#c${id})`}>
        {cuts.map((t, i) => {
          const px = fx + ux * t
          const py = fy + uy * t
          return <line key={i} x1={px - n[0] * R} y1={py - n[1] * R} x2={px + n[0] * R} y2={py + n[1] * R} stroke={INK} strokeOpacity={0.4} strokeDasharray="2 2" />
        })}
      </g>
      {/* the gradient's handle, as Figma draws it */}
      <line x1={fx} y1={fy} x2={tx} y2={ty} stroke={INK} strokeOpacity={0.55} />
      {[fill.from, fill.to].map(([x, yy], i) => (
        <circle key={i} cx={x} cy={yy} r={3.5} fill="#fff" stroke={INK} strokeWidth={1.25} />
      ))}
      {/* the stops, laid flat */}
      <rect x={30} y={H - 34} width={W - 60} height={10} rx={5} fill={`url(#s${id})`} />
      {cuts.map((t, i) => (
        <line key={i} x1={30 + (W - 60) * t} y1={H - 38} x2={30 + (W - 60) * t} y2={H - 20} stroke={INK} strokeOpacity={0.5} />
      ))}
    </svg>
  )
}

/** Roast to depth: the same shape at the five roasts, on white and on black */
function DepthStep({ c }: { c: Coffee }) {
  return (
    <div className={y.depth}>
      {[false, true].map((dark) => (
        <div key={String(dark)} className={y.depthRow} data-dark={dark || undefined}>
          {ROASTS.map((r) => (
            <div key={r.id} className={y.depthCell}>
              <Radar coffee={{ ...c, roast: r.id }} size="row" w={68} h={64} dark={dark} frame="always" still />
              <span>{r.name}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

/** The nine coffees, small, in a row */
function Nine({ dark }: { dark?: boolean }) {
  return (
    <div className={y.nine} data-dark={dark || undefined}>
      {COFFEES.map((k) => (
        <div key={k.id} className={y.nineCell}>
          <Mark coffee={k} size="card" w={120} h={96} dark={dark} still />
          <i className={y.strip} style={{ background: stopsCss(coffeeStops(k, dark)) }} />
          <span className={y.nineName}>{k.name}</span>
          <span className={y.nineRoast}>{roastOf(k.roast).name}</span>
        </div>
      ))}
    </div>
  )
}

function SystemFrame() {
  const c = coffeeOf(KEY)
  const fill = fillFor(c, shapeOf(c, "spider", 0, 0, 100, SIZE.hero).polys)
  const depths = ROASTS.map((r) => Math.round(roastDepth(r.id) * 100)).join(" · ")
  const throughWhite = fill.bands.slice(0, -1).flatMap((b, i) => (meets(b.family, fill.bands[i + 1].family) === "white" ? [`${familyOf(b.family).name.toLowerCase()} and ${familyOf(fill.bands[i + 1].family).name.toLowerCase()}`] : []))
  const edged = COFFEES.filter((k) => needsEdge(k, true)).map((k) => k.name)
  return (
    <div className={y.system}>
      <div className={y.steps}>
        <div className={y.step}>
          <ShapeStep c={c} />
          <Spec>
            <span className="bd-spec-title">Measures → shape</span>
            <span>5 spokes, 72° apart, clockwise from Acidity</span>
            <span>
              reach {pc(FLOOR)} + {pc(1 - FLOOR)} × the measure (the inner ring is 0)
            </span>
            <span className="bd-spec-figma">
              Vector, 5 points · corner radius {SIZE.hero.corner} · {SIZE.card.corner} · {SIZE.row.corner}
            </span>
          </Spec>
        </div>
        <div className={y.step}>
          <FillStep c={c} />
          <Spec>
            <span className="bd-spec-title">Families → colour</span>
            {fill.bands.map((b) => (
              <span key={b.family} className={y.band}>
                <i style={{ background: familyColour(b.family) }} />
                {familyOf(b.family).name} {Math.round(b.share * 100)}%
              </span>
            ))}
            <span>the coffee&rsquo;s one gradient, lightest to deepest, as in every form</span>
            <span>its stops moved so each family fills its share of the area</span>
            {throughWhite.length > 0 && <span>far apart on the wheel, {throughWhite.join(", ")} meet through white</span>}
            <span className="bd-spec-figma">
              Linear {ANGLE}° · {fill.stops.length} stops, the palette&rsquo;s, on the cuts
            </span>
          </Spec>
        </div>
        <div className={y.step}>
          <DepthStep c={coffeeOf(DEPTH_KEY)} />
          <Spec>
            <span className="bd-spec-title">Roast → depth</span>
            <span>{coffeeOf(DEPTH_KEY).name} at the five roasts</span>
            <span>the whole gradient sits deeper on its ramps: {depths}</span>
            <span>(0 pale, 50 the colour, 100 deep)</span>
            <span>on black, the dark ramps</span>
          </Spec>
        </div>
      </div>

      <div className={y.block}>
        <div className={y.families}>
          {WHEEL.map((id) => {
            const fam = familyOf(id)
            return (
              <div key={id} className={y.family}>
                <i className={y.ramp} style={{ background: rampCss(id) }} />
                <span className={y.ruler}>
                  {fam.ramp.map((h, i) => (
                    <span key={i}>{h.slice(1)}</span>
                  ))}
                </span>
                <span className={y.famName}>{fam.name}</span>
              </div>
            )
          })}
        </div>
        <Spec>
          <span className="bd-spec-title">The seven families, round the wheel</span>
          <span>each a ramp, pale → colour → deep, its hue turning as it deepens</span>
          <span>a coffee&rsquo;s gradient runs its own families, the lightest first</span>
          <span className="bd-spec-figma">Colour variables family/&lt;name&gt;/pale · colour · deep, modes Light and Dark</span>
        </Spec>
      </div>

      <div className={y.block}>
        <Nine />
        <Spec>
          <span className="bd-spec-title">The nine</span>
          <span>at 120 × 96, the card&rsquo;s drawing, the coffee&rsquo;s gradient laid flat beneath</span>
          <span>on black, the dark ramps</span>
          <span>
            a shape over {pc(SINKS)} under 3:1 against black gets an edge: {edged.join(", ") || "none"}
          </span>
          <span className="bd-spec-figma">Stroke inside 1 · ink {pc(EDGE)}</span>
        </Spec>
      </div>
      <Nine dark />
    </div>
  )
}

export const systemFrame: FrameSpec = {
  id: "system",
  name: "The system",
  group: "System",
  w: 48 + 3 * W + 2 * 48 + 48,
  h: 1105,
  fill: "#fff",
  render: () => <SystemFrame />,
}

