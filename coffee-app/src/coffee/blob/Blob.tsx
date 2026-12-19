import { useId } from "react"
import type { Coffee, MarkSize } from "../types"
import { RIM, bandsOf, stopsOf, type AreaStop, type Band } from "./colour"
import { boundsOf, interior, lengths, outlineOf, pathOf, polyPath, quantiles, samples, shiftFor, unitRadii, type Outline, type Pt } from "./geometry"
import { INK, textWidth } from "./type"

/**
 * The blob, drawn: one closed vector whose outline is the taste, filled with its families in proportion (each
 * family's share of the area is its weight), its colours at the roast's depth, and at hero size its notes set along
 * its edge. A crisp edge: nothing glows, blurs or spreads past it.
 *
 * Two fills, both from the coffee's one gradient (colour.ts), deepest low on the left to brightest top right. Lobes
 * (the mark): each family is the outline again, slid right until it covers its share, masked by the outline, flat,
 * its colour the gradient's at its place. Gradient: that gradient itself, one radial from a point off the shape, low on
 * the left, so every family is a curved band at its share and nothing pools round a centre. Every colour is opaque.
 */

export type Look = "lobes" | "gradient"
/** What a blob needs: the five radii (0–1 of the largest), the families as bands (lobes), its gradient (the variant), the notes */
export type BlobSpec = { unit: number[]; bands: Band[]; stops: AreaStop[]; notes: Coffee["notes"] }
export const specOf = (c: Coffee, dark = false): BlobSpec => ({ unit: unitRadii(c.taste), bands: bandsOf(c, dark), stops: stopsOf(c, dark), notes: c.notes })

/** The words on the edge: Inter 13, their baseline 7 px off the edge, room kept above and below the blob */
export const WORDS = { size: 13, gap: 7, room: 19, space: 8, rise: 0.74 }
/** Words never sit where the edge is steeper than this, in degrees */
const FLAT = 50
/** The lobes slide this way: right, a little up */
export const SLIDE = { x: Math.cos(-0.2), y: Math.sin(-0.2) }
/** The tallest shape the nine make is 1.57 R; a box holds 1.62 R, and anything larger is scaled down to fit */
const SPAN = 1.62

/** The radius of a perfect 1.0 at a size, the same for every coffee, so their sizes compare */
export function radiusFor(size: MarkSize, w: number, h: number, words: boolean) {
  const pad = size === "row" ? 1 : size === "card" ? 4 : 8
  return (Math.min(w, h - (words ? WORDS.room * 2 : 0)) - pad * 2) / SPAN
}

/** The lobes' slides: how far each family's copy of the outline moves so it still covers its share and the rest */
export function slidesFor(poly: Pt[], bands: Band[], fine = 56) {
  const pts = interior(poly, fine)
  let rest = 1
  return bands.map((b, k) => {
    const s = k === 0 ? 0 : shiftFor(poly, pts, SLIDE, rest)
    rest -= b.weight
    return s
  })
}

/* ---------- the gradient ---------- */

/** A radial from a point off the shape (low on the left); each stop placed by its share of the area, so bands are true */
export function rippleOf(poly: Pt[], stops: AreaStop[]) {
  const bb = boundsOf(poly)
  const W = bb.x1 - bb.x0, H = bb.y1 - bb.y0
  const C = { x: bb.x0 - W * 0.9, y: bb.y1 + H * 0.35 }
  const dist = (p: Pt) => Math.hypot(p.x - C.x, p.y - C.y)
  const r1 = Math.max(...poly.map(dist))
  const at = quantiles(interior(poly, 48).map(dist), stops.map((st) => st.at))
  return { C, r: r1, stops: stops.map((st, k) => ({ o: Math.min(1, Math.max(0, at[k] / r1)), c: st.colour })) }
}

/* ---------- the words along the edge ---------- */

/** The edge pushed outward along its normals */
function offsetEdge(poly: Pt[], gap: number) {
  const n = poly.length
  return poly.map((p, i) => {
    const a = poly[(i - 1 + n) % n], b = poly[(i + 1) % n]
    const tx = b.x - a.x, ty = b.y - a.y
    const l = Math.hypot(tx, ty) || 1
    return { x: p.x + (ty / l) * gap, y: p.y - (tx / l) * gap }
  })
}
/** Its top (left to right over the top) or its bottom (left to right under it) */
function arc(off: Pt[], top: boolean) {
  const n = off.length
  let iL = 0, iR = 0
  off.forEach((p, i) => {
    if (p.x < off[iL].x) iL = i
    if (p.x > off[iR].x) iR = i
  })
  const pts: Pt[] = []
  for (let i = iL; ; i = (i + (top ? 1 : n - 1)) % n) {
    pts.push(off[i])
    if (i === iR) break
  }
  return pts
}

type Word = { text: string; at: number }
/** A run of words on the levellest stretch of an arc; smaller type if it must, never on the steep ends */
function centre(chain: Pt[], words: string[]) {
  const L = lengths(chain)
  const steep = (i: number) => {
    const a = chain[Math.max(0, i - 2)], b = chain[Math.min(chain.length - 1, i + 2)]
    return Math.abs(Math.atan2(b.y - a.y, b.x - a.x)) > (FLAT * Math.PI) / 180
  }
  let iA = 0, iB = chain.length - 1
  while (iA < iB && steep(iA)) iA++
  while (iB > iA && steep(iB)) iB--
  const room = L[iB] - L[iA]
  let size = WORDS.size
  const total = (sz: number) => words.reduce((a, w) => a + textWidth(w, sz), 0) + WORDS.space * (words.length - 1)
  while (size > 11 && total(size) > room) size -= 0.5
  // the run goes where the edge is levellest: the stretch whose steepest glyph is least tilted
  const len = total(size)
  const tilt = (sv: number) => {
    let i = 1
    while (i < chain.length - 1 && L[i] < sv) i++
    return Math.abs(Math.atan2(chain[i].y - chain[i - 1].y, chain[i].x - chain[i - 1].x))
  }
  let s = (L[iA] + L[iB]) / 2 - len / 2, best = Infinity
  for (let s0 = L[iA]; s0 + len <= L[iB]; s0 += 2) {
    let worst = 0
    for (let v = s0; v <= s0 + len; v += 4) worst = Math.max(worst, tilt(v))
    // a slight pull to the middle, so equal stretches choose the centre
    const score = worst + Math.abs(s0 + len / 2 - (L[iA] + L[iB]) / 2) * 0.0008
    if (score < best) {
      best = score
      s = s0
    }
  }
  const out: Word[] = words.map((text) => {
    const w = textWidth(text, size)
    const at = s + w / 2
    s += w + WORDS.space
    return { text, at }
  })
  return { words: out, size, path: polyPath(chain) }
}

/** The notes like a coin's legend: the first half over the top, the rest under the bottom, both reading left to right */
export function coin(poly: Pt[], notes: Coffee["notes"]) {
  const k = Math.ceil(notes.length / 2)
  return {
    top: centre(arc(offsetEdge(poly, WORDS.gap), true), notes.slice(0, k).map((n) => n.word)),
    bottom: centre(arc(offsetEdge(poly, WORDS.gap + WORDS.size * WORDS.rise), false), notes.slice(k).map((n) => n.word)),
  }
}

/* ---------- the blob ---------- */

export type BlobProps = {
  spec: BlobSpec
  w: number
  h: number
  /** the radius of a perfect 1.0 (radiusFor) */
  R: number
  look?: Look
  words?: boolean
  dark?: boolean
  /** motion: the lobes' slides and the outline given (in between two coffees), not measured */
  slides?: number[]
}

/** The outline at R, scaled down only if a shape would leave its box (none of the nine does) */
export function fitted(unit: number[], R: number, w: number, h: number, words: boolean) {
  let o = outlineOf(unit.map((r) => r * R))
  let poly = samples(o, 32)
  const bb = boundsOf(poly)
  const k = Math.min(1, (w - 4) / (bb.x1 - bb.x0), (h - 4 - (words ? WORDS.room * 2 : 0)) / (bb.y1 - bb.y0))
  if (k < 1) {
    o = outlineOf(unit.map((r) => r * R * k))
    poly = samples(o, 32)
  }
  return { o, poly }
}

/** Where the blob sits in its box: centred with its words' room, a touch above the middle */
export function place(poly: Pt[], w: number, h: number, words: boolean) {
  const bb = boundsOf(poly)
  const room = words ? WORDS.room : 0
  const top = bb.y0 - room, bottom = bb.y1 + room
  return { dx: w / 2 - (bb.x0 + bb.x1) / 2, dy: (h - (bottom - top)) / 2 - top - h * 0.01 }
}

export function BlobSVG({ spec, w, h, R, look = "lobes", words = false, dark = false, slides }: BlobProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const { o, poly } = fitted(spec.unit, R, w, h, words)
  const { dx, dy } = place(poly, w, h, words)
  const ink = dark ? INK.dark : INK.light
  const legend = words ? coin(poly, spec.notes) : null
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: "block" }} aria-hidden>
      <g transform={`translate(${dx.toFixed(2)} ${dy.toFixed(2)})`}>
        {look === "gradient" ? <Ripple id={id} o={o} g={rippleOf(poly, spec.stops)} /> : <Lobes id={id} o={o} poly={poly} bands={spec.bands} slides={slides} />}
        {legend && (
          <>
            <Run id={`${id}t`} run={legend.top} ink={ink} />
            <Run id={`${id}u`} run={legend.bottom} ink={ink} />
          </>
        )}
      </g>
    </svg>
  )
}

/** Words set on a path glyph by glyph (Figma: Type on a path) */
function Run({ id, run, ink }: { id: string; run: ReturnType<typeof centre>; ink: string }) {
  if (!run.words.length) return null
  return (
    <>
      <defs>
        <path id={id} d={run.path} />
      </defs>
      <text fontFamily="Inter, system-ui, sans-serif" fontSize={run.size} fontWeight={400} fill={ink} style={{ fontFeatureSettings: '"cv11" 1' }}>
        {run.words.map((wd) => (
          <textPath key={wd.text} href={`#${id}`} startOffset={wd.at.toFixed(2)} textAnchor="middle">
            {wd.text}
          </textPath>
        ))}
      </text>
    </>
  )
}

/**
 * Each family is the outline again, slid right until it covers its share; the first is the shape itself (slid only in
 * motion). A lobe with a rim (colour.ts) draws it as a 2 px stroke of the outline, clipped to the outline and to
 * itself, so 1 px shows inside its own stretch of the edge (Figma: the lobe is the outline, stroke Inside 1, masked by
 * its slid copy).
 */
export function Lobes({ id, o, poly, bands, slides }: { id: string; o: Outline; poly: Pt[]; bands: Band[]; slides?: number[] }) {
  const d = pathOf(o)
  const s = slides ?? slidesFor(poly, bands)
  const slid = (k: number) => (s[k] ? `translate(${(SLIDE.x * s[k]).toFixed(2)} ${(SLIDE.y * s[k]).toFixed(2)})` : undefined)
  return (
    <>
      <defs>
        <clipPath id={`${id}c`}>
          <path d={d} />
        </clipPath>
        {bands.map((b, k) =>
          b.rim ? (
            <clipPath key={k} id={`${id}r${k}`}>
              <path d={d} transform={slid(k)} />
            </clipPath>
          ) : null,
        )}
      </defs>
      <g clipPath={`url(#${id}c)`}>
        {bands.map((b, k) => (
          <g key={k}>
            <path d={d} fill={b.colour} transform={slid(k)} />
            {b.rim && <path d={d} fill="none" stroke={b.rim} strokeWidth={RIM.width * 2} clipPath={`url(#${id}r${k})`} />}
          </g>
        ))}
      </g>
    </>
  )
}

function Ripple({ id, o, g }: { id: string; o: Outline; g: ReturnType<typeof rippleOf> }) {
  return (
    <>
      <defs>
        <radialGradient id={`${id}g`} gradientUnits="userSpaceOnUse" cx={g.C.x} cy={g.C.y} r={g.r}>
          {g.stops.map((s, i) => (
            <stop key={i} offset={s.o} stopColor={s.c} />
          ))}
        </radialGradient>
      </defs>
      <path d={pathOf(o)} fill={`url(#${id}g)`} />
    </>
  )
}
