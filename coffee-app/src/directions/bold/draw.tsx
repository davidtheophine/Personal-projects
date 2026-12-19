import { createContext, useContext, useId, type CSSProperties, type ReactNode } from "react"
import { motion, useReducedMotion } from "motion/react"
import type { Bag } from "../../brew/types"

/**
 * The drawing system, hand-written SVG. One rule set for everything Ondo draws:
 * an even ink line (3 px at 64 px and up, 2 px below), flat fills from four (paper, mist, green, ink; a bag's own
 * colour only inside a bag), and a hard offset shadow of the silhouette (−6, 6 at 64 px and up, −4, 4 at 40–64 px),
 * 0 blur. Strokes and shadows are set in screen pixels, so a drawing keeps the rules at any size.
 */
export const INK = "#0E0E0E"
export const PAPER = "#FFFFFF"
export const MIST = "#E6E6E6"
export const GREEN = "#1ED46A"

/** user units per screen pixel inside the current drawing */
const K = createContext(1)
const useK = () => useContext(K)

export type ShadowRule = "auto" | "none" | number

export function Svg({ w, vb, children, over, shadow = "auto", line, className, style, label }: { w: number; vb: [number, number]; children: ReactNode; over?: ReactNode; shadow?: ShadowRule; line?: number; className?: string; style?: CSSProperties; label?: string }) {
  const id = "sh" + useId().replace(/[^a-zA-Z0-9]/g, "")
  const k = vb[0] / w
  const lw = line ?? (w >= 64 ? 3 : 2)
  const off = shadow === "none" ? 0 : typeof shadow === "number" ? shadow : w >= 64 ? 6 : w >= 40 ? 4 : 0
  const h = (w * vb[1]) / vb[0]
  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${vb[0]} ${vb[1]}`}
      fill="none"
      stroke={INK}
      strokeWidth={lw * k}
      strokeLinecap="round"
      strokeLinejoin="round"
      overflow="visible"
      className={className}
      style={{ display: "block", flex: "none", ...style }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {off > 0 && (
        <defs>
          <filter id={id} x="-25%" y="-25%" width="150%" height="150%">
            <feDropShadow dx={-off * k} dy={off * k} stdDeviation="0" floodColor={INK} floodOpacity="1" />
          </filter>
        </defs>
      )}
      <K.Provider value={k}>
        <g filter={off > 0 ? `url(#${id})` : undefined}>{children}</g>
        {over}
      </K.Provider>
    </svg>
  )
}

/** a wave line across [x0, x1] at y, as the top of water */
function wave(x0: number, x1: number, y: number, amp = 2.4, step = 14) {
  let d = `M${x0} ${y}`
  let up = true
  for (let x = x0; x < x1; x += step) {
    const nx = Math.min(x1, x + step)
    d += ` Q${(x + nx) / 2} ${y + (up ? -amp : amp)} ${nx} ${y}`
    up = !up
  }
  return d
}

export type Ring = "lit" | "off" | "dashed" | number

/**
 * The machine, front on: smoked-glass hopper with its beans, the clear tank behind (its water visible either side),
 * the column with its one round control and state ring, the bay, the carafe on the flat base.
 */
export function Machine({ w = 200, ring = "lit", coffee = 0, water = 0.73, beans = 0.32, drip = false, dryTank = false, shadow }: { w?: number; ring?: Ring; coffee?: number; water?: number; beans?: number; drip?: boolean; dryTank?: boolean; shadow?: ShadowRule }) {
  return (
    <Svg w={w} vb={[200, 290]} shadow={shadow} label="The machine">
      <MachineBody ring={ring} coffee={coffee} water={water} beans={beans} drip={drip} dryTank={dryTank} />
    </Svg>
  )
}

function MachineBody({ ring, coffee, water, beans, drip, dryTank }: { ring: Ring; coffee: number; water: number; beans: number; drip: boolean; dryTank: boolean }) {
  const k = useK()
  const id = "m" + useId().replace(/[^a-zA-Z0-9]/g, "")
  const lw = 3 * k
  // tank 88..248, water from the bottom
  const wy = 246 - Math.max(0, Math.min(1, water)) * 146
  // carafe interior 204..266
  const cy = 265 - Math.max(0, Math.min(1, coffee)) * 52
  const rows = Math.min(4, Math.ceil(Math.max(0, beans) * 4))
  const hopperL = (y: number) => 54 + ((y - 22) * 12) / 58
  const beanRows = [73, 64, 55, 46].slice(0, rows)
  const ringR = 19
  const dash = `${6 * k} ${5 * k}`
  return (
    <>
      <defs>
        <clipPath id={`${id}t`}>
          <rect x="30" y="88" width="140" height="160" rx="10" />
        </clipPath>
        <clipPath id={`${id}c`}>
          <path d={CARAFE} />
        </clipPath>
        <clipPath id={`${id}h`}>
          <path d="M54 22 H146 L134 80 H66 Z" />
        </clipPath>
      </defs>
      {/* tank, behind */}
      <rect x="30" y="88" width="140" height="160" rx="10" fill={PAPER} stroke="none" />
      <g clipPath={`url(#${id}t)`}>
        <rect x="30" y={wy} width="140" height={250 - wy} fill={MIST} stroke="none" />
        <path d={wave(30, 170, wy)} />
      </g>
      <rect x="30" y="88" width="140" height="160" rx="10" strokeDasharray={dryTank ? dash : undefined} />
      <path d="M38 100 V118 M45 100 V106" />
      {/* hopper: lid, smoked glass, beans, glint */}
      <rect x="62" y="10" width="76" height="12" rx="5" fill={PAPER} />
      <path d="M54 22 H146 L134 80 H66 Z" fill={INK} />
      <g clipPath={`url(#${id}h)`}>
        {beanRows.map((y, r) => {
          const l = hopperL(y) + 9
          const span = 200 - 2 * l
          const n = Math.max(2, Math.floor(span / 14))
          return Array.from({ length: n }, (_, i) => {
            const x = l + (span / (n - 1)) * i + (r % 2 ? 3 : -3)
            const a = (i + r) % 2 ? 28 : -24
            return (
              <g key={`${r}-${i}`} transform={`translate(${x} ${y}) rotate(${a})`}>
                <ellipse rx="6.2" ry="4.4" fill={PAPER} strokeWidth={2 * k} />
                <path d="M-3.6 0 Q0 -1.6 3.6 0" strokeWidth={1.6 * k} />
              </g>
            )
          })
        })}
      </g>
      <path d="M62 30 L66 52" stroke={PAPER} />
      {/* neck */}
      <rect x="80" y="80" width="40" height="10" fill={PAPER} />
      {/* column */}
      <rect x="58" y="86" width="84" height="186" rx="12" fill={PAPER} />
      {/* the control and its ring */}
      <circle cx="100" cy="132" r="27" fill={PAPER} />
      {ring === "off" && <circle cx="100" cy="132" r={ringR} stroke={MIST} strokeWidth={6 * k} />}
      {ring === "lit" && <circle cx="100" cy="132" r={ringR} stroke={GREEN} strokeWidth={6 * k} />}
      {ring === "dashed" && <circle cx="100" cy="132" r={ringR} stroke={GREEN} strokeWidth={6 * k} strokeLinecap="butt" pathLength={24} strokeDasharray="1.6 1.4" />}
      {typeof ring === "number" && (
        <>
          <circle cx="100" cy="132" r={ringR} stroke={MIST} strokeWidth={6 * k} />
          <circle cx="100" cy="132" r={ringR} stroke={GREEN} strokeWidth={6 * k} pathLength={1} strokeDasharray={`${Math.max(0.001, ring)} 1`} strokeLinecap="butt" transform="rotate(-90 100 132)" />
        </>
      )}
      <circle cx="100" cy="132" r="11" fill={PAPER} />
      {/* the bay, the spout */}
      <path d="M68 196 Q68 186 78 186 H122 Q132 186 132 196 V268 H68 Z" fill={MIST} />
      <rect x="92" y="184" width="16" height="9" rx="3" fill={PAPER} />
      {drip && <path d={`M100 199 V${Math.max(200, cy - 4)}`} strokeDasharray={`${0.1 * k} ${7 * k}`} strokeWidth={4 * k} />}
      {/* carafe: glass, coffee, handle, glints */}
      <path d="M126 226 H134 Q142 226 142 234 V248 Q142 256 134 256 H126" strokeWidth={9 * k} />
      <path d="M126 226 H134 Q142 226 142 234 V248 Q142 256 134 256 H126" stroke={PAPER} strokeWidth={3 * k} />
      <path d={CARAFE} fill={PAPER} />
      <g clipPath={`url(#${id}c)`}>
        {coffee > 0 && <rect x="60" y={cy} width="80" height="80" fill={INK} stroke="none" />}
      </g>
      <path d={CARAFE} />
      {coffee < 0.55 && <path d="M80 232 V240" />}
      {coffee > 0.3 && <path d="M80 248 V256" stroke={PAPER} />}
      <path d="M86 204 H114" strokeWidth={lw} />
      {/* base */}
      <rect x="42" y="266" width="116" height="14" rx="6" fill={PAPER} />
    </>
  )
}
const CARAFE = "M88 204 H112 V211 C112 217 128 220 128 236 V258 Q128 266 120 266 H80 Q72 266 72 258 V236 C72 220 88 217 88 211 Z"

/** A bag: stand-up pouch in the roaster's colour, folded top with its tin tie, the valve, the roaster's motif */
export function BagArt({ bag, w = 110, shadow }: { bag: Bag; w?: number; shadow?: ShadowRule }) {
  return (
    <Svg w={w} vb={[120, 170]} shadow={shadow} label={`A bag of ${bag.name}`}>
      <BagBody bag={bag} />
    </Svg>
  )
}

function BagBody({ bag }: { bag: Bag }) {
  const k = useK()
  const c = bag.label.colour
  const ink = bag.label.ink
  return (
    <>
      <path d="M16 34 H104 L108 156 Q108 164 100 164 H20 Q12 164 12 156 Z" fill={c} />
      <path d="M24 158 Q60 150 96 158" strokeWidth={2 * k} />
      <rect x="16" y="16" width="88" height="20" rx="4" fill={c} />
      <rect x="8" y="22" width="104" height="7" rx="3.5" fill={PAPER} />
      <circle cx="60" cy="52" r="6" fill={PAPER} />
      <circle cx="60" cy="52" r="1.6" fill={INK} stroke="none" />
      <g transform="translate(60 104)">
        <Motif bag={bag} ink={ink} colour={c} k={k} />
      </g>
    </>
  )
}

function Motif({ bag, ink, colour, k }: { bag: Bag; ink: string; colour: string; k: number }) {
  if (bag.id === "geisha") {
    // jasmine: five round petals
    return (
      <>
        {[0, 1, 2, 3, 4].map((i) => {
          const a = ((-90 + i * 72) * Math.PI) / 180
          return <circle key={i} cx={Math.cos(a) * 15} cy={Math.sin(a) * 15} r="11" fill={ink} stroke={colour} strokeWidth={2.5 * k} />
        })}
        <circle r="6.5" fill={colour} />
      </>
    )
  }
  if (bag.id === "hambela") {
    // a cluster of berries
    const berries: [number, number, number][] = [
      [-13, 4, 11],
      [10, 6, 12],
      [-2, -14, 11],
      [16, -15, 9],
      [-1, 22, 9],
    ]
    return (
      <>
        <path d="M-2 -24 Q0 -30 6 -33" strokeWidth={2.5 * k} />
        <ellipse cx="14" cy="-34" rx="10" ry="5" fill={ink} transform="rotate(-24 14 -34)" />
        {berries.map(([x, y, r], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r={r} fill={ink} />
            <circle cx={x + r * 0.35} cy={y - r * 0.4} r={1.8} fill={INK} stroke="none" />
          </g>
        ))}
      </>
    )
  }
  // hibiscus: a wide five-petal star
  return (
    <>
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} d="M0 -1 C-14 -8 -17 -31 0 -34 C17 -31 14 -8 0 -1 Z" fill={ink} stroke={colour} strokeWidth={2.5 * k} transform={`rotate(${i * 72 + 36})`} />
      ))}
      <circle r="5" fill={colour} stroke="none" />
      <path d="M0 0 L0 -22" stroke={colour} strokeWidth={3 * k} />
      <circle cx="0" cy="-24" r="3.5" fill={colour} stroke="none" />
    </>
  )
}

/** A cup on its saucer, filled with coffee; steaming when it's ready */
export function Cup({ w = 120, steam = false, live = false, shadow }: { w?: number; steam?: boolean; live?: boolean; shadow?: ShadowRule }) {
  return (
    <Svg w={w} vb={[140, 140]} shadow={shadow} label="A cup of coffee" over={steam ? <Steam live={live} /> : undefined}>
      <CupBody />
    </Svg>
  )
}

function CupBody() {
  const k = useK()
  return (
    <>
      <ellipse cx="66" cy="120" rx="54" ry="11" fill={PAPER} />
      <path d="M106 74 H114 Q124 74 124 84 V88 Q124 98 114 98 H104" strokeWidth={10 * k} />
      <path d="M106 74 H114 Q124 74 124 84 V88 Q124 98 114 98 H104" stroke={PAPER} strokeWidth={4 * k} />
      <path d="M26 64 H106 V96 Q106 116 86 116 H46 Q26 116 26 96 Z" fill={GREEN} />
      <ellipse cx="66" cy="64" rx="40" ry="9" fill={PAPER} />
      <ellipse cx="66" cy="65" rx="32" ry="5.5" fill={INK} />
      <path d="M36 80 V96" stroke={PAPER} />
    </>
  )
}

const STEAM = ["M50 46 C42 38 58 30 50 22 C44 16 52 10 50 6", "M66 44 C58 36 74 28 66 20 C60 14 68 8 66 2", "M82 46 C74 38 90 30 82 22 C76 16 84 10 82 6"]

function Steam({ live }: { live: boolean }) {
  const reduce = useReducedMotion()
  const run = live && !reduce
  return (
    <g>
      {STEAM.map((d, i) =>
        run ? (
          <motion.path
            key={i}
            d={d}
            initial={{ y: 4, opacity: 0 }}
            animate={{ y: [4, -8], opacity: [0, 1, 0] }}
            transition={{ duration: 2.4, delay: i * 0.4, repeat: Infinity, ease: [0.45, 0, 0.55, 1] }}
          />
        ) : (
          <path key={i} d={d} />
        ),
      )}
    </g>
  )
}

/** A water jug, the tank's own: clear, with water to the line */
export function Jug({ w = 110, water = 0.75, shadow }: { w?: number; water?: number; shadow?: ShadowRule }) {
  return (
    <Svg w={w} vb={[124, 160]} shadow={shadow} label="A jug of water">
      <JugBody water={water} />
    </Svg>
  )
}

function JugBody({ water }: { water: number }) {
  const k = useK()
  const id = "j" + useId().replace(/[^a-zA-Z0-9]/g, "")
  const body = "M14 22 Q24 26 34 28 H92 L98 136 Q98 148 86 148 H38 Q26 148 26 136 L30 42 Q20 34 14 22 Z"
  const wy = 146 - water * 110
  return (
    <>
      <defs>
        <clipPath id={id}>
          <path d={body} />
        </clipPath>
      </defs>
      <path d="M94 46 H104 Q114 46 114 56 V100 Q114 110 104 110 H96" strokeWidth={11 * k} />
      <path d="M94 46 H104 Q114 46 114 56 V100 Q114 110 104 110 H96" stroke={PAPER} strokeWidth={5 * k} />
      <path d={body} fill={PAPER} />
      <g clipPath={`url(#${id})`}>
        {water > 0.02 && (
          <>
            <rect x="0" y={wy} width="124" height="160" fill={MIST} stroke="none" />
            <path d={wave(10, 104, wy)} />
          </>
        )}
      </g>
      <path d={body} />
      <path d="M40 74 V112 M48 74 V84" stroke={water > 0.02 ? PAPER : INK} />
      <path d="M40 46 V54" />
    </>
  )
}

/** The descaler: a bottle with a green band and a drop */
export function Descaler({ w = 72, shadow }: { w?: number; shadow?: ShadowRule }) {
  return (
    <Svg w={w} vb={[90, 156]} shadow={shadow} label="A bottle of descaler">
      <rect x="31" y="8" width="28" height="18" rx="5" fill={INK} />
      <rect x="36" y="26" width="18" height="12" fill={PAPER} />
      <path d="M20 52 Q20 38 36 38 H54 Q70 38 70 52 V140 Q70 148 62 148 H28 Q20 148 20 140 Z" fill={PAPER} />
      <rect x="20" y="72" width="50" height="46" fill={GREEN} />
      <path d="M45 82 C45 82 35 94 35 100 A10 10 0 0 0 55 100 C55 94 45 82 45 82 Z" fill={PAPER} />
      <path d="M28 128 V138" />
    </Svg>
  )
}

/** A phone, for pairing */
export function PhoneArt({ w = 64, shadow }: { w?: number; shadow?: ShadowRule }) {
  return (
    <Svg w={w} vb={[80, 140]} shadow={shadow} label="Your phone">
      <rect x="8" y="6" width="64" height="128" rx="14" fill={PAPER} />
      <rect x="15" y="13" width="50" height="114" rx="8" fill={MIST} />
      <rect x="31" y="18" width="18" height="5" rx="2.5" fill={INK} />
    </Svg>
  )
}

/** Pairing waves: arcs leaving a point, `n` of them drawn (3 = searching hard) */
export function Waves({ w = 70, n = 3, live = false }: { w?: number; n?: number; live?: boolean }) {
  const reduce = useReducedMotion()
  const arcs = ["M10 20 A30 30 0 0 0 10 -20", "M26 34 A50 50 0 0 0 26 -34", "M42 48 A70 70 0 0 0 42 -48"]
  return (
    <Svg w={w} vb={[80, 140]} shadow="none" label="Searching">
      <g transform="translate(0 70)">
        {arcs.slice(0, n).map((d, i) =>
          live && !reduce ? (
            <motion.path key={i} d={d} animate={{ opacity: [0.15, 1, 0.15] }} transition={{ duration: 1.6, delay: i * 0.25, repeat: Infinity, ease: "easeInOut" }} />
          ) : (
            <path key={i} d={d} />
          ),
        )}
      </g>
    </Svg>
  )
}

/** Levels: the tank, at its real level. Dashed when it's down to nothing */
export function TankGlyph({ level, w = 40 }: { level: number; w?: number }) {
  const id = "tg" + useId().replace(/[^a-zA-Z0-9]/g, "")
  const low = level < 0.34
  const wy = 46 - Math.max(0.04, level) * 38
  return (
    <Svg w={w} vb={[40, 52]} shadow={low ? "none" : "auto"} line={2}>
      <defs>
        <clipPath id={id}>
          <rect x="4" y="5" width="32" height="43" rx="6" />
        </clipPath>
      </defs>
      <rect x="4" y="5" width="32" height="43" rx="6" fill={PAPER} stroke="none" />
      <g clipPath={`url(#${id})`}>
        <rect x="0" y={wy} width="40" height="52" fill={MIST} stroke="none" />
        <path d={wave(4, 36, wy, 1.6, 8)} />
      </g>
      <rect x="4" y="5" width="32" height="43" rx="6" strokeDasharray={low ? "4 3.5" : undefined} />
    </Svg>
  )
}

/** Levels: the hopper, smoked glass, its beans in rows */
export function HopperGlyph({ level, w = 40 }: { level: number; w?: number }) {
  const low = level < 0.1
  const rows = Math.max(low ? 1 : 1, Math.min(3, Math.ceil(level * 3)))
  const ys = [38, 30, 22].slice(0, rows)
  return (
    <Svg w={w} vb={[40, 52]} shadow={low ? "none" : "auto"} line={2}>
      <rect x="9" y="4" width="22" height="6" rx="3" fill={PAPER} />
      <path d="M4 10 H36 L30 46 H10 Z" fill={low ? PAPER : INK} strokeDasharray={low ? "4 3.5" : undefined} />
      {ys.map((y, r) =>
        [0, 1, 2].map((i) => {
          const x = 13 + i * 7 + (r % 2 ? 3 : 0) - (r === 2 ? 1 : 0)
          if (low && i > 0) return null
          return <ellipse key={`${r}${i}`} cx={x} cy={y} rx="3.2" ry="2.3" fill={low ? INK : PAPER} strokeWidth={low ? 0 : 1.2} transform={`rotate(${(i + r) % 2 ? 25 : -25} ${x} ${y})`} />
        }),
      )}
    </Svg>
  )
}

/** The cups control's cup: full (ink coffee), empty, or past the water (dashed) */
export function CupGlyph({ full, missing, w = 34 }: { full: boolean; missing: boolean; w?: number }) {
  // past the water: dashed; asked for but past the water: dashed over mist (a cup it can't fill)
  const dash = missing ? "3 3" : undefined
  const fill = full ? (missing ? MIST : INK) : PAPER
  return (
    <Svg w={w} vb={[34, 34]} shadow="none" line={2}>
      <path d="M24 13 H26 Q30 13 30 17 V18 Q30 22 26 22 H24" strokeDasharray={dash} />
      <path d="M6 10 H25 V20 Q25 28 17 28 H14 Q6 28 6 20 Z" fill={fill} strokeDasharray={dash} />
      <path d="M3 31 H28" strokeDasharray={dash} />
    </Svg>
  )
}

/** UI glyphs: 24 px, 2 px line, no shadow */
export type IconName = "close" | "sliders" | "stop" | "check" | "chevron" | "drop" | "clock" | "plus"
export function Icon({ name, w = 24, colour }: { name: IconName; w?: number; colour?: string }) {
  const paths: Record<IconName, ReactNode> = {
    close: <path d="M6 6 L18 18 M18 6 L6 18" />,
    sliders: (
      <>
        <path d="M4 8 H20 M4 16 H20" />
        <circle cx="9" cy="8" r="2.6" fill={PAPER} />
        <circle cx="15" cy="16" r="2.6" fill={PAPER} />
      </>
    ),
    stop: <rect x="7" y="7" width="10" height="10" rx="2" fill={colour ?? INK} />,
    check: <path d="M5 12.5 L10 17 L19 7.5" />,
    chevron: <path d="M9 5 L16 12 L9 19" />,
    drop: <path d="M12 3.5 C12 3.5 5.5 11 5.5 15 A6.5 6.5 0 0 0 18.5 15 C18.5 11 12 3.5 12 3.5 Z" />,
    clock: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5 V12 L15 14" />
      </>
    ),
    plus: <path d="M12 5 V19 M5 12 H19" />,
  }
  return (
    <svg width={w} height={w} viewBox="0 0 24 24" fill="none" stroke={colour ?? INK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ display: "block", flex: "none" }}>
      {paths[name]}
    </svg>
  )
}

/** The dial-in mark: a ring, filled as far as the calibration has got */
export function DialMark({ word, w = 16 }: { word: string; w?: number }) {
  const frac = word === "Dialed in" ? 1 : word === "Learning" ? 0.5 : 0
  return (
    <svg width={w} height={w} viewBox="0 0 16 16" aria-hidden style={{ display: "block", flex: "none" }}>
      <circle cx="8" cy="8" r="6.5" fill="none" stroke={INK} strokeWidth="2" />
      {frac === 1 && <circle cx="8" cy="8" r="6.5" fill={INK} />}
      {frac === 0.5 && <path d="M8 1.5 A6.5 6.5 0 0 1 8 14.5 Z" fill={INK} />}
    </svg>
  )
}
