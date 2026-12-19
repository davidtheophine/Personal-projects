import { useId, useMemo } from "react"
import type { Coffee, FamilyId } from "../types"
import { PAPER } from "./Contour"
import { INK, inkOn } from "./labels"
import { bandsOf, ringPath, type Stack } from "./stack"
import { baselines, flatLayout, groundsUnder, mapInk, sized, textWidth, type Flat, type FlatOpts } from "./flat"

/**
 * Round 3's words on Contour (the Mark's `words`): flat map labels, words printed into the rings, a key beside the
 * mark, and one at a time under the finger. Round 2's along-the-band words are `Labels` in Contour.tsx.
 */

/** Map labels: Inter Medium 14, level, each in its own family's tone */
export const MAP: FlatOpts = { size: 14, weight: 500, lead: 1.25, pad: 3, gap: 4 }

const font = (o: { size: number; weight: number }) => `${o.weight} ${o.size}px/1 Inter, system-ui, sans-serif`

/** The lines of a block, centred on its x, on their baselines */
function Block({ f, fill, style }: { f: Flat; fill: string; style?: React.CSSProperties }) {
  const ys = baselines(f)
  return (
    <text fill={fill} textAnchor="middle" style={{ font: font({ size: f.size, weight: MAP.weight }), letterSpacing: "0.005em", ...style }}>
      {f.lines.map((l, j) => (
        <tspan key={j} x={f.x} y={ys[j]}>
          {l}
        </tspan>
      ))}
    </text>
  )
}

/**
 * Map labels: every note flat on one axis through the summit, each in its own family's tone (deeper on a pale band,
 * paler on a deep one). The steps run on under the letters: parting them (as a map breaks a contour for its label)
 * read as a smudge when feathered and as a chip when crisp. `only` shows one family's (the touch look)
 */
export function MapWords({ coffee, st, dark, only, flats: given }: { coffee: Coffee; st: Stack; dark?: boolean; only?: FamilyId | null; flats?: Flat[] }) {
  const flats = useMemo(() => given ?? flatLayout(coffee, st, sized(MAP, st)), [given, coffee, st])
  const shown = only === undefined ? flats : flats.filter((f) => f.family === only)
  return (
    <g data-words="map">
      {shown.map((f, k) => (
        <Block key={k} f={f} fill={mapInk(coffee, f.family, groundsUnder(st, f), !!dark)} />
      ))}
    </g>
  )
}

/**
 * The rings, with one band lifted like a cut sheet: a copy of its outer ring under it carries the cut-paper shadows,
 * so they fall on the ring outside it, and its edge is drawn in a hairline of the ink that reads there. Every band has its shadow ready; only the lifted one shows (it fades in)
 */
export function LiftRings({ st, dark, lift, still }: { st: Stack; dark?: boolean; lift?: FamilyId | null; still?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const bands = bandsOf(st)
  const starts = new Map(bands.map((b) => [b.i0, b]))
  return (
    <g transform={`translate(${st.dx} ${st.dy})`}>
      <defs>
        <filter id={`${id}p`} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
          <feDropShadow dx="0" dy={PAPER.near.y} stdDeviation={PAPER.near.blur / 2} floodColor="#000" floodOpacity={dark ? PAPER.near.darkAlpha : PAPER.near.alpha} />
          <feDropShadow dx="0" dy={PAPER.far.y + 1} stdDeviation={PAPER.far.blur / 2} floodColor="#000" floodOpacity={(dark ? PAPER.far.darkAlpha : PAPER.far.alpha) * 1.6} />
        </filter>
      </defs>
      {st.scales.map((s, i) => {
        const b = starts.get(i)
        const d = ringPath(st.segs, st.pivot, s)
        return (
          <g key={i}>
            {b && (
              <path
                d={d}
                fill={st.steps[i].colour}
                filter={`url(#${id}p)`}
                style={{ opacity: b.family === lift ? 1 : 0, transition: still ? undefined : "opacity 180ms cubic-bezier(0.2, 0.8, 0.2, 1)" }}
                data-lift={b.family === lift || undefined}
              />
            )}
            <path d={d} fill={st.steps[i].colour} />
            {b && (
              <path
                d={d}
                fill="none"
                stroke={i === 0 ? (dark ? INK.light : INK.dark) : inkOn(st.steps[i - 1].colour, st.steps[i].colour)}
                strokeWidth={1.25}
                style={{ opacity: b.family === lift ? 0.9 : 0, transition: still ? undefined : "opacity 180ms cubic-bezier(0.2, 0.8, 0.2, 1)" }}
              />
            )}
          </g>
        )
      })}
    </g>
  )
}

/** The key: each family's rings unrolled into a short stepped strip, its notes beside it, rim to core */
export const KEY = { size: 13, step: 5, stripH: 12, gap: 7, between: 18, row: 22, top: 14 }
export type KeyEntry = { family: FamilyId; words: string; steps: string[]; x: number; y: number; w: number }

export function keyLayout(c: Coffee, st: Stack, width: number): { entries: KeyEntry[]; h: number } {
  const bands = bandsOf(st)
  let x = 0, y = 0
  const entries: KeyEntry[] = []
  for (const b of bands) {
    const words = c.notes.filter((n) => n.family === b.family).map((n) => n.word).join(", ")
    const steps = st.steps.slice(b.i0, b.i1 + 1).map((s) => s.colour)
    const w = steps.length * KEY.step + KEY.gap + textWidth(words, KEY.size, 400)
    if (x > 0 && x + w > width) {
      x = 0
      y += KEY.row
    }
    entries.push({ family: b.family, words, steps, x, y, w })
    x += w + KEY.between
  }
  return { entries, h: y + KEY.row }
}

export function Key({ entries, x0, y0, dark, lift, onLift }: { entries: KeyEntry[]; x0: number; y0: number; dark?: boolean; lift?: FamilyId | null; onLift?: (f: FamilyId | null) => void }) {
  return (
    <g data-words="key">
      {entries.map((e) => (
        <g
          key={e.family}
          transform={`translate(${x0 + e.x} ${y0 + e.y})`}
          onClick={onLift ? () => onLift(lift === e.family ? null : e.family) : undefined}
          style={onLift ? { cursor: "pointer" } : undefined}
          data-key={e.family}
        >
          <rect x={-2} y={-4} width={e.w + 4} height={KEY.row} fill="transparent" />
          <g>
            {e.steps.map((c, i) => (
              <rect key={i} x={i * KEY.step} y={(KEY.row - KEY.stripH) / 2 - 4} width={KEY.step + 0.5} height={KEY.stripH} fill={c} />
            ))}
          </g>
          <text
            x={e.steps.length * KEY.step + KEY.gap}
            y={KEY.row / 2 - 4}
            dominantBaseline="central"
            fill={dark ? INK.light : INK.dark}
            style={{ font: font({ size: KEY.size, weight: 400 }), opacity: lift && lift !== e.family ? 0.38 : 1 }}
          >
            {e.words}
          </text>
        </g>
      ))}
    </g>
  )
}
