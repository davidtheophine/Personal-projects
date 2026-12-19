import type { CSSProperties } from "react"
import type { Bag } from "../../brew/types"
import s from "./home.module.css"

/** Ondo's colour, and the coffee's: ruby is filter coffee held to the light; it darkens toward richer */
export const RUBY = "#B81D3A"
export const RUBY_DARK = "#FF5470"
export const ATTN = "#0A7CFF"

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const mix = (a: string, b: string, t: number) => {
  const A = hex(a)
  const B = hex(b)
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",")})`
}
/** The brew's colour at a strength 0 (brighter) – 1 (richer) */
export const brewColour = (v: number) => (v <= 0.5 ? mix("#8E1F2C", "#4A1714", v / 0.5) : mix("#4A1714", "#1A0C0A", (v - 0.5) / 0.5))

/** The numbers one step down: what the taste does to the bag's recipe */
export function recipeAt(bag: Bag, strength: number) {
  const d = strength - 0.5
  const temp = bag.recipe.tempC + Math.round(d * 2)
  const base = parseFloat(bag.recipe.ratio.split(":")[1])
  const ratio = (base - d * 2).toFixed(1).replace(/\.0$/, "")
  return { temp, ratio: `1:${ratio}`, grind: bag.recipe.grind }
}

/* ---------- the status bar, in ink ---------- */
export function StatusBar({ dark, island = true }: { dark?: boolean; island?: boolean }) {
  const c = dark ? "#fff" : "#000"
  return (
    <div className={s.status} style={{ color: c }} aria-hidden>
      <span className={s.statusTime}>9:41</span>
      {island && <span className={s.island} />}
      <span className={s.statusLevels}>
        <svg width="19" height="12" viewBox="0 0 19 12" fill={c}>
          <rect x="0" y="7.5" width="3.2" height="4.5" rx="0.9" />
          <rect x="5" y="5" width="3.2" height="7" rx="0.9" />
          <rect x="10" y="2.5" width="3.2" height="9.5" rx="0.9" />
          <rect x="15" y="0" width="3.2" height="12" rx="0.9" />
        </svg>
        <svg width="17" height="12" viewBox="0 0 17 12" fill={c}>
          <path d="M8.5 2.3c2.4 0 4.6.9 6.3 2.5l1.2-1.2A10.6 10.6 0 0 0 8.5.6 10.6 10.6 0 0 0 1 3.6l1.2 1.2a9 9 0 0 1 6.3-2.5Z" />
          <path d="M8.5 5.6c1.5 0 2.9.6 4 1.6l1.2-1.2a7.3 7.3 0 0 0-10.4 0l1.2 1.2a5.6 5.6 0 0 1 4-1.6Z" />
          <path d="M8.5 8.9c.6 0 1.2.2 1.7.7L8.5 11.3 6.8 9.6c.5-.5 1.1-.7 1.7-.7Z" />
        </svg>
        <svg width="27" height="13" viewBox="0 0 27 13">
          <rect x="0.5" y="0.5" width="23" height="12" rx="3.8" fill="none" stroke={c} strokeOpacity="0.36" />
          <rect x="2" y="2" width="20" height="9" rx="2.5" fill={c} />
          <path d="M25 4.4v4.2c.8-.3 1.4-1.1 1.4-2.1s-.6-1.8-1.4-2.1Z" fill={c} fillOpacity="0.4" />
        </svg>
      </span>
    </div>
  )
}

/* ---------- glyphs, drawn on SF Symbols' grid (filled, regular weight) ---------- */
export function Glyph({ name, size = 20, color = "currentColor", style }: { name: GlyphName; size?: number; color?: string; style?: CSSProperties }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} style={style} aria-hidden>
      {GLYPHS[name]()}
    </svg>
  )
}
type GlyphName = keyof typeof GLYPHS
const GLYPHS = {
  /** Ondo, as an accessory symbol: hopper, column with its round control, carafe */
  ondo: () => (
    <>
      <path d="M6.6 2.4h10.8c.4 0 .7.3.6.7l-.8 3.9H6.8L6 3.1c-.1-.4.2-.7.6-.7Z" />
      <path
        fillRule="evenodd"
        d="M8.6 7.8h6.8a4 4 0 0 1 4 4v8.6a1.2 1.2 0 0 1-1.2 1.2H5.8a1.2 1.2 0 0 1-1.2-1.2v-8.6a4 4 0 0 1 4-4Zm3.4 1.4a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm-3.6 5.4a1 1 0 0 0-1 1v5.1h9.2v-5.1a1 1 0 0 0-1-1H8.4Z"
      />
      <path d="M9.4 16.6h5.2l-.3 3.3a.7.7 0 0 1-.7.6h-3.2a.7.7 0 0 1-.7-.6l-.3-3.3Z" />
    </>
  ),
  drop: () => <path d="M12 2.6c.3 0 .6.2.8.5 1.3 2 5.7 7.6 5.7 11.4a6.5 6.5 0 0 1-13 0c0-3.8 4.4-9.4 5.7-11.4.2-.3.5-.5.8-.5Z" />,
  bean: () => (
    <path
      fillRule="evenodd"
      d="M15.9 3.4c3.3 1.4 4.6 6 2.8 10.4-1.8 4.4-6 7-9.4 5.7-3.3-1.4-4.6-6-2.8-10.4 1.8-4.4 6-7 9.4-5.7Zm-1.5 2.2c-.6 1.6-.7 3-.5 4.4.3 1.6.2 3-.6 4.6a7 7 0 0 1-3.1 3.2l.3.6a7.7 7.7 0 0 0 3.5-3.5c.9-1.8 1-3.4.7-5.1-.2-1.2-.1-2.5.4-3.9l-.7-.3Z"
    />
  ),
  care: () => <path d="M12 2.5 13.9 8l5.6 1.9-5.6 1.9L12 17.4l-1.9-5.6L4.5 9.9 10.1 8 12 2.5Zm6.2 11.3.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9.9-2.6Z" />,
  clock: () => <path fillRule="evenodd" d="M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19Zm0 3.7a.9.9 0 0 0-.9.9V12c0 .3.1.5.3.7l3.2 3.2a.9.9 0 0 0 1.3-1.3l-2.9-2.9V7.1a.9.9 0 0 0-1-.9Z" />,
  sliders: () => (
    <path d="M7 3a1 1 0 0 1 1 1v6.1a3 3 0 0 1 0 5.8V20a1 1 0 1 1-2 0v-4.1a3 3 0 0 1 0-5.8V4a1 1 0 0 1 1-1Zm10 0a1 1 0 0 1 1 1v2.1a3 3 0 0 1 0 5.8V20a1 1 0 1 1-2 0v-8.1a3 3 0 0 1 0-5.8V4a1 1 0 0 1 1-1Z" />
  ),
  plus: () => <path d="M12 4.5c.6 0 1 .4 1 1V11h5.5a1 1 0 1 1 0 2H13v5.5a1 1 0 1 1-2 0V13H5.5a1 1 0 1 1 0-2H11V5.5c0-.6.4-1 1-1Z" />,
  more: () => (
    <>
      <circle cx="5.5" cy="12" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="18.5" cy="12" r="1.8" />
    </>
  ),
  close: () => <path d="M6.3 6.3a1 1 0 0 1 1.4 0L12 10.6l4.3-4.3a1 1 0 1 1 1.4 1.4L13.4 12l4.3 4.3a1 1 0 0 1-1.4 1.4L12 13.4l-4.3 4.3a1 1 0 0 1-1.4-1.4l4.3-4.3-4.3-4.3a1 1 0 0 1 0-1.4Z" />,
  chevron: () => <path d="M9.3 5.3a1 1 0 0 1 1.4 0l6 6a1 1 0 0 1 0 1.4l-6 6a1 1 0 0 1-1.4-1.4l5.3-5.3-5.3-5.3a1 1 0 0 1 0-1.4Z" />,
  back: () => <path d="M14.7 5.3a1 1 0 0 1 0 1.4L9.4 12l5.3 5.3a1 1 0 0 1-1.4 1.4l-6-6a1 1 0 0 1 0-1.4l6-6a1 1 0 0 1 1.4 0Z" />,
  check: () => <path d="M19.7 6.3a1 1 0 0 1 0 1.4l-9.5 9.5a1 1 0 0 1-1.4 0l-4.5-4.5a1 1 0 1 1 1.4-1.4l3.8 3.8 8.8-8.8a1 1 0 0 1 1.4 0Z" />,
  stop: () => <rect x="6.5" y="6.5" width="11" height="11" rx="2.2" />,
  play: () => <path d="M8 5.2c0-.8.9-1.3 1.6-.9l9.3 6c.6.4.6 1.3 0 1.7l-9.3 6c-.7.4-1.6-.1-1.6-.9V5.2Z" />,
  house: () => <path d="M11.3 3.3a1 1 0 0 1 1.4 0l8 7.4a1 1 0 0 1-1.4 1.5l-.3-.3V19a2 2 0 0 1-2 2h-2.5v-5.2a1 1 0 0 0-1-1h-3a1 1 0 0 0-1 1V21H7a2 2 0 0 1-2-2v-7.1l-.3.3a1 1 0 0 1-1.4-1.5l8-7.4Z" />,
  bulb: () => <path d="M12 2.5a6.5 6.5 0 0 1 3.9 11.7c-.6.5-.9 1.1-.9 1.8v.5H9v-.5c0-.7-.3-1.3-.9-1.8A6.5 6.5 0 0 1 12 2.5ZM9 18h6v.8a2.2 2.2 0 0 1-2.2 2.2h-1.6A2.2 2.2 0 0 1 9 18.8V18Z" />,
  pendant: () => <path d="M11.2 2h1.6v5.2c3.6.4 6.4 3.3 6.7 6.8H4.5c.3-3.5 3.1-6.4 6.7-6.8V2Zm-1.6 13.5h4.8a2.4 2.4 0 0 1-4.8 0Z" />,
  blind: () => <path d="M4 3h16a1 1 0 1 1 0 2h-1v12h-6.2v1.4a1.6 1.6 0 1 1-1.6 0V17H5V5H4a1 1 0 1 1 0-2Zm3 4v1.6h10V7H7Zm0 3.4V12h10v-1.6H7Zm0 3.4v1.6h10v-1.6H7Z" />,
  scan: () => (
    <path d="M4 8V6a2 2 0 0 1 2-2h2a1 1 0 0 0 0-2H6a4 4 0 0 0-4 4v2a1 1 0 0 0 2 0Zm12-6a1 1 0 1 0 0 2h2a2 2 0 0 1 2 2v2a1 1 0 1 0 2 0V6a4 4 0 0 0-4-4h-2ZM4 16a1 1 0 1 0-2 0v2a4 4 0 0 0 4 4h2a1 1 0 1 0 0-2H6a2 2 0 0 1-2-2v-2Zm18 0a1 1 0 1 0-2 0v2a2 2 0 0 1-2 2h-2a1 1 0 1 0 0 2h2a4 4 0 0 0 4-4v-2ZM6 11h12a1 1 0 1 1 0 2H6a1 1 0 1 1 0-2Z" />
  ),
}

/**
 * The tile's icon disc. It is the machine's own front control: the disc you press, the thin ring that lights only for
 * state. Off: a grey disc. Ready: an ink glyph on white. Brewing: ruby, with the ring running round as it pours.
 */
export function Disc({
  size = 44,
  mode,
  progress,
  dark,
}: {
  size?: number
  mode: "off" | "ready" | "brewing" | "done" | "attention"
  progress?: number
  dark?: boolean
}) {
  const ring = size + 10
  const R = ring / 2 - 1.5
  const C = 2 * Math.PI * R
  const lit = mode === "brewing" || mode === "done"
  const fill = mode === "brewing" || mode === "done" ? (dark ? RUBY_DARK : RUBY) : mode === "attention" ? ATTN : mode === "ready" ? (dark ? "rgba(255,255,255,.92)" : "#fff") : dark ? "rgba(255,255,255,.14)" : "rgba(120,120,128,.16)"
  const glyph = mode === "ready" ? "#000" : mode === "off" ? (dark ? "rgba(255,255,255,.6)" : "rgba(60,60,67,.55)") : "#fff"
  const p = mode === "done" ? 1 : Math.max(0, Math.min(1, progress ?? 0))
  return (
    <span className={s.disc} style={{ width: ring, height: ring }}>
      {lit && (
        <svg className={s.discRing} width={ring} height={ring} viewBox={`0 0 ${ring} ${ring}`} aria-hidden>
          <circle cx={ring / 2} cy={ring / 2} r={R} fill="none" stroke={dark ? "rgba(255,255,255,.16)" : "rgba(184,29,58,.16)"} strokeWidth="2" />
          <circle
            cx={ring / 2}
            cy={ring / 2}
            r={R}
            fill="none"
            stroke={dark ? RUBY_DARK : RUBY}
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray={`${C * p} ${C}`}
            transform={`rotate(-90 ${ring / 2} ${ring / 2})`}
          />
        </svg>
      )}
      <span
        className={s.discFace}
        style={{ width: size, height: size, background: fill, boxShadow: mode === "ready" && !dark ? "0 0 0 0.5px rgba(0,0,0,.06), 0 1px 2px rgba(0,0,0,.08)" : undefined }}
      >
        <Glyph name={mode === "attention" ? "drop" : "ondo"} size={size * 0.56} color={glyph} />
      </span>
    </span>
  )
}

/* ---------- the bag, as the roaster printed it ---------- */
export function Pouch({ bag, width = 84 }: { bag: Bag; width?: number }) {
  const { colour, ink } = bag.label
  const h = width * (112 / 84)
  return (
    <svg width={width} height={h} viewBox="0 0 84 112" className={s.pouch} aria-hidden>
      <defs>
        <linearGradient id={`fold${bag.id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.1" />
          <stop offset="0.18" stopColor="#fff" stopOpacity="0.12" />
          <stop offset="0.5" stopColor="#000" stopOpacity="0" />
          <stop offset="0.86" stopColor="#000" stopOpacity="0.06" />
          <stop offset="1" stopColor="#000" stopOpacity="0.16" />
        </linearGradient>
        <clipPath id={`bag${bag.id}`}>
          <path d="M6 4h72l2 98a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6Z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#bag${bag.id})`}>
        <rect width="84" height="112" fill={colour} />
        <g fill={ink} opacity={bag.id === "hambela" ? 0.9 : 0.86}>
          <Motif id={bag.id} />
        </g>
        <rect width="84" height="112" fill={`url(#fold${bag.id})`} />
        <rect x="0" y="4" width="84" height="9" fill="#000" opacity="0.08" />
        {Array.from({ length: 20 }, (_, i) => (
          <rect key={i} x={6 + i * 3.6} y="4" width="1.2" height="9" fill="#000" opacity="0.1" />
        ))}
      </g>
      <path d="M6 4h72l2 98a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6Z" fill="none" stroke="#000" strokeOpacity="0.1" strokeWidth="0.75" />
    </svg>
  )
}

function Motif({ id }: { id: Bag["id"] }) {
  if (id === "geisha") {
    // a jasmine flower: five round petals
    const cx = 50
    const cy = 64
    return (
      <>
        {Array.from({ length: 5 }, (_, i) => {
          const a = (i / 5) * Math.PI * 2 - Math.PI / 2
          return <circle key={i} cx={cx + Math.cos(a) * 15} cy={cy + Math.sin(a) * 15} r="11.5" />
        })}
        <circle cx={cx} cy={cy} r="6" fill="#F2D649" />
      </>
    )
  }
  if (id === "hambela") {
    // a cluster of berries: overlapping circles
    const pts = [
      [30, 52, 11],
      [50, 48, 12],
      [41, 66, 12],
      [62, 64, 10],
      [28, 76, 9],
      [53, 82, 11],
      [70, 84, 8],
    ]
    return (
      <>
        {pts.map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} opacity={0.55 + (i % 3) * 0.2} />
        ))}
      </>
    )
  }
  // a hibiscus: a wide five-petal star
  const cx = 44
  const cy = 66
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2
    const r = i % 2 === 0 ? 30 : 13
    return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`
  })
  return (
    <>
      <polygon points={pts.join(" ")} />
      <circle cx={cx} cy={cy} r="4.5" fill="#F0468C" />
    </>
  )
}

/** The dial-in, as three marks: how many tastings the calibration has */
export function DialIn({ bag }: { bag: Bag }) {
  const n = Math.min(3, bag.dialIn.tastings)
  return (
    <span className={s.dialIn}>
      <span className={s.dialInMarks} aria-hidden>
        {[0, 1, 2].map((i) => (
          <i key={i} className={i < n ? s.markOn : s.markOff} />
        ))}
      </span>
      {bag.dialIn.word}
    </span>
  )
}
