import { createContext, useContext, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react"
import { motion, type MotionStyle } from "motion/react"
import k from "./kit.module.css"

/**
 * Every part carries a `data-part` (primary, alarm, bar, circle, avatar, lead, word, key, segmented, segment, card,
 * top-sheet, sentence…) and the phone a `data-skin`: a material (src/round3/skins/) restyles them by those, so build
 * your buttons from Key and Segmented, or tag your own with the same data-part.
 *
 * Round 3's fixed parts, drawn as his Figma has them (David's Working Space, section 2763:51761): the black phone, the
 * pale top sheet, the machine photo, the avatar, the row of three circles, the sentence and its words, and the bar
 * (Brew and the alarm). Parts compose these; they style them further with a className or style, never by copying them.
 *
 * His numbers, on a 402 × 874 phone:
 *   sheet       #f2f2f2, corners 24 top / 40 bottom; 773 tall on Home, 580 with the sentence
 *   machine     the photo, 417 × 419 at (−8, 56) with the sentence; 544 × 547 at (−68, 73) on Home
 *   avatar      40, #e5e5e5, at (346, 16); Home also has a 70 × 40 pill at (16, 16)
 *   circles     three, 80, #dfdfdf, 32 apart, centred; their top 465 with the sentence, 649 on Home
 *   sentence    Inter Medium 40, leading normal, white at 38 %, the words you can change white; top 617, left 16, 370 wide
 *   carousel    top 606, left 16, cards 160 × 171, white at 14 %, corners 16, 16 apart
 *   bar         top 799, 16 in: Brew (52 tall, #f1f1f1, round; its word Inter Medium 16 in a black→grey fill, 20 and
 *               plain on Home) and the alarm (80 × 52, #242424, the clock icon 24)
 */
export const R5 = {
  W: 402,
  H: 874,
  /** every screen's corners */
  radius: 24,
  /**
   * the status bar's height (9:41 and the levels, drawn by Phone); the top row of buttons (the menu, the pill, a back
   * key: 40 tall) sits just under it, at `top` (his round-5 "more padding at the top… push these buttons down")
   */
  status: 62,
  top: 62,
  /** a page's title (no sheet): under the top row, 26/32 (his "header size across pages need to be made smaller") */
  titleTop: 118,
  /** the yellow a warning is said in, on black: soft, oklch(0.87 0.10 89), the CSS `--warn` on the phone (his "needs
   * to be less saturated" about iOS's #FFD60A: the same lightness at a little over half its chroma) */
  warn: "#EFD186",
  sheetShort: 580,
  sheetTall: 773,
  circlesShort: 465,
  circlesTall: 649,
  sentenceTop: 617,
  carouselTop: 606,
  barTop: 799,
  /** the machine photo's box, by sheet (round 5: 16 lower than his frame, for the status bar and the top row) */
  machineShort: { w: 417, h: 419, x: -8, y: 72 },
  machineTall: { w: 544, h: 547, x: -68, y: 89 },
  ink: { dim: "rgba(255,255,255,0.38)", on: "#fff", card: "rgba(255,255,255,0.14)", sheet: "#f2f2f2", well: "#dfdfdf", chip: "#e5e5e5", key: "#242424" },
}

/**
 * The sheet follows what's under it. The block above the bar (the sentence, and whatever edits it) sits GAP above the
 * bar, and the sheet ends GAP above the block: his frame's 37 above and below a three-line sentence. A two-line
 * sentence gives a taller sheet (and a larger machine); a four-line one, a shorter sheet.
 */
export const GAP = 37
export const SHEET_MIN = 500
export const SHEET_MAX = 680
/** the sheet's height over a block `h` tall */
export const sheetFor = (h: number) => Math.round(Math.max(SHEET_MIN, Math.min(SHEET_MAX, R5.barTop - GAP - h - GAP)))
/** the circles' top on a sheet of that height (his: 465 on 580) */
export const circlesFor = (sheetH: number) => sheetH - (R5.sheetShort - R5.circlesShort)
/** the machine's box on a sheet of that height: as big as fits between the avatar's row and the circles (his 417 × 419 on 580) */
export const machineFor = (sheetH: number) => {
  const y = R5.machineShort.y
  const k = Math.max(0.78, Math.min(1.3, (circlesFor(sheetH) - y - 10) / (R5.circlesShort - 56 - 10)))
  const w = Math.round(R5.machineShort.w * k)
  const h = Math.round(R5.machineShort.h * k)
  return { w, h, x: Math.round((R5.W - w) / 2), y }
}

/** R5App gives this to the block above the bar, to report its height (null: no block, the sheet at his 580) */
export const FitContext = createContext<(h: number | null) => void>(() => {})
const InFit = createContext(false)

/**
 * The block above the bar: anchored GAP above it, 16 in, its height reported so the sheet ends GAP above it. Put the
 * sentence in it and anything that edits it (− and +, a row of words); a Sentence outside a Fit makes its own
 */
export function Fit({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  const report = useContext(FitContext)
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const send = () => report(el.offsetHeight)
    send()
    const ro = new ResizeObserver(send)
    ro.observe(el)
    return () => {
      ro.disconnect()
      report(null)
    }
  }, [report])
  return (
    <InFit.Provider value>
      <div ref={ref} className={`${k.fit} ${className ?? ""}`} style={{ bottom: R5.H - R5.barTop + GAP, ...style }} data-part="fit">
        {children}
      </div>
    </InFit.Provider>
  )
}

/** a spring for anything that moves with the hand (motion.dev; Figma: Spring, stiffness 400, damping 40) */
export const SPRING = { type: "spring", stiffness: 400, damping: 40 } as const
/** the spring, or nothing, for frames that are frozen */
export const springOr = (still: boolean) => (still ? { duration: 0 } : SPRING)

export const MACHINE_SRC = "/r3/machine.png"
export const CLOCK_SRC = "/r3/clock.svg"

/**
 * The phone: black, Inter Medium (plain: no tabular figures or alternates, so hyphens and words set as in Figma). It
 * draws the status bar over everything: `status` "dark" over the pale sheet, "light" over black, false for none (the
 * lock screen draws its own)
 */
export function Phone({ children, className, style, skin = "flat", status = "dark" }: { children: ReactNode; className?: string; style?: CSSProperties; skin?: string; status?: "dark" | "light" | false }) {
  return (
    <div className={`${k.phone} ${className ?? ""}`} style={style} data-r5-phone data-skin={skin}>
      {children}
      {status && <StatusBar ink={status} />}
    </div>
  )
}

/** the status bar's time: the app's clock (brewing/stages CLOCK, 3:40pm), so the phone and the app agree */
export const STATUS_TIME = "3:40"
/** The status bar as an iPhone draws it: 9:41 at the left, the levels at the right, either side of the island */
export function StatusBar({ ink }: { ink: "dark" | "light" }) {
  return (
    <div className={k.status} data-ink={ink} aria-hidden data-part="status-bar">
      <span className={k.statusTime}>{STATUS_TIME}</span>
      <span className={k.statusLevels} />
    </div>
  )
}

/** The pale top sheet. Its height springs between sizes (773 Home, 580 the sentence, more when a control is open) */
export function TopSheet({ height, still, children, className, style }: { height: number; still: boolean; children: ReactNode; className?: string; style?: MotionStyle }) {
  return (
    <motion.div className={`${k.sheet} ${className ?? ""}`} style={style} initial={false} animate={{ height }} transition={springOr(still)} data-part="top-sheet">
      {children}
    </motion.div>
  )
}

/**
 * The machine, the photo on the sheet. `tall` is Home's size. `screen` draws over its own black display (the photo's
 * display lists the drinks; something of yours there covers it), clipped to it; give it a box of the display's size
 */
export function Machine({ tall, still, screen, box, className }: { tall: boolean; still: boolean; screen?: ReactNode; box?: { w: number; h: number; x: number; y: number }; className?: string }) {
  const b = box ?? (tall ? R5.machineTall : R5.machineShort)
  return (
    <motion.div className={`${k.machine} ${className ?? ""}`} initial={false} animate={{ width: b.w, height: b.h, left: b.x, top: b.y }} transition={springOr(still)} data-part="machine">
      <img src={MACHINE_SRC} alt="The machine" draggable={false} />
      {screen && <div className={k.display}>{screen}</div>}
    </motion.div>
  )
}
/** the machine's display box, in px, for a machine box (so a screen can size its type) */
export const displayBox = (b: { w: number; h: number }) => ({ w: b.w * 0.2676, h: b.h * 0.3262 })

/**
 * The settings button at the sheet's top right (his "make these a setting icon button everywhere": it was the
 * avatar), the same everywhere the sheet is; Home's pill at its top left. It keeps data-part="avatar" for the
 * materials. `ground` "black" is for a page with no sheet
 */
export function Avatar({ onPress, ground = "sheet" }: { onPress?: () => void; ground?: "sheet" | "black" }) {
  return (
    <button className={k.avatar} aria-label="Settings" onClick={onPress} data-part="avatar" data-ground={ground}>
      <SettingsIcon />
    </button>
  )
}
export const SettingsButton = Avatar

/**
 * The menu button, at the top left (his round-5 "instead of the settings button at the top right, move it to the top
 * left and make it a menu button"): it opens the side sheet (the menu view). It keeps data-part="avatar" for the
 * materials. `ground` "black" is for a page with no sheet
 */
export function MenuButton({ onPress, ground = "sheet" }: { onPress?: () => void; ground?: "sheet" | "black" }) {
  return (
    <button className={`${k.avatar} ${k.topLeft}`} aria-label="Menu" onClick={onPress} data-part="avatar" data-ground={ground}>
      <MenuIcon />
    </button>
  )
}
/** two lines from the left edge, the lower one shorter (his "lets use a better menu icon": two equal lines read as
 * a grip or an equals sign); they start where the sheet comes in from, so the key says what it opens. 2 stroke */
export const MenuIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
    <path d="M3 6.5h14M3 13.5h8.5" />
  </svg>
)
/**
 * A page's back key, at the top left where the menu button is on Home: the same glass, a chevron. `ground` "sheet"
 * over the pale sheet, "black" on a page with no sheet
 */
export function BackButton({ onPress, ground = "black", label = "Back" }: { onPress?: () => void; ground?: "sheet" | "black"; label?: string }) {
  return (
    <button className={`${k.avatar} ${k.topLeft}`} aria-label={label} onClick={onPress} data-part="avatar" data-ground={ground}>
      <ChevronLeft />
    </button>
  )
}
export const ChevronLeft = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m15 18-6-6 6-6" />
  </svg>
)
/** A page's title, under the top row: 26/32, white (his "header size across pages need to be made smaller") */
export function PageTitle({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <h1 className={`${k.title} ${className ?? ""}`} style={style} data-part="page-title">
      {children}
    </h1>
  )
}
/**
 * A warning, said in yellow on black (his round-5 "let's have a yellow warning text here"): what stops the main action
 * or needs doing first ("Add water and beans to brew"). Inter Medium 17/24. On the pale sheet, say it on black (an
 * inverted circle, a line under the sheet): yellow on #f2f2f2 can't be read
 */
export function Warning({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <p className={`${k.warning} ${className ?? ""}`} style={style} data-part="warning">
      {children}
    </p>
  )
}
/** a gear, 20 on a 1.75 stroke (Lucide "settings", drawn here so Figma gets the same vector) */
export const SettingsIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
)
/** Home's pill: the machine's state ("Ready", "Needs water ›"), at the top right since the menu took the top left */
export function LeadPill({ children, onPress }: { children?: ReactNode; onPress?: () => void }) {
  return (
    <button className={k.lead} onClick={onPress} data-part="lead">
      {children}
    </button>
  )
}

/** The row of three circles, at its top on the sheet */
export function Circles({ top, still, children, className }: { top: number; still: boolean; children: ReactNode; className?: string }) {
  return (
    <motion.div className={`${k.circles} ${className ?? ""}`} initial={false} animate={{ top }} transition={springOr(still)} data-part="circles">
      {children}
    </motion.div>
  )
}
/** One circle, 80 across, the well's grey */
export function Circle({ children, onPress, label, className, style, open, locked }: {
  children?: ReactNode
  onPress?: () => void
  label: string
  className?: string
  style?: CSSProperties
  /** its control is open on the sheet (a material reads data-open) */
  open?: boolean
  /** it can't be changed now, while brewing (data-locked) */
  locked?: boolean
}) {
  return (
    <button
      className={`${k.circle} ${className ?? ""}`}
      style={style}
      onClick={onPress}
      aria-label={label}
      data-part="circle"
      data-open={open || undefined}
      data-locked={locked || undefined}
    >
      {children}
    </button>
  )
}

/** The black below the sheet, from `top` down to the bar */
export function Bottom({ top, children, className, style }: { top: number; children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={`${k.bottom} ${className ?? ""}`} style={{ top, height: R5.barTop - top, ...style }} data-part="bottom">
      {children}
    </div>
  )
}

/**
 * The sentence: dim words, the ones you can change white (Word). It sits in the Fit above the bar (its own, unless
 * it's already in one), so the sheet's height follows its lines. `top` pins it instead (rarely: the sheet won't follow)
 */
export function Sentence({ top, children, className, style }: { top?: number; children: ReactNode; className?: string; style?: CSSProperties }) {
  const inFit = useContext(InFit)
  if (top !== undefined)
    return (
      <p className={`${k.sentence} ${k.pinned} ${className ?? ""}`} style={{ top, ...style }} data-part="sentence">
        {children}
      </p>
    )
  const p = (
    <p className={`${k.sentence} ${className ?? ""}`} style={style} data-part="sentence">
      {children}
    </p>
  )
  return inFit ? p : <Fit>{p}</Fit>
}
/** A word you can change: white, and a button */
export function Word({ children, onPress, label, className, style }: { children: ReactNode; onPress?: () => void; label?: string; className?: string; style?: CSSProperties }) {
  return (
    <button className={`${k.word} ${className ?? ""}`} style={style} onClick={onPress} aria-label={label} data-part="word">
      {children}
    </button>
  )
}

/**
 * The bar at the foot: the main action (Brew, Next, Set…) and the alarm. `tall` is Home's (its word 20 and plain).
 * `alarm` false leaves the alarm out; `alarmOn` shows it lit (a time is set)
 */
export function Bar({ label, onPress, disabled, tall, onAlarm, alarm = true, alarmOn, ground = "black", children }: {
  label: string
  onPress?: () => void
  disabled?: boolean
  tall?: boolean
  onAlarm?: () => void
  alarm?: boolean
  alarmOn?: boolean
  /** what the bar sits on: "sheet" (a pale ground) makes the main action black */
  ground?: "black" | "sheet"
  /** anything else in the row, before the main action (a − and a +, say) */
  children?: ReactNode
}) {
  return (
    <div className={k.bar} data-part="bar">
      {children}
      <Primary label={label} onPress={onPress} disabled={disabled} tall={tall} ground={ground} />
      {alarm && (
        <button className={k.alarm} data-on={alarmOn || undefined} onClick={onAlarm} aria-label="Schedule" data-part="alarm">
          <img src={CLOCK_SRC} alt="" draggable={false} />
        </button>
      )}
    </div>
  )
}

/**
 * The main action, on its own (the bar holds one; a card can too): light glass on black; on a pale ground ("sheet")
 * black, keeping the coffee's gradient stroke. Grows to fill its row
 */
export function Primary({ label, onPress, disabled, tall, ground = "black", className, style }: {
  label: string
  onPress?: () => void
  disabled?: boolean
  tall?: boolean
  ground?: "black" | "sheet"
  className?: string
  style?: CSSProperties
}) {
  return (
    <button className={`${k.primary} ${className ?? ""}`} style={style} data-tall={tall || undefined} onClick={onPress} disabled={disabled} data-part="primary" data-ground={ground} data-action={label.toLowerCase()}>
      <span>{label}</span>
    </button>
  )
}

/**
 * A key: a secondary button (− and +, Now, Cancel), round or a pill. On black it's #242424 like his alarm; on the
 * sheet, #e5e5e5. `on` marks the one picked
 */
export function Key({ children, onPress, label, disabled, on, ground = "black", className, style }: {
  children: ReactNode
  onPress?: () => void
  label?: string
  disabled?: boolean
  on?: boolean
  ground?: "black" | "sheet"
  className?: string
  style?: CSSProperties
}) {
  return (
    <button className={`${k.key} ${className ?? ""}`} style={style} onClick={onPress} aria-label={label} disabled={disabled} data-part="key" data-ground={ground} data-on={on || undefined}>
      {children}
    </button>
  )
}

/** A segmented control: one track, its options as segments, the picked one raised */
export function Segmented<T extends string>({ options, value, onChange, ground = "black", label, className, style }: {
  options: { id: T; label: ReactNode }[]
  value: T
  onChange: (id: T) => void
  ground?: "black" | "sheet"
  label: string
  className?: string
  style?: CSSProperties
}) {
  return (
    <div className={`${k.segmented} ${className ?? ""}`} style={style} role="radiogroup" aria-label={label} data-part="segmented" data-ground={ground}>
      {options.map((o) => (
        <button key={o.id} role="radio" aria-checked={o.id === value} className={k.segment} data-part="segment" data-on={o.id === value || undefined} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
