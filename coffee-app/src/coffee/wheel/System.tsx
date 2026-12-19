import type { CSSProperties } from "react"
import { Spec } from "../../board/Board"
import { ATTRIBUTES, COFFEES, ROASTS, coffeeOf, familyColour, familyOf, roastOf } from "../data"
import { ArcText } from "./ArcText"
import { norm, sector } from "./geometry"
import { Mark } from "./Mark"
import { ORDER, SEAM, SLOT, TASTE_ORDER, arcColour, geoFor, hubEdge, neutrals, placeWords, slotCentre, slotsFor, tasteCentre, tasteStrokes } from "./Wheel"
import s from "./system.module.css"

/**
 * The system as a designer's spec frame: the key at 1× (the map every coffee is read on), how a coffee's numbers
 * become its ring, its inner ring and its hub (each unrolled into a strip), then the nine as the proof.
 */

const KEY_W = 354
const KEY_H = 300
const CARD = 124
const GUTTER = 72
/** the parts column: what the nine's width leaves beside the key */
const STRIP = 9 * CARD + 8 * 12 - KEY_W - GUTTER
const hero = () => geoFor("hero", KEY_W, 260)
/** the neutrals on white and on black, from the wheel's one source (ground, ink, OKLab steps) */
const N = neutrals()
const ND = neutrals(true)

/** The map: seven families in their order, named on the arc; the five measures named round the inner ring; the hub */
function Key() {
  const g = hero()
  const cx = KEY_W / 2
  const cy = KEY_H / 2
  const names = placeWords(ORDER.map((id) => ({ a: slotCentre(id), words: [familyOf(id).name] })), g.R + g.textGap, 12, 600)
  const measures = placeWords(TASTE_ORDER.map((id) => ({ a: tasteCentre(id), words: [ATTRIBUTES.find((a) => a.id === id)!.name] })), 43, 10, 400)
  const half = { acidity: 0.5, sweetness: 0.5, body: 0.5, bitterness: 0.5, aroma: 0.5 }
  return (
    <svg width={KEY_W} height={KEY_H} viewBox={`0 0 ${KEY_W} ${KEY_H}`} className={s.svg} role="img" aria-label="The wheel's map: seven families in order, five measures inside, the roast in the hub">
      {ORDER.map((id) => (
        <path key={id} d={sector(cx, cy, g.R - g.band, g.R, slotCentre(id) - SLOT / 2, slotCentre(id) + SLOT / 2, g.gap / 2, g.corner)} fill={familyColour(id)} />
      ))}
      {tasteStrokes(cx, cy, g, half).map((st) => (
        <path key={st.id} d={st.d} fill={N.taste} />
      ))}
      <circle cx={cx} cy={cy} r={g.hub} fill={ROASTS[0].tone} stroke={hubEdge("light")} />
      <text x={cx} y={cy + 3.5} textAnchor="middle" className={s.hubWord}>
        Roast
      </text>
      <ArcText cx={cx} cy={cy} words={names} size={12} fill={N.ink} />
      <ArcText cx={cx} cy={cy} words={measures} size={10} weight={400} fill={N.ink2} />
    </svg>
  )
}

/** The ring unrolled: a coffee's families as shares of one strip from the seam, an absent family a dot in its place */
function WeightStrip({ id }: { id: string }) {
  const c = coffeeOf(id)
  const slots = slotsFor(c, "donut", hero().tick)
  const px = (a: number) => ((a - slots[0].a0) / 360) * STRIP
  const h = 12
  return (
    <div className={s.strip}>
      <svg width={STRIP} height={h} viewBox={`0 0 ${STRIP} ${h}`} className={s.svg}>
        {slots.map((sl) =>
          sl.w > 0 ? (
            <rect key={sl.id} x={px(sl.a0) + 1.5} y={0} width={px(sl.a1) - px(sl.a0) - 3} height={h} rx={2} fill={arcColour(c, sl.id)} />
          ) : (
            <circle key={sl.id} cx={(px(sl.a0) + px(sl.a1)) / 2} cy={h / 2} r={1.75} fill={N.dot} />
          ),
        )}
      </svg>
      <div className={s.stripWords} style={{ width: STRIP }}>
        {slots
          .filter((sl) => sl.w > 0)
          .map((sl) => (
            <span key={sl.id} style={{ left: px(sl.a0) + 1.5 }}>
              <b>{familyOf(sl.id).name}</b> {Math.round(sl.w * 100)}
            </span>
          ))}
      </div>
    </div>
  )
}

/** The inner ring unrolled: five slots, each stroke from a hairline at 0 to its full weight at 1 */
function TasteStrip({ id }: { id: string }) {
  const c = coffeeOf(id)
  const g = hero()
  const slot = STRIP / TASTE_ORDER.length
  const h = 12
  return (
    <div className={s.strip}>
      <svg width={STRIP} height={h} viewBox={`0 0 ${STRIP} ${h}`} className={s.svg}>
        {TASTE_ORDER.map((t, i) => {
          const th = g.taste0 + c.taste[t] * (g.taste1 - g.taste0)
          return <rect key={t} x={i * slot + 1.75} y={h / 2 - th / 2} width={slot - 3.5} height={th} rx={th / 2} fill={N.taste} />
        })}
      </svg>
      <div className={s.stripWords} style={{ width: STRIP }}>
        {TASTE_ORDER.map((t, i) => (
          <span key={t} style={{ left: i * slot + 1.75 }}>
            <b>{ATTRIBUTES.find((a) => a.id === t)!.name}</b> {c.taste[t].toFixed(2).replace(/0$/, "").replace(/^0/, "")}
          </span>
        ))}
      </div>
    </div>
  )
}

/** The hub's five tones, on white and on black */
function Hubs() {
  return (
    <div className={s.hubs}>
      {ROASTS.map((r) => (
        <span key={r.id} className={s.hubCell}>
          <span className={s.hubPair}>
            <svg width={28} height={28} className={s.svg}>
              <circle cx={14} cy={14} r={12} fill={r.tone} stroke={hubEdge(r.id) ?? "none"} />
            </svg>
            <svg width={40} height={40} className={s.dark}>
              <circle cx={20} cy={20} r={12} fill={r.tone} stroke={hubEdge(r.id, true) ?? "none"} />
            </svg>
          </span>
          <b>{r.name}</b>
        </span>
      ))}
    </div>
  )
}

export function SystemFrame() {
  return (
    <div className={s.system} style={{ "--ink": N.ink, "--ink-2": N.ink2, "--ground": N.ground, "--ground-dark": ND.ground } as CSSProperties}>
      <div className={s.top}>
        <figure className={s.part}>
          <Key />
          <Spec>
            <span className="bd-spec-title">One map</span>
            <span>Round the hue wheel, clockwise from {Math.round(norm(SEAM))}°</span>
            <span>Ring r 98 · band 18 · gap 3 · corners 2</span>
            <span>Words Inter Semibold 13 on a path, 8 px out</span>
            <span className="bd-spec-figma">Figma: each arc an Ellipse arc (start, sweep, ratio 0.82), flattened, corners 2</span>
          </Spec>
        </figure>
        <div className={s.parts}>
          <figure className={s.part}>
            <WeightStrip id="geisha" />
            <Spec>
              <span className="bd-spec-title">Families → shares of the ring</span>
              <span>A note counts 45, 33 or 22 by its place in the roaster's list; each arc's colour is its place on the coffee's gradient, as deep as its roast</span>
              <span>Arc = weight × (360° − 7° for each absent family); an absent family keeps a dot, r 1.75, {N.dot} ({ND.dot} on black)</span>
            </Spec>
          </figure>
          <figure className={s.part}>
            <WeightStrip id="mogiana" />
            <Spec>
              <span className="bd-spec-title">A family adds its notes up</span>
              <span>Mogiana: Hazelnut 45 + Dark chocolate 33 = Caramel & cocoa 78, and both words stand on that arc</span>
            </Spec>
          </figure>
          <figure className={s.part}>
            <TasteStrip id="kiambu" />
            <Spec>
              <span className="bd-spec-title">Taste → the inner ring</span>
              <span>Five slots of 72°, acidity at 12 · stroke 1.25 px at 0 → 7.5 px at 1 · {N.taste} ({ND.taste} on black) · not drawn at row size</span>
            </Spec>
          </figure>
          <figure className={s.part}>
            <Hubs />
            <Spec>
              <span className="bd-spec-title">Roast → the hub</span>
              <span>r 28 · the roast's tone, pale slate to navy · Light on white and Dark on black get a hairline, the next step along it</span>
            </Spec>
          </figure>
        </div>
      </div>
      <figure className={s.part}>
        <div className={s.nine}>
          {COFFEES.map((c) => (
            <div key={c.id} className={s.cell}>
              <Mark coffee={c} size="card" w={CARD} h={CARD} still />
              <b>{c.name}</b>
              <span>
                {roastOf(c.roast).name} · {c.process}
              </span>
            </div>
          ))}
        </div>
        <div className={s.nineRow}>
          {COFFEES.map((c) => (
            <div key={c.id} className={s.rowCell}>
              <Mark coffee={c} size="row" w={48} h={48} dark still />
            </div>
          ))}
        </div>
        <Spec>
          <span className="bd-spec-title">The nine on one map</span>
          <span>Card (here 124 × 124), and row 48 × 48 on black, each family on its dark step</span>
        </Spec>
      </figure>
    </div>
  )
}

export const SYSTEM_SIZE = { w: 48 * 2 + 9 * CARD + 8 * 12, h: 980 }
