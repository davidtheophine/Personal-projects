import { useId } from "react"
import type { BagId } from "../../brew/types"

/**
 * The three bag covers, drawn as record sleeves: one flat colour field (the roaster's), one big graphic form cropped
 * by the edge, and the roaster's own small wordmark in its own face. Vectors on a 100-unit square, so the same sleeve
 * is the 44 pt thumbnail in the bar and the 354 pt hero. A faint print grain (Figma: Noise, mono, 6%) sits on top.
 * The lower left is kept clear of the forms: the app prints the coffee's name there, straight on the flat field.
 */
export function Sleeve({ id, size, radius = 0, grain = true }: { id: BagId; size: number | string; radius?: number; grain?: boolean }) {
  const uid = useId().replace(/:/g, "")
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: "block", borderRadius: radius }} aria-hidden>
      <defs>
        <clipPath id={`c${uid}`}>
          <rect width="100" height="100" />
        </clipPath>
        <filter id={`g${uid}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="2.4" numOctaves="2" seed="7" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncA type="table" tableValues="0 0.11" />
          </feComponentTransfer>
        </filter>
      </defs>
      <g clipPath={`url(#c${uid})`}>
        {id === "geisha" && <Geisha />}
        {id === "hambela" && <Hambela />}
        {id === "pink" && <Pink />}
        {grain && <rect width="100" height="100" filter={`url(#g${uid})`} style={{ mixBlendMode: "multiply" }} />}
      </g>
    </svg>
  )
}

const petals = (cx: number, cy: number, d: number, turn: number) =>
  Array.from({ length: 5 }, (_, k) => {
    const a = ((turn + k * 72 - 90) * Math.PI) / 180
    return { x: cx + d * Math.cos(a), y: cy + d * Math.sin(a), deg: turn + k * 72 }
  })

/** Kite Hill Coffee: a jasmine of five round petals, flown off the top corner on a kite's string, which comes in from the foot on the right, clear of the name */
function Geisha() {
  const ink = "#141414"
  return (
    <>
      <rect width="100" height="100" fill="#F2D649" />
      <path d="M 93 104 C 88 84, 80 62, 72 44" fill="none" stroke={ink} strokeWidth="0.55" />
      {petals(69, 29, 16.5, 12).map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="14.6" fill={ink} />
      ))}
      <circle cx="69" cy="29" r="6.4" fill="#F2D649" />
      <circle cx="69" cy="29" r="2.1" fill="#FFFFFF" />
      <text x="7" y="15.5" fill={ink} style={{ font: "italic 400 10px 'Instrument Serif'", letterSpacing: "-0.1px" }}>
        Kite Hill
      </text>
      <text x="7.4" y="21.4" fill={ink} style={{ font: "400 3.6px 'Instrument Serif'" }}>
        Finca Las Nubes, Boquete
      </text>
    </>
  )
}

/** Northline Roasters: a cluster of berries, overprinted in two inks so the overlaps go deeper, under one north line */
function Hambela() {
  const deep = "#1C1488"
  const light = "#9B92FF"
  const berries: [number, number, number, string][] = [
    [41, 42, 14, light],
    [59, 37, 12, deep],
    [52, 55, 13, deep],
    [30, 57, 10.5, light],
    [68, 54, 9.5, light],
    [45, 70, 7.5, light],
    [61, 69, 6.5, deep],
    [24, 42, 7, deep],
    [75, 40, 6, light],
  ]
  return (
    <>
      <rect width="100" height="100" fill="#4B3FD9" />
      <line x1="6" y1="14" x2="94" y2="14" stroke="#FFFFFF" strokeWidth="0.45" />
      <text x="6" y="10.6" fill="#FFFFFF" style={{ font: "500 4.4px 'Geist Mono'", letterSpacing: "0.1px" }}>
        Northline
      </text>
      <text x="94" y="10.6" fill="#FFFFFF" textAnchor="end" style={{ font: "400 4.4px 'Geist Mono'" }}>
        Guji 2,100 m
      </text>
      <path d="M 56 29 C 58 22, 64 18.5, 72 18.5" fill="none" stroke="#FFFFFF" strokeWidth="0.6" />
      <path d="M 72 18.5 C 76 14.5, 82 15.5, 84 19 C 80 22, 75 21.5, 72 18.5 Z" fill="#FFFFFF" />
      {berries.map(([x, y, r, f], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill={f} style={{ mixBlendMode: "multiply" }} />
      ))}
    </>
  )
}

/** Low Tide Coffee: a hibiscus, a wide five-petal star turned off square, its stamen reaching out of the flower */
function Pink() {
  const ink = "#141414"
  const cx = 57
  const cy = 41
  return (
    <>
      <rect width="100" height="100" fill="#F0468C" />
      <g transform={`rotate(14 ${cx} ${cy})`}>
        {petals(cx, cy, 19, 0).map((p, i) => (
          <ellipse key={i} cx={p.x} cy={p.y} rx="17" ry="22" fill="#FF9DC4" transform={`rotate(${p.deg} ${p.x} ${p.y})`} />
        ))}
        {petals(cx, cy, 6.5, 36).map((p, i) => (
          <ellipse key={`i${i}`} cx={p.x} cy={p.y} rx="5" ry="9" fill="#A20B4E" transform={`rotate(${p.deg} ${p.x} ${p.y})`} />
        ))}
        <circle cx={cx} cy={cy} r="4.2" fill={ink} />
      </g>
      <path d={`M ${cx} ${cy} C ${cx + 8} ${cy - 6}, ${cx + 14} ${cy - 15}, ${cx + 19} ${cy - 25}`} fill="none" stroke={ink} strokeWidth="0.9" strokeLinecap="round" />
      {[
        [cx + 19, cy - 25],
        [cx + 22, cy - 23],
        [cx + 17, cy - 28.5],
        [cx + 21.5, cy - 27.5],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="1.35" fill="#FFFFFF" />
      ))}
      <text x="7" y="12.5" fill={ink} style={{ font: "800 6px 'Archivo'", fontStretch: "125%", letterSpacing: "0.2px" }}>
        LOW TIDE
      </text>
      <text x="7" y="17.6" fill={ink} style={{ font: "500 3.4px 'Archivo'", fontStretch: "100%" }}>
        Huila, Colombia
      </text>
    </>
  )
}
