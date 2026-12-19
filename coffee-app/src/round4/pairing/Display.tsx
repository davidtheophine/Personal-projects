import { useEffect, useState, type ReactNode } from "react"
import s from "./pairing.module.css"

/**
 * The machine's own display during the first run (Machine speaks): drawn in the display's own units, 112 × 137 (the
 * display box of the machine at the sentence's size), one SVG that scales with the box. The machine's grid, as the
 * brewing screens keep it: a 12 inset, its name at the top left (Inter Medium 7), a figure in the middle, a quiet foot.
 *
 * Figma: a 112 × 137 frame, black, corner 2, clip content; Inter Medium 7 / 12 / 20 / 24; white and white at 38 %.
 */
export const DW = 112
export const DH = 137
const X = 12
const RIGHT = DW - X

export type DisplayState =
  | { kind: "near" }
  | { kind: "found"; room: string }
  | { kind: "connecting"; room: string }
  | { kind: "connected"; room: string }
  | { kind: "fill"; room: string; water: number; beans: number; full: { water: number; beans: number } }

/** words wrapped to a width, by Inter Medium's rough advance (capitals 0.68 em, lower case 0.55, space 0.28) */
export function wrap(text: string, size: number, width: number) {
  const adv = (w: string) => [...w].reduce((a, ch) => a + (ch === " " ? 0.28 : /[A-Z]/.test(ch) ? 0.68 : 0.55), 0) * size
  const out: string[] = []
  for (const w of text.split(" ")) {
    const last = out[out.length - 1]
    if (last !== undefined && adv(`${last} ${w}`) <= width) out[out.length - 1] = `${last} ${w}`
    else out.push(w)
  }
  return out
}

/** three dots, one lit at a time: the machine is working on it (frozen: the middle one lit) */
export function Dots({ x, y, still, gap = 7, r = 1.5 }: { x: number; y: number; still: boolean; gap?: number; r?: number }) {
  const i = useStep(still, 3)
  return (
    <>
      {[0, 1, 2].map((k) => (
        <circle key={k} cx={x + k * gap} cy={y} r={r} className={k === i ? s.dOn : s.dOff} />
      ))}
    </>
  )
}
/** a counter that steps 0 … n−1 every 420 ms while live; frozen, it rests on 1 */
export function useStep(still: boolean, n: number) {
  const [i, setI] = useState(1)
  useEffect(() => {
    if (still) return
    const t = setInterval(() => setI((k) => (k + 1) % n), 420)
    return () => clearInterval(t)
  }, [still, n])
  return i
}

const Head = ({ right }: { right?: string }) => (
  <>
    <text x={X} y={20} className={s.dLabel}>
      Ondo
    </text>
    {right && (
      <text x={RIGHT} y={20} textAnchor="end" className={`${s.dLabel} ${s.dDim}`}>
        {right}
      </text>
    )}
  </>
)
const Lines = ({ rows, y, size, cls, lh }: { rows: string[]; y: number; size: number; cls: string; lh: number }) => (
  <>
    {rows.map((r, i) => (
      <text key={i} x={X - size * 0.04} y={y + i * lh} className={cls}>
        {r}
      </text>
    ))}
  </>
)
const cupsWord = (n: number) => (n === 0 ? "Empty" : `${n} ${n === 1 ? "cup" : "cups"}`)

function Level({ name, v, max, y }: { name: string; v: number; max: number; y: number }) {
  return (
    <>
      <text x={X} y={y} className={s.dLabel}>
        {name}
      </text>
      <text x={RIGHT} y={y} textAnchor="end" className={`${s.dLabel} ${s.dDim} ${s.dNum}`}>
        {cupsWord(v)}
      </text>
      <rect x={X} y={y + 6} width={RIGHT - X} height={1} className={s.dTrack} />
      <rect x={X} y={y + 6} width={(RIGHT - X) * Math.min(1, v / max)} height={1} className={s.dFill} />
    </>
  )
}

export function Display({ state, still }: { state: DisplayState; still: boolean }) {
  let body: ReactNode
  let label = ""
  switch (state.kind) {
    case "near":
      label = "Hold your phone here"
      body = (
        <>
          <Head right="Pairing" />
          <Lines rows={["Hold your", "phone here"]} y={62} size={12} lh={15} cls={s.dText} />
          <Dots x={X + 1.5} y={96} still={still} />
        </>
      )
      break
    case "found":
      label = `Found this phone; room ${state.room}`
      body = (
        <>
          <Head />
          <text x={X} y={30} className={`${s.dLabel} ${s.dDim}`}>
            Found iPhone
          </text>
          <Lines rows={wrap(state.room, 20, RIGHT - X)} y={70} size={20} lh={22} cls={s.dFigure} />
        </>
      )
      break
    case "connecting":
      label = "Connecting"
      body = (
        <>
          <Head right={state.room} />
          <Lines rows={["Connecting"]} y={66} size={12} lh={15} cls={s.dText} />
          <Dots x={X + 1.5} y={84} still={still} />
        </>
      )
      break
    case "connected":
      label = "Hello"
      body = (
        <>
          <Head right={state.room} />
          <Lines rows={["Hello"]} y={70} size={24} lh={26} cls={s.dHello} />
          <text x={X} y={DH - 12} className={`${s.dLabel} ${s.dDim}`}>
            Paired with iPhone
          </text>
        </>
      )
      break
    case "fill": {
      const full = state.water >= state.full.water && state.beans >= state.full.beans
      label = `Water ${cupsWord(state.water)}, beans ${cupsWord(state.beans)}`
      body = (
        <>
          <Head right={state.room} />
          <Level name="Water" v={state.water} max={state.full.water} y={52} />
          <Level name="Beans" v={state.beans} max={state.full.beans} y={80} />
          <text x={X} y={DH - 12} className={`${s.dLabel} ${s.dDim}`}>
            {full ? "Full" : "Filling"}
          </text>
        </>
      )
      break
    }
  }
  return (
    <svg className={s.display} viewBox={`0 0 ${DW} ${DH}`} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label={`The machine: ${label}`}>
      {body}
    </svg>
  )
}
