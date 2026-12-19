// The demo asset: a ticket stub, drawn as SVG (600 × 240), made the way real tickets are: a main
// part and a stub across a perforation, a display face for the headline, small caps for the
// labels, mono for the numbers, two inks on a tinted paper. Four kinds (cinema, concert, train,
// raffle), each laid out as that kind of ticket is.
//
// Every line of type is measured and fitted (or wrapped onto two lines) to its room, so no word is
// ever cut off. This file is only the demo: a new lab replaces it with its own asset.
import { useId } from 'react'

export const W = 600
export const H = 240

export const FACES = {
  condensed: { family: 'Oswald', weight: 600, label: 'Condensed', upper: true },
  didone: { family: 'DM Serif Display', weight: 400, label: 'Didone', upper: false },
  typewriter: { family: 'Courier Prime', weight: 400, label: 'Typewriter', upper: true },
  grotesk: { family: 'Instrument Sans', weight: 650, label: 'Grotesk', upper: false },
}
const MONO = { family: 'IBM Plex Mono', weight: 500 }
const LABEL = { family: 'Instrument Sans', weight: 600 }
const BODY = { family: 'Instrument Sans', weight: 500 }
export const FONTS = [FACES.condensed, FACES.didone, FACES.typewriter, FACES.grotesk, MONO, { family: 'IBM Plex Mono', weight: 400 }, LABEL, BODY]

// --- fitting type to its room ---
const ctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null
function widthOf(text, f, size, ls = 0) {
  if (!ctx) return text.length * size * 0.55
  ctx.font = `${f.weight} ${size}px "${f.family}"`
  return ctx.measureText(text).width + ls * size * Math.max(0, text.length - 1)
}
// the biggest size (≤ max) at which the text fits maxW, but never below min
function fit(text, f, maxW, max, min, ls = 0) {
  let s = max
  while (s > min && widthOf(text, f, s, ls) > maxW) s -= 0.5
  return s
}
// one line if it fits, else two lines split at the word break that balances them
function wrap(text, f, maxW, max, min, ls = 0) {
  const words = text.split(/\s+/).filter(Boolean)
  for (let s = max; s >= min; s -= 0.5) {
    if (widthOf(text, f, s, ls) <= maxW) return { lines: [text], size: s }
    if (words.length > 1) {
      let best = null
      for (let i = 1; i < words.length; i++) {
        const a = words.slice(0, i).join(' ')
        const b = words.slice(i).join(' ')
        const wmax = Math.max(widthOf(a, f, s, ls), widthOf(b, f, s, ls))
        if (!best || wmax < best.wmax) best = { lines: [a, b], wmax }
      }
      if (best.wmax <= maxW) return { lines: best.lines, size: s }
    }
  }
  // still too long at the smallest size: shrink the longest line until it fits
  const lines = words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [text]
  const longest = lines.reduce((a, b) => (widthOf(a, f, min, ls) > widthOf(b, f, min, ls) ? a : b))
  return { lines, size: fit(longest, f, maxW, min, 4, ls) }
}

function Type({ x, y, f, size, fill, anchor = 'start', ls = 0, upper = false, opacity, rotate, children }) {
  const text = upper ? String(children).toUpperCase() : String(children)
  return (
    <text
      x={rotate ? 0 : x}
      y={rotate ? 0 : y}
      transform={rotate ? `translate(${x} ${y}) rotate(${rotate})` : undefined}
      fontFamily={`'${f.family}'`}
      fontWeight={f.weight}
      fontSize={size}
      letterSpacing={ls ? `${ls}em` : undefined}
      textAnchor={anchor}
      fill={fill}
      opacity={opacity}
      style={{ fontVariantNumeric: 'tabular-nums' }}
    >
      {text}
    </text>
  )
}
// a fitted line: shrinks to maxW
function Line({ text, f, maxW, max, min = 7, ls = 0, upper = false, ...rest }) {
  if (!text) return null
  const t = upper ? text.toUpperCase() : text
  return <Type f={f} size={fit(t, f, maxW, max, min, ls)} ls={ls} {...rest}>{t}</Type>
}
// a label above a value, as on a real ticket (a long value takes two lines rather than spill over)
function Field({ x, y, label, value, ink, maxW }) {
  if (!value) return null
  const v = wrap(String(value), MONO, maxW, 12, 7.5)
  const lh = v.size * 1.25
  const y0 = y - (v.lines.length - 1) * lh
  return (
    <g>
      <Line text={label} f={LABEL} maxW={maxW} max={7.5} ls={0.16} upper x={x} y={y0 - 15} fill={ink} opacity={0.72} />
      {v.lines.map((t, i) => (
        <Type key={i} x={x} y={y0 + i * lh} f={MONO} size={v.size} fill={ink}>
          {t}
        </Type>
      ))}
    </g>
  )
}
// the row of fields along the foot: how many lines its longest value takes, and the top of its
// labels (what's above it is laid out to stay clear of that)
function fieldsRow(values, maxW, m) {
  let lines = 1
  let lh = 15
  for (const v of values) {
    if (!v) continue
    const r = wrap(String(v), MONO, maxW, 12, 7.5)
    if (r.lines.length > lines) {
      lines = r.lines.length
      lh = r.size * 1.25
    }
  }
  return { lines, top: H - m - (lines - 1) * lh - 22 }
}
// a barcode from the serial (the same serial, the same bars)
function Barcode({ x, y, w, h, seed, fill, vertical = false }) {
  let n = 0
  for (const ch of String(seed || 'x')) n = (n * 31 + ch.charCodeAt(0)) >>> 0
  const bars = []
  let at = 0
  const len = vertical ? h : w
  while (at < len) {
    n = (n * 1103515245 + 12345) >>> 0
    const thick = 1 + ((n >>> 8) % 3)
    const gap = 1 + ((n >>> 12) % 3)
    if (at + thick > len) break
    bars.push(vertical ? <rect key={at} x={x} y={y + at} width={w} height={thick} fill={fill} /> : <rect key={at} x={x + at} y={y} width={thick} height={h} fill={fill} />)
    at += thick + gap
  }
  return <g>{bars}</g>
}

export function Ticket({ design: d, words, className, style }) {
  const id = useId().replace(/:/g, '')
  const w = words || d
  const F = FACES[d.face] || FACES.condensed
  const S = d.stub ? 440 : W // the perforation, between the ticket and its stub
  const m = d.frame === 'none' ? 30 : 38 // the type's margin
  const mw = S - 2 * m
  const ink = d.ink || '#1A1A1A'
  const accent = d.accent || ink
  const r = d.edge === 'plain' ? 12 : 3

  // the paper's outline: white keeps paper, black cuts it away (holes, notches, scallops)
  const cuts = []
  if (d.stub && d.edge !== 'plain') {
    const step = d.edge === 'notched' ? 8 : 10
    const rr = d.edge === 'notched' ? 1.6 : 2.2
    for (let y = d.edge === 'notched' ? 20 : 9; y < H - (d.edge === 'notched' ? 16 : 4); y += step) cuts.push(<circle key={`p${y}`} cx={S} cy={y} r={rr} fill="#000" />)
  }
  if (d.stub && d.edge === 'notched') cuts.push(<circle key="n1" cx={S} cy={0} r={12} fill="#000" />, <circle key="n2" cx={S} cy={H} r={12} fill="#000" />)
  if (d.edge === 'scalloped') {
    for (let x = 7; x < W; x += 14) cuts.push(<circle key={`t${x}`} cx={x} cy={0} r={4.6} fill="#000" />, <circle key={`b${x}`} cx={x} cy={H} r={4.6} fill="#000" />)
    for (let y = 7; y < H; y += 14) cuts.push(<circle key={`l${y}`} cx={0} cy={y} r={4.6} fill="#000" />, <circle key={`r${y}`} cx={W} cy={y} r={4.6} fill="#000" />)
  }
  const frames = (x0, x1) =>
    d.frame === 'none' ? null : (
      <g fill="none" stroke={ink}>
        <rect x={x0 + 12} y={12} width={x1 - x0 - 24} height={H - 24} rx={3} strokeWidth={1.2} />
        {d.frame === 'double' ? <rect x={x0 + 17} y={17} width={x1 - x0 - 34} height={H - 34} rx={2} strokeWidth={0.7} /> : null}
      </g>
    )

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} style={style} role="img" aria-label={`${w.title || ''} ticket`}>
      <defs>
        <mask id={`m${id}`}>
          <rect x={0} y={0} width={W} height={H} rx={r} fill="#fff" />
          {cuts}
        </mask>
        <filter id={`g${id}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" stitchTiles="stitch" />
          <feColorMatrix type="matrix" values="0 0 0 0 0.24  0 0 0 0 0.21  0 0 0 0 0.17  0 0 0 1.1 -0.42" />
        </filter>
      </defs>
      <g mask={`url(#m${id})`}>
        <rect x={0} y={0} width={W} height={H} fill={d.paper || '#F3EBDD'} />
        {d.grain ? <rect x={0} y={0} width={W} height={H} filter={`url(#g${id})`} opacity={Math.min(1, d.grain * 0.7)} /> : null}
        {frames(0, S)}
        {d.stub ? frames(S, W) : null}
        {d.stub && d.edge === 'plain' ? <line x1={S} x2={S} y1={16} y2={H - 16} stroke={ink} strokeWidth={1} strokeDasharray="2 5" opacity={0.55} /> : null}
        {KINDS[d.kind] ? KINDS[d.kind]({ d, w, F, S, m, mw, ink, accent }) : null}
      </g>
    </svg>
  )
}

const KINDS = {
  cinema: ({ d, w, F, S, m, mw, ink, accent }) => {
    const cx = S / 2
    const hero = 'Admit One'
    const row = fieldsRow([w.date, w.time, w.seat, w.price], mw / 4 - 8, m)
    let heroSize = fit(F.upper ? hero.toUpperCase() : hero, F, mw, 72, 28, F.upper ? 0.04 : 0)
    const heroBase = Math.min(118 + heroSize * 0.3, row.top - 40) // the title (30 under it) clears the fields
    heroSize = Math.min(heroSize, (heroBase - (m + 30)) / 0.72) // and the hero clears the place above it
    return (
      <g>
        <Line text={w.subtitle} f={LABEL} maxW={mw} max={10} ls={0.16} upper x={cx} y={m + 18} anchor="middle" fill={ink} opacity={0.85} />
        <Line text={hero} f={F} maxW={mw} max={heroSize} min={heroSize} ls={F.upper ? 0.04 : 0} upper={F.upper} x={cx} y={heroBase} anchor="middle" fill={ink} />
        <Line text={w.title} f={F} maxW={mw} max={21} min={11} x={cx} y={heroBase + 30} anchor="middle" fill={accent} />
        {[
          ['Date', w.date],
          ['Time', w.time],
          ['Seat', w.seat],
          ['Price', w.price],
        ].map(([l, v], i) => (
          <Field key={l} x={m + (i * mw) / 4} y={H - m} label={l} value={v} ink={ink} maxW={mw / 4 - 8} />
        ))}
        {d.stub ? (
          <g>
            <Line text="Admit one" f={LABEL} maxW={H - 2 * m} max={9} ls={0.22} upper x={S + 58} y={H / 2} anchor="middle" rotate={-90} fill={ink} opacity={0.8} />
            <Line text={`No ${w.serial || ''}`} f={MONO} maxW={H - 2 * m} max={24} min={10} ls={0.06} x={S + 96} y={H / 2} anchor="middle" rotate={-90} fill={accent} />
          </g>
        ) : null}
      </g>
    )
  },
  concert: ({ d, w, F, S, m, mw, ink, accent }) => {
    // the headline, on one line or two, sized so the place under it stays clear of the fields
    const text = F.upper ? (w.title || '').toUpperCase() : w.title || ''
    const row = fieldsRow([w.seat, w.price, w.serial], mw / 3 - 10, m)
    const room = (n) => (row.top - 12 - 26 - (m + 22)) / (0.86 + (n - 1) * 1.02) // the biggest size n lines leave room for
    let head = wrap(text, F, mw, 58, 18, F.upper ? 0.02 : 0)
    if (head.size > room(head.lines.length)) head = wrap(text, F, mw, Math.min(58, room(2)), 18, F.upper ? 0.02 : 0)
    const lh = head.size * 1.02
    const top = m + 22 + head.size * 0.86
    return (
      <g>
        <Line text={[w.date, w.time].filter(Boolean).join(' · ')} f={LABEL} maxW={mw} max={10.5} ls={0.16} upper x={m} y={m + 12} fill={accent} />
        {head.lines.map((t, i) => (
          <Type key={i} x={m} y={top + i * lh} f={F} size={head.size} ls={F.upper ? 0.02 : 0} fill={ink}>
            {t}
          </Type>
        ))}
        <Line text={w.subtitle} f={BODY} maxW={mw} max={14} x={m} y={top + (head.lines.length - 1) * lh + 26} fill={ink} />
        {[
          ['Seat', w.seat],
          ['Price', w.price],
          ['No', w.serial],
        ].map(([l, v], i) => (
          <Field key={l} x={m + (i * mw) / 3} y={H - m} label={l} value={v} ink={ink} maxW={mw / 3 - 10} />
        ))}
        {d.stub ? (
          <g>
            <Barcode x={S + 26} y={m} w={36} h={H - 2 * m} seed={w.serial} fill={ink} vertical />
            <Line text={w.title} f={LABEL} maxW={H - 2 * m} max={10} ls={0.12} upper x={S + 86} y={H - m} rotate={-90} fill={ink} />
            <Line text={[w.date, w.seat].filter(Boolean).join(' · ')} f={MONO} maxW={H - 2 * m} max={10} x={S + 108} y={H - m} rotate={-90} fill={accent} />
          </g>
        ) : null}
      </g>
    )
  },
  train: ({ d, w, F, S, m, mw, ink, accent }) => {
    const half = mw / 2 - 22
    const from = F.upper ? (w.title || '').toUpperCase() : w.title || ''
    const to = F.upper ? (w.subtitle || '').toUpperCase() : w.subtitle || ''
    // both cities at one size, each on one line or two (a long one shrinks rather than spill over)
    const row = fieldsRow([w.date, w.price, w.serial], mw / 3 - 10, m)
    const cap = (n) => (row.top - 46 - (m + 24)) / (0.85 + (n - 1) * 1.05) // the time row (36 under) clears the fields
    let size = Math.min(wrap(from, F, half, 40, 10).size, wrap(to, F, half, 40, 10).size)
    let A = wrap(from, F, half, size, Math.min(10, size))
    let B = wrap(to, F, half, size, Math.min(10, size))
    if (size > cap(Math.max(A.lines.length, B.lines.length))) {
      size = cap(Math.max(A.lines.length, B.lines.length))
      A = wrap(from, F, half, size, Math.min(10, size))
      B = wrap(to, F, half, size, Math.min(10, size))
    }
    const cityY = m + 24 + size * 0.85
    const below = (Math.max(A.lines.length, B.lines.length) - 1) * size * 1.05
    const xTo = m + mw / 2 + 22
    return (
      <g>
        <Line text="From" f={LABEL} maxW={half} max={8} ls={0.18} upper x={m} y={m + 10} fill={ink} opacity={0.72} />
        <Line text="To" f={LABEL} maxW={half} max={8} ls={0.18} upper x={xTo} y={m + 10} fill={ink} opacity={0.72} />
        {A.lines.map((t, i) => (
          <Type key={`a${i}`} x={m} y={cityY + i * size * 1.05} f={F} size={A.size} fill={ink}>
            {t}
          </Type>
        ))}
        {B.lines.map((t, i) => (
          <Type key={`b${i}`} x={xTo} y={cityY + i * size * 1.05} f={F} size={B.size} fill={ink}>
            {t}
          </Type>
        ))}
        <g stroke={accent} strokeWidth={1.6} fill="none" strokeLinecap="round">
          <line x1={m + mw / 2 - 12} x2={m + mw / 2 + 10} y1={cityY - size * 0.32} y2={cityY - size * 0.32} />
          <path d={`M ${m + mw / 2 + 4} ${cityY - size * 0.32 - 5} l 6 5 l -6 5`} />
        </g>
        <Line text={w.time} f={MONO} maxW={mw} max={18} x={m} y={cityY + below + 36} fill={accent} />
        {[
          ['Date', w.date],
          ['Price', w.price],
          ['Ticket', w.serial],
        ].map(([l, v], i) => (
          <Field key={l} x={m + (i * mw) / 3} y={H - m} label={l} value={v} ink={ink} maxW={mw / 3 - 10} />
        ))}
        {d.stub
          ? (() => {
              const sw = W - S - 2 * 24
              const seat = wrap(w.seat || '', MONO, sw, 13, 8)
              return (
                <g>
                  <Line text="Coach · Seat" f={LABEL} maxW={sw} max={8} ls={0.16} upper x={S + 24} y={m + 10} fill={ink} opacity={0.72} />
                  {seat.lines.map((t, i) => (
                    <Type key={i} x={S + 24} y={m + 30 + i * seat.size * 1.3} f={MONO} size={seat.size} fill={ink}>
                      {t}
                    </Type>
                  ))}
                  <Barcode x={S + 24} y={H - m - 40} w={sw} h={40} seed={w.serial} fill={ink} />
                </g>
              )
            })()
          : null}
      </g>
    )
  },
  raffle: ({ d, w, F, S, m, mw, ink, accent }) => {
    const title = wrap(F.upper ? (w.title || '').toUpperCase() : w.title || '', F, mw, 44, 18)
    const top = m + title.size * 0.86
    return (
      <g>
        {title.lines.map((t, i) => (
          <Type key={i} x={m} y={top + i * title.size * 1.02} f={F} size={title.size} fill={ink}>
            {t}
          </Type>
        ))}
        <Line text={w.subtitle} f={BODY} maxW={mw} max={13} x={m} y={top + (title.lines.length - 1) * title.size * 1.02 + 22} fill={ink} />
        <Line text={`No ${w.serial || ''}`} f={MONO} maxW={mw} max={46} min={18} ls={0.04} x={m} y={H - m - 22} fill={accent} />
        <Line text={[w.time, w.price && `${w.price} a ticket`, w.date].filter(Boolean).join(' · ')} f={LABEL} maxW={mw} max={9} ls={0.12} upper x={m} y={H - m} fill={ink} opacity={0.8} />
        {d.stub ? (
          <g>
            <Line text={`No ${w.serial || ''}`} f={MONO} maxW={W - S - 48} max={22} min={10} x={S + 24} y={m + 18} fill={accent} />
            {['Name', 'Phone'].map((l, i) => (
              <g key={l}>
                <Line text={l} f={LABEL} maxW={W - S - 48} max={8} ls={0.16} upper x={S + 24} y={m + 62 + i * 52} fill={ink} opacity={0.72} />
                <line x1={S + 24} x2={W - 24} y1={m + 84 + i * 52} y2={m + 84 + i * 52} stroke={ink} strokeWidth={1} strokeDasharray="1.5 3.5" />
              </g>
            ))}
          </g>
        ) : null}
      </g>
    )
  },
}
