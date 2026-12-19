import { useEffect, useState, type ReactNode } from "react"
import { MotionSpec, Spec } from "../../board/Board"
import type { FrameSpec } from "../../directions/types"
import { MarkBox } from "../context/Screens"
import { ATTRIBUTES, COFFEES, coffeeOf, FAMILIES, familyColour, roastDepth, ROASTS } from "../data"
import type { Coffee, RoastId } from "../types"
import { Faders, FADER_GEO, fadersLayout } from "./Faders"
import { Mark } from "./Mark"
import { bandsOf } from "./model"
import { Cap, inks, rodWidths } from "./parts"
import f from "./frames.module.css"

/* ---------- the key: how a coffee becomes the mark ---------- */

function Specimen({ title, spec, children, w }: { title: string; spec: ReactNode; children: ReactNode; w: number }) {
  return (
    <div className={f.specimen} style={{ width: w }}>
      <div className={f.stage}>
        <span className={f.stageTitle}>{title}</span>
        {children}
      </div>
      <Spec>{spec}</Spec>
    </div>
  )
}

/** One coffee's rods at hero size, drawn alone, with each family's share beside it */
function Bundle({ coffee, height }: { coffee: Coffee; height: number }) {
  const g = FADER_GEO.hero
  const rods = rodWidths(bandsOf(coffee), g.total, g.gap)
  return (
    <div className={f.bundle}>
      <div className={f.bundleRods} style={{ width: g.total, height }}>
        {rods.map((r) => (
          <i key={r.band.family} style={{ left: g.total / 2 + r.off, width: r.w, height, borderRadius: r.w / 2, background: r.band.colour }} />
        ))}
      </div>
      <div className={f.shares}>
        {rods.map((r) => (
          <div key={r.band.family}>
            <span>{coffee.notes.filter((n) => n.family === r.band.family).map((n) => n.word).join(", ")}</span>
            <span className={f.dim}>
              {r.band.name} {Math.round(r.band.weight * 100)}% · {r.w.toFixed(1)} px
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** One fader at hero size, alone: its two ends, its cap at the value */
function OneFader({ coffee, scale }: { coffee: Coffee; scale: (typeof ATTRIBUTES)[number] }) {
  const g = FADER_GEO.hero
  const L = fadersLayout("hero", 70, 220, { notes: false })
  const v = coffee.taste[scale.id]
  const y = L.y(v)
  const rods = rodWidths(bandsOf(coffee), g.total, g.gap)
  return (
    <div className={f.oneFader} style={{ width: 70, height: 220 }}>
      <span className={f.end} style={{ top: 0 }}>{scale.high}</span>
      <i className={f.rail} style={{ top: L.top, height: L.base - L.top }} />
      {rods.map((r) => (
        <i key={r.band.family} className={f.rod} style={{ left: 35 + r.off, top: y, width: r.w, height: L.base - y, borderRadius: r.w / 2, background: r.band.colour }} />
      ))}
      <Cap roast={coffee.roast} x={35} y={y} w={g.capW} h={g.capH} ring={g.ring} />
      <span className={f.end} style={{ bottom: 0, color: inks().ink3 }}>{scale.low}</span>
      <span className={f.value} style={{ top: y - 8 }}>{v.toFixed(2)}</span>
    </div>
  )
}

/** For the key: one coffee's families (Hambela's lilac, indigo and wine) shown at every roast */
const hambela = coffeeOf("hambela")

/** A roast, as one fader at the top of its travel: its cap on the coffee's rods, as deep as that roast sets them */
function RoastFader({ roast, dark }: { roast: RoastId; dark?: boolean }) {
  const g = FADER_GEO.hero
  const rods = rodWidths(bandsOf({ ...hambela, roast }, dark), g.total, g.gap)
  const h = 64
  const top = g.capH / 2
  return (
    <span className={f.depthSlot} style={{ width: g.capW, height: h }}>
      {rods.map((r) => (
        <i key={r.band.family} style={{ left: g.capW / 2 + r.off, top, width: r.w, height: h - top, borderRadius: r.w / 2, background: r.band.colour }} />
      ))}
      <Cap roast={roast} dark={dark} x={g.capW / 2} y={top} w={g.capW} h={g.capH} ring={g.ring} />
    </span>
  )
}

const geisha = coffeeOf("geisha")

const systemFrame: FrameSpec = {
  id: "system",
  name: "The system",
  group: "System",
  w: 1800,
  h: 1000,
  fill: "#fff",
  render: () => (
    <div className={f.system}>
      <div className={f.specimens}>
        <Specimen
          w={470}
          title="What it tastes of: rods"
          spec={
            <>
              <span className="bd-spec-title">Rods</span>
              <span>one per family, lightest first, as the coffee's gradient runs</span>
              <span>width = share × 16 (20 − 2 gaps of 2)</span>
              <span>radius 50%</span>
              <span>fill: flat, the coffee's gradient at the family's place (coffeeTone), its dark variant on black</span>
            </>
          }
        >
          <div className={f.familyGrid}>
            <div className={f.families}>
              {FAMILIES.map((fam) => (
                <div key={fam.id} className={f.family}>
                  <i className={f.swatch} style={{ background: familyColour(fam.id) }} />
                  <span className={f.chip}>
                    <i className={f.swatch} style={{ background: familyColour(fam.id, true) }} />
                  </span>
                  <span className={f.famWords}>
                    <b>{fam.name}</b>
                    <span className={f.dim}>{fam.examples.slice(0, 2).join(", ")}</span>
                  </span>
                </div>
              ))}
            </div>
            <Bundle coffee={geisha} height={150} />
          </div>
        </Specimen>
        <Specimen
          w={340}
          title="The shape of its taste: height"
          spec={
            <>
              <span className="bd-spec-title">Fader</span>
              <span>rail 1 px, ink 13%</span>
              <span>cap centre = base − v × travel</span>
              <span>the end it leans to in full ink (v ≥ 0.58 or ≤ 0.42), the other 34%, both 60% between</span>
            </>
          }
        >
          <div className={f.shape}>
            <OneFader coffee={geisha} scale={ATTRIBUTES[0]} />
            <div className={f.ends}>
              {ATTRIBUTES.map((a) => (
                <div key={a.id}>
                  <span className={f.dim}>{a.name}</span>
                  <span>
                    {a.low} <span className={f.dim}>to</span> {a.high}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Specimen>
        <Specimen
          w={428}
          title="How deep it's roasted: cap and colour"
          spec={
            <>
              <span className="bd-spec-title">Cap</span>
              <span>38 × 16, radius 8 (card 24 × 9)</span>
              <span>fill: the roast's tone, on the roast ramp</span>
              <span>rods: the coffee's gradient sits as deep as the roast (roastDepth {roastDepth("light")} to {roastDepth("dark")}); here Hambela's families at each roast</span>
              <span>inner shadow 0 1 0 #FFF 75% (14% on the deep caps: medium and darker)</span>
              <span>stroke 1.5 outside, the ground</span>
              <span>drop 0 1 3 #111113 14%, 0 4 12 7% (cast from the stroke)</span>
            </>
          }
        >
          <div className={f.roasts}>
            {[false, true].map((dark) => (
              <div key={String(dark)} className={f.roastRow} data-dark={dark || undefined}>
                {ROASTS.map((r) => (
                  <div key={r.id} className={f.roast}>
                    <RoastFader roast={r.id} dark={dark} />
                    <span className={f.roastName}>{r.name}</span>
                    <span className={f.hex}>{r.tone}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Specimen>
        <Specimen
          w={394}
          title="The mark, at 1×"
          spec={
            <>
              <span className="bd-spec-title">Hero</span>
              <span>354 × 260</span>
              <span>five faders, pitch 70.8</span>
              <span>notes and ends Inter 400 13/16</span>
            </>
          }
        >
          <MarkBox Mark={Mark} coffee={geisha} size="hero" />
        </Specimen>
      </div>
      <div className={f.nineBlock}>
        <span className={f.stageTitle}>The nine</span>
        <div className={f.nine}>
          {COFFEES.map((c) => (
            <div key={c.id} className={f.nineCell}>
              <MarkBox Mark={Mark} coffee={c} size="card" />
              <div className={f.rowPair}>
                <MarkBox Mark={Mark} coffee={c} size="row" />
                <span className={f.rowOnBlack}>
                  <MarkBox Mark={Mark} coffee={c} size="row" dark />
                </span>
              </div>
              <div className={f.nineWords}>
                <b>{c.name}</b>
                <span className={f.dim}>
                  {ROASTS.find((r) => r.id === c.roast)!.name} · {c.process}
                </span>
              </div>
            </div>
          ))}
        </div>
        <Spec>
          <span className="bd-spec-title">Card</span>
          <span>171 × 128 · rods 12, gap 1.5 · caps 24 × 9 · no words</span>
          <span className="bd-spec-title">Row</span>
          <span>48 × 48 · one bar per measure, 7 wide, the families as flat stripes in their shares, lightest first · well ink 6% (white 13% on black)</span>
        </Spec>
      </div>
    </div>
  ),
}

/* ---------- motion: a motorised desk recalling the coffee ---------- */

const emptyOf = (c: Coffee): Coffee => ({ ...c, id: `${c.id}-empty`, notes: [], taste: { acidity: 0, sweetness: 0, body: 0, bitterness: 0, aroma: 0 } })

/** Steps through `states`, holding each for its time; frozen on the first with `still` */
function useSteps(holds: number[], still?: boolean) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (still) return
    const t = window.setTimeout(() => setI((n) => (n + 1) % holds.length), holds[i])
    return () => window.clearTimeout(t)
  }, [i, holds, still])
  return i
}

const FOUND_HOLDS = [2600, 1100]
function FoundLoop({ still }: { still?: boolean }) {
  const c = coffeeOf("pink")
  const i = useSteps(FOUND_HOLDS, still)
  return <Faders coffee={i === 0 ? c : emptyOf(c)} size="hero" w={354} h={260} live />
}

const NEXT_HOLDS = COFFEES.map(() => 2200)
function NextLoop({ still }: { still?: boolean }) {
  const i = useSteps(NEXT_HOLDS, still)
  return <Faders coffee={COFFEES[i]} size="hero" w={354} h={260} dark live />
}

const motionFrame: FrameSpec = {
  id: "motion",
  name: "Motion",
  group: "System",
  w: 48 + 440 + 24 + 440 + 48,
  h: 540,
  fill: "#fff",
  render: () => (
    <div className={f.motion}>
      <div className={f.motionCell}>
        <MotionSpec title="Found it" timing="760 ms a fader, the next 55 ms after" easing="cubic-bezier(0.22, 0.9, 0.24, 1)" figma="Smart Animate, empty desk → the coffee · notes fade 420 ms">
          <FoundLoop />
        </MotionSpec>
      </div>
      <div className={f.motionCell} data-dark>
        <MotionSpec title="The next coffee" timing="the same glide; rods change width and colour in 520 ms" easing="cubic-bezier(0.22, 0.9, 0.24, 1)" figma="Smart Animate between the coffee variants">
          <NextLoop />
        </MotionSpec>
      </div>
    </div>
  ),
}

export const systemFrames = { systemFrame, motionFrame }
