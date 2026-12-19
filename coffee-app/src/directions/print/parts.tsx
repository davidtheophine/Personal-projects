import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { motion, useReducedMotion } from "motion/react"
import { BAG_ORDER } from "../../brew/data"
import type { Bag, Machine } from "../../brew/types"
import { INK, STRIP, bagIndex, clockIn, halftone, penCircle, penCross, penStroke, penTick, recipeFor } from "./ink"
import s from "./print.module.css"

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ")
const PEN = { duration: 0.22, ease: [0.4, 0, 0.2, 1] as const }

/** A hand mark in the ink: drawn on (pathLength) when `draw`, else simply there */
export function Pen({ d, draw = false, width = 1.6 }: { d: string; draw?: boolean; width?: number }) {
  const reduce = useReducedMotion()
  const on = draw && !reduce
  return (
    <motion.path d={d} fill="none" stroke={INK.ink} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" initial={on ? ({ pathLength: 0 } as never) : false} animate={{ pathLength: 1 } as never} transition={PEN} />
  )
}

export function StatusBar({ light = false }: { light?: boolean }) {
  const c = light ? "#fff" : INK.ink
  return (
    <div className={s.status} style={{ color: c }}>
      <time>9:41</time>
      <span className={s.statusIcons}>
        <svg width="18" height="12" viewBox="0 0 18 12" fill={c}>
          <rect x="0" y="8" width="3" height="4" rx="0.7" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="0.7" />
          <rect x="10" y="3" width="3" height="9" rx="0.7" />
          <rect x="15" y="0" width="3" height="12" rx="0.7" />
        </svg>
        <svg width="16" height="12" viewBox="0 0 16 12" fill="none" stroke={c} strokeWidth="1.7" strokeLinecap="round">
          <path d="M1.2 4.2a10 10 0 0 1 13.6 0" />
          <path d="M3.6 6.9a6.4 6.4 0 0 1 8.8 0" />
          <path d="M6.1 9.5a2.8 2.8 0 0 1 3.8 0" />
        </svg>
        <svg width="27" height="13" viewBox="0 0 27 13" fill="none">
          <rect x="0.6" y="0.6" width="22.8" height="11.8" rx="3.4" stroke={c} strokeOpacity="0.45" strokeWidth="1.1" />
          <rect x="2.4" y="2.4" width="19.2" height="8.2" rx="2" fill={c} />
          <path d="M25 4.4v4.2c.8-.3 1.4-1.1 1.4-2.1s-.6-1.8-1.4-2.1Z" fill={c} fillOpacity="0.45" />
        </svg>
      </span>
    </div>
  )
}

/** The card's letterhead: whose machine, which room, connected or not */
export function Masthead({ connected = true }: { connected?: boolean }) {
  return (
    <>
      <div className={s.mast}>
        <span className={s.brand}>Ondo</span>
        <span className={s.room}>
          Kitchen
          <span className={s.sq} style={connected ? undefined : { background: "transparent", boxShadow: `inset 0 0 0 1px ${INK.ink}` }} />
        </span>
      </div>
      <div className={s.doubleRule} />
    </>
  )
}

/** Tick boxes: one per tasting toward dialled in (three), each crossed by hand */
export function Tastings({ done, of = 3, size = 11 }: { done: number; of?: number; size?: number }) {
  return (
    <span className={s.boxes}>
      {Array.from({ length: of }, (_, i) => (
        <svg key={i} width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ overflow: "visible" }}>
          <rect x="0.5" y="0.5" width={size - 1} height={size - 1} rx="1.5" fill="none" stroke={INK.ink} strokeWidth="1" />
          {i < done && <Pen d={penCross(size, 11 + i * 7)} width={1.2} />}
        </svg>
      ))}
    </span>
  )
}

/** The bag's own label: its spot colour, its motif half-toned and overprinted (or knocked out to the paper) */
export function Chip({ bag, w, h, style }: { bag: Bag; w: number; h: number; style?: CSSProperties }) {
  const dots = useMemo(() => halftone(bag, w, h), [bag, w, h])
  const knockout = bag.label.ink.toUpperCase() === "#FFFFFF"
  return (
    <div className={s.chip} style={{ width: w, height: h, background: bag.label.colour, ...style }}>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ mixBlendMode: knockout ? "normal" : "multiply" }}>
        <g fill={knockout ? INK.paper : INK.ink}>
          {dots.map((d, i) => (
            <circle key={i} cx={d.x.toFixed(2)} cy={d.y.toFixed(2)} r={d.r.toFixed(2)} />
          ))}
        </g>
      </svg>
    </div>
  )
}

const FIELDS = (bag: Bag) => [
  { n: "01", label: "Origin", value: `${bag.region}, ${bag.country}`, mono: false },
  { n: "02", label: "Process", value: bag.process, mono: false },
  { n: "03", label: "Altitude", value: bag.altitude, mono: true },
  { n: "04", label: "Roasted", value: bag.roasted, mono: true },
]

export function FieldRow({ n, label, children, last, labelW = 84 }: { n: string; label: string; children: ReactNode; last?: boolean; labelW?: number }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: `${labelW}px 1fr`, alignItems: "baseline", padding: "4px 0 5px", borderBottom: last ? 0 : `0.5px solid ${INK.i24}` }}>
      <span className={s.label} style={{ textDecoration: "none" }}>
        <span className={s.num}>{n}</span>
        <span style={{ textDecoration: "underline", textDecorationThickness: 0.5, textUnderlineOffset: 3, textDecorationColor: INK.i48 }}>{label}</span>
      </span>
      {children}
    </div>
  )
}

/** The bag as its tasting card prints it: name, roaster, four numbered fields beside the label chip, the notes */
export function BagBlock({ bag, size = "xl", chipW = 108, compact = false }: { bag: Bag; size?: "xl" | "l"; chipW?: number; compact?: boolean }) {
  const long = bag.name.length > 14
  if (compact)
    return (
      <div>
        <div className={s.bagTop}>
          <span className={s.num}>{`No. ${bagIndex(bag.id)}/${BAG_ORDER.length}`}</span>
          <span className={s.dialIn}>
            {bag.dialIn.word}
            <Tastings done={bag.dialIn.tastings} />
          </span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 64px", gap: 16, alignItems: "end", marginTop: 10 }}>
          <div>
            <h1 className={s.nameM} style={{ marginTop: 0, fontSize: long ? 32 : 40, lineHeight: long ? "32px" : "40px" }}>
              {bag.name}
            </h1>
            <div className={s.roaster} style={{ marginTop: 4 }}>
              {bag.roaster}
            </div>
          </div>
          <Chip bag={bag} w={64} h={76} />
        </div>
      </div>
    )
  return (
    <div>
      <div className={s.bagTop}>
        <span className={s.label} style={{ textDecoration: "none" }}>
          <span className={s.num}>{`No. ${bagIndex(bag.id)}/${BAG_ORDER.length}`}</span>
        </span>
        <span className={s.dialIn}>
          {bag.dialIn.word}
          <Tastings done={bag.dialIn.tastings} />
        </span>
      </div>
      <h1 className={size === "xl" ? `${s.name} ${long ? s.nameLong : ""}` : s.nameL} style={size === "l" ? { marginTop: 12 } : undefined}>
        {bag.name}
      </h1>
      <div className={s.roaster}>{bag.roaster}</div>
      <div className={s.bagBody} style={{ gridTemplateColumns: `1fr ${chipW}px` }}>
        <div>
          {FIELDS(bag).map((f, i) => (
            <FieldRow key={f.n} n={f.n} label={f.label} last={i === 3} labelW={size === "l" ? 80 : 84}>
              <span className={f.mono ? s.value : s.valueSans} style={{ fontSize: 14 }}>
                {f.value}
              </span>
            </FieldRow>
          ))}
        </div>
        <Chip bag={bag} w={chipW} h={118} />
      </div>
      <div className={s.notes}>
        <span className={s.label} style={{ textDecoration: "none" }}>
          <span className={s.num}>05</span>
          <span style={{ textDecoration: "underline", textDecorationThickness: 0.5, textUnderlineOffset: 3, textDecorationColor: INK.i48 }}>Notes</span>
        </span>
        <span className={s.notesText}>{bag.notes.join(", ")}</span>
      </div>
    </div>
  )
}

/** The recipe one step down: four ticket cells */
export function RecipeTable({ bag, strength = 0.5 }: { bag: Bag; strength?: number }) {
  const r = recipeFor(bag, strength)
  const cells = [
    { label: "Temp", value: `${r.temp} °C` },
    { label: "Ratio", value: r.ratio },
    { label: "Grind", value: r.grind },
    { label: "Bloom", value: `${r.bloom} s` },
  ]
  return (
    <div className={s.table}>
      {cells.map((c) => (
        <div key={c.label} className={s.cell}>
          <span className={s.label}>{c.label}</span>
          <span className={s.value} style={{ fontSize: 14 }}>
            {c.value}
          </span>
        </div>
      ))}
    </div>
  )
}

/** A level, read in cups: a ruler with a tick per cup and the ink bar to where it stands */
export function LevelRow({ label, cups, capacity, low, onTap }: { label: string; cups: number; capacity: number; low: boolean; onTap?: () => void }) {
  const W = 160
  const x = (c: number) => 0.5 + (c / capacity) * (W - 1)
  const Tag = onTap ? "button" : "div"
  return (
    <Tag className={cx(s.level, onTap && s.levelTap)} onClick={onTap} type={onTap ? "button" : undefined}>
      <span className={s.label}>{label}</span>
      <svg width="100%" height="18" viewBox={`0 0 ${W} 18`} preserveAspectRatio="none" style={{ display: "block" }}>
        <line x1="0" x2={W} y1="13.5" y2="13.5" stroke={INK.i48} strokeWidth="0.5" />
        {Array.from({ length: capacity + 1 }, (_, i) => (
          <line key={i} x1={x(i)} x2={x(i)} y1={i % 5 === 0 || capacity <= 8 ? 8 : 10.5} y2="13.5" stroke={INK.i48} strokeWidth="0.6" />
        ))}
        {cups > 0 && <rect x="0" y="14" width={x(cups)} height="4" fill={INK.ink} />}
      </svg>
      <span className={s.levelCount}>
        {low && <span className={s.low}>Low</span>}
        <span>{cups === 1 ? "1 cup" : `${cups} cups`}</span>
      </span>
    </Tag>
  )
}

export function Levels({ machine, onRefill, bag }: { machine: Machine; onRefill?: () => void; bag?: Bag }) {
  return (
    <div className={s.levels}>
      <LevelRow label="Water" cups={machine.water.cups} capacity={Math.floor(machine.water.capacity / 0.25)} low={machine.water.low} onTap={machine.water.low ? onRefill : undefined} />
      <LevelRow label="Beans" cups={machine.beans.cups} capacity={Math.floor(machine.beans.capacity / 15)} low={machine.beans.low} />
      {bag && <LevelRow label="This bag" cups={Math.floor(bag.leftG / 15)} capacity={Math.floor(bag.weightG / 15)} low={bag.leftG < 30} />}
    </div>
  )
}

export type PanelMode = "rest" | "pressed" | "off" | "run"

/** The Brew panel: solid ink at rest; a hatched, outlined panel when it can't; the brew's progress while it runs */
export function BrewPanel({ mode, label, len, progress = 0, onClick }: { mode: PanelMode; label: string; len?: string; progress?: number; onClick?: () => void }) {
  const cls = mode === "off" ? s.brewOff : mode === "run" ? s.brewRun : s.brewSolid
  return (
    <button type="button" className={cx(s.brew, cls)} data-pressed={mode === "pressed" || undefined} aria-disabled={mode === "off" || undefined} onClick={mode === "off" ? undefined : onClick}>
      {mode === "run" && <span className={s.brewFill} style={{ width: `${progress * 100}%` }} />}
      <span>{label}</span>
      {len && <span className={s.brewLen}>{len}</span>}
    </button>
  )
}

/** Why Brew can't, beside a crossed box, with the way out */
export function Reason({ text, action, onAction }: { text: string; action?: string; onAction?: () => void }) {
  return (
    <div className={s.reason}>
      <svg width="16" height="16" viewBox="0 0 16 16" style={{ overflow: "visible", flex: "none" }}>
        <rect x="0.5" y="0.5" width="15" height="15" rx="2" fill="none" stroke={INK.ink} />
        <Pen d={penCross(16, 21)} width={1.4} />
      </svg>
      <span>{text}</span>
      {action && (
        <button type="button" className={s.link} onClick={onAction}>
          {action}
        </button>
      )}
    </div>
  )
}

export type TicketKind = "brewing" | "done" | "scheduled"

export type TicketData = {
  kind: TicketKind
  bag: Bag
  cups: number
  strength: number
  strengthWord: string
  progress: number
  stageDetail: string
  stageLabel: string
  timeLeft: string
  secondsLeft: number
  schedule?: { label: string; time: string; inText: string }
}

const lineIn = (i: number, on: boolean) =>
  on
    ? { initial: { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.18 + i * 0.045, duration: 0.24, ease: [0.2, 0.7, 0.1, 1] as const } }
    : {}

/** The stage strip: one box per stage, widths by real seconds; done boxes inked, the current one hatched to where it is */
export function Strip({ progress, height = 14, labels = true }: { progress: number; height?: number; labels?: boolean }) {
  return (
    <>
      <div className={s.strip} style={{ height }}>
        {STRIP.map((p) => {
          const f = Math.max(0, Math.min(1, (progress - p.from) / (p.to - p.from)))
          const now = f > 0 && f < 1
          return (
            <div key={p.id} className={s.stripBox} style={{ flex: p.seconds }}>
              {f >= 1 && <span className={s.stripFill} style={{ right: 0 }} />}
              {now && <span className={s.stripNow} style={{ width: `${f * 100}%` }} />}
            </div>
          )
        })}
      </div>
      {labels && (
        <div className={s.stripLabels} style={{ justifyContent: "flex-start", gap: 2 }}>
          {STRIP.map((p) => (
            <span key={p.id} style={{ flex: p.seconds, minWidth: 0, textAlign: p.id.startsWith("pour") ? "center" : p.id === "bloom" ? "right" : "left", whiteSpace: "nowrap" }}>
              {p.id === "heat" ? "Heat" : p.id === "bloom" ? "Bloom" : p.id === "drawdown" ? "Draw" : p.id.slice(4)}
            </span>
          ))}
        </div>
      )}
    </>
  )
}

/** The brew, printed as a ticket with a perforated stub */
export function Ticket({ t, animate = false, stub, showName = true, onCancel }: { t: TicketData; animate?: boolean; stub?: ReactNode; showName?: boolean; onCancel?: () => void }) {
  const r = recipeFor(t.bag, t.strength)
  const words = `${t.cups} ${t.cups === 1 ? "cup" : "cups"}, ${t.strengthWord.toLowerCase()}`
  const STUB = 52
  const serial = t.kind === "scheduled" ? "Reserved" : `Brew ${t.bag.dialIn.tastings + 1} · Dec 16`
  const cells = [
    { label: "Cups", value: `${t.cups}` },
    { label: "Temp", value: `${r.temp} °C` },
    { label: "Ratio", value: r.ratio },
    { label: "Grind", value: r.grind },
  ]
  let i = 0
  return (
    <div className={s.ticketWrap}>
      <div className={cx(s.ticket, s.paper)} style={{ "--perf": `calc(100% - ${STUB}px)` } as CSSProperties}>
        <div className={s.tMain}>
          {showName ? (
            <motion.div {...lineIn(i++, animate)}>
              <div className={s.tHead} style={{ marginBottom: 8 }}>
                <span className={s.tSerial}>{serial}</span>
                <span className={s.tSerial}>Ondo, Kitchen</span>
              </div>
              <span className={s.nameL} style={{ fontSize: 30, lineHeight: "32px", display: "block" }}>
                {t.bag.name}
              </span>
            </motion.div>
          ) : (
            <motion.div className={s.tHead} {...lineIn(i++, animate)}>
              <span className={s.tasteWord} style={{ fontSize: 22, lineHeight: "26px" }}>
                {words.charAt(0).toUpperCase() + words.slice(1)}
              </span>
              <span className={s.tSerial}>{serial}</span>
            </motion.div>
          )}
          {showName && (
            <motion.div className={s.tSub} {...lineIn(i++, animate)}>
              {words}
            </motion.div>
          )}
          <motion.div className={s.tTime} {...lineIn(i++, animate)}>
            {t.kind === "done" ? (
              <div className={s.readyWord}>Ready to pour</div>
            ) : (
              <div>
                <div className={s.big}>{t.kind === "scheduled" ? t.schedule?.time : t.timeLeft}</div>
                <div className={s.bigUnit}>{t.kind === "scheduled" ? `${t.schedule?.label}, ready at` : "left"}</div>
              </div>
            )}
            {t.kind !== "done" && (
              <div className={s.stage}>
                <div className={s.stageWord}>{t.kind === "scheduled" ? t.schedule?.inText.replace(/^in /, "In ") : t.stageDetail}</div>
                <div className={s.stageMeta}>{t.kind === "scheduled" ? `${t.cups * 250} ml, ${t.cups * 15} g` : `${t.stageLabel} · ${r.temp} °C`}</div>
              </div>
            )}
          </motion.div>
          {t.kind !== "scheduled" && (
            <motion.div {...lineIn(i++, animate)}>
              <Strip progress={t.kind === "done" ? 1 : t.progress} />
            </motion.div>
          )}
          <motion.div className={s.table} style={{ gridTemplateColumns: "0.7fr 1fr 1fr 1.5fr", marginTop: 14, borderTopColor: INK.i24, borderBottom: 0 }} {...lineIn(i++, animate)}>
            {cells.map((c) => (
              <div key={c.label} className={s.cell} style={{ paddingBottom: 0 }}>
                <span className={s.label}>{c.label}</span>
                <span className={s.value} style={{ fontSize: 14 }}>
                  {c.value}
                </span>
              </div>
            ))}
          </motion.div>
        </div>
        <div className={s.perfLine} />
        <div className={s.tStub} style={{ height: STUB, minHeight: STUB }}>
          {stub ??
            (t.kind === "scheduled" ? (
              <>
                <span className={s.stubLabel}>
                  Starts heating at <span className={s.stubBig}>6:55</span>
                </span>
                <button type="button" className={s.link} onClick={onCancel}>
                  Cancel
                </button>
              </>
            ) : (
              <>
                <span className={s.stubLabel}>{t.kind === "done" ? "Ready since" : "Ready at"}</span>
                <span className={s.stubBig}>{t.kind === "done" ? "9:41" : clockIn(t.secondsLeft)}</span>
              </>
            ))}
        </div>
      </div>
    </div>
  )
}

/** Cups, 1–8: circle one. The circle is drawn by hand the moment you touch */
export function CupsRow({ value, onChange, live = true }: { value: number; onChange?: (n: number) => void; live?: boolean }) {
  const [drawn, setDrawn] = useState(false)
  return (
    <div className={s.cups} role="radiogroup" aria-label="Cups">
      {Array.from({ length: 8 }, (_, k) => {
        const n = k + 1
        const on = n === value
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={on}
            className={s.cup}
            onPointerDown={() => {
              if (!live) return
              setDrawn(true)
              onChange?.(n)
            }}
          >
            {n}
            {on && (
              <svg width="40" height="40" viewBox="-20 -20 40 40">
                <Pen key={`c${n}`} d={penCircle(0, 0.5, 14, 12.5, n * 3 + 1)} draw={drawn} width={1.5} />
              </svg>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** Taste: a cupping scale, Brighter to Richer. Touch or drag anywhere on it; the cupper's stroke lands where you let go */
export function TasteScale({ value, onChange, width = 290, live = true }: { value: number; onChange?: (v: number) => void; width?: number; live?: boolean }) {
  const ref = useRef<SVGSVGElement>(null)
  const [draw, setDraw] = useState(0)
  const pad = 8
  const H = 46
  const base = 28
  const x = pad + value * (width - pad * 2)
  const at = (e: React.PointerEvent) => {
    const b = ref.current!.getBoundingClientRect()
    const v = (e.clientX - b.left - pad) / (b.width - pad * 2)
    onChange?.(Math.max(0, Math.min(1, v)))
  }
  return (
    <div>
      <svg
        ref={ref}
        className={s.scale}
        width={width}
        height={H}
        viewBox={`0 0 ${width} ${H}`}
        style={{ display: "block", overflow: "visible" }}
        onPointerDown={(e) => {
          if (!live) return
          ;(e.target as Element).setPointerCapture?.(e.pointerId)
          at(e)
        }}
        onPointerMove={(e) => live && e.buttons && at(e)}
        onPointerUp={() => live && setDraw((d) => d + 1)}
      >
        <rect x="0" y="0" width={width} height={H} fill="transparent" />
        <line x1={pad} x2={width - pad} y1={base} y2={base} stroke={INK.ink} strokeWidth="0.75" />
        {Array.from({ length: 21 }, (_, i) => {
          const tx = pad + (i / 20) * (width - pad * 2)
          const major = i % 5 === 0
          return <line key={i} x1={tx} x2={tx} y1={base - (major ? (i === 10 ? 12 : 9) : 5)} y2={base} stroke={major ? INK.ink : INK.i48} strokeWidth={major ? 0.9 : 0.6} />
        })}
        <Pen key={draw} d={penStroke(x, base - 4, 30, Math.round(value * 40) + 3)} draw={draw > 0} width={1.7} />
      </svg>
      <div className={s.scaleEnds} style={{ width }}>
        <span>Brighter</span>
        <span>Richer</span>
      </div>
    </div>
  )
}

/** A tick box with its word: crossed by hand when chosen */
export function TickBox({ on, label, onClick, draw = false, seed = 9 }: { on: boolean; label: ReactNode; onClick?: () => void; draw?: boolean; seed?: number }) {
  return (
    <button type="button" className={s.tick} role="checkbox" aria-checked={on} onPointerDown={onClick}>
      <span className={s.tickBox}>
        {on && (
          <svg width="22" height="22" viewBox="0 0 22 22">
            <g transform="translate(3 4)">
              <Pen d={penCross(16, seed)} draw={draw} width={1.5} />
            </g>
          </svg>
        )}
      </span>
      {label}
    </button>
  )
}

export const TASTE_CHECK = ["Too bright", "Bright", "Right", "Rich", "Too rich"]
const TASTE_REPLY = [
  "Next cup: 2 °C warmer, ratio 1:15.9",
  "Next cup: 1 °C warmer, ratio 1:16.2",
  "Kept as it is",
  "Next cup: 1 °C cooler, ratio 1:16.8",
  "Next cup: 2 °C cooler, ratio 1:17.1",
]

/** How was it? A row of the cupping form: five boxes on a line, one crossed. The machine's answer prints under it */
export function TasteCheck({ mark, onMark, draw = false, width = 354 }: { mark: number | null; onMark?: (i: number) => void; draw?: boolean; width?: number }) {
  const step = (width - 16) / 4
  return (
    <div style={{ width }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <span className={s.nameL} style={{ fontSize: 24, lineHeight: "28px" }}>
          How was it?
        </span>
        <span className={s.tSerial}>Optional</span>
      </div>
      <div style={{ position: "relative", height: 34, marginTop: 14 }}>
        <div style={{ position: "absolute", left: 8, right: 8, top: 8, borderTop: `0.5px solid ${INK.ink}` }} />
        {TASTE_CHECK.map((w, i) => (
          <button
            key={w}
            type="button"
            aria-label={w}
            aria-pressed={mark === i}
            onPointerDown={() => onMark?.(i)}
            style={{ position: "absolute", left: i * step, top: 0, width: 16, height: 16, padding: 0, border: `1px solid ${INK.ink}`, borderRadius: 2, background: INK.paper, cursor: "pointer" }}
          >
            {mark === i && (
              <svg width="22" height="22" viewBox="0 0 22 22" style={{ position: "absolute", left: -4, top: -5, overflow: "visible" }}>
                <g transform="translate(3 4)">
                  <Pen d={penCross(16, 30 + i)} draw={draw} width={1.6} />
                </g>
              </svg>
            )}
          </button>
        ))}
      </div>
      <div style={{ position: "relative", height: 20 }}>
        {TASTE_CHECK.map((w, i) => (i % 2 === 1 ? null : (
          <span
            key={w}
            style={{
              position: "absolute",
              left: i === 0 ? 0 : i === 4 ? undefined : i * step + 8,
              right: i === 4 ? 0 : undefined,
              translate: i === 0 || i === 4 ? undefined : "-50% 0",
              font: `${mark === i ? "italic 400 15px/18px" : "italic 400 15px/18px"} var(--serif)`,
              color: mark === i ? INK.ink : INK.i72,
              whiteSpace: "nowrap",
            }}
          >
            {w}
          </span>
        )))}
      </div>
      <div className={s.readout} style={{ marginTop: 12, minHeight: 14, color: mark === null ? INK.i48 : INK.ink }}>
        {mark === null ? "Cross one box. The next cup changes by itself." : `${TASTE_CHECK[mark]}. ${TASTE_REPLY[mark]}`}
      </div>
    </div>
  )
}

/**
 * The machine, drawn as the card's technical drawing would draw it: front elevation, hairline, the tank behind in hidden
 * line, the smoked-glass hopper in a tint. `ring` lights the control's state ring (found: pressing it pairs).
 */
export function MachineDrawing({ w = 120, ring = false, ghost = false, cups = 0 }: { w?: number; ring?: boolean; ghost?: boolean; cups?: number }) {
  const ink = ghost ? INK.i48 : INK.ink
  const dash = ghost ? "3 2.5" : undefined
  const level = 200 - Math.min(8, cups) * 4.2
  return (
    <svg width={w} height={(w * 220) / 120} viewBox="0 0 120 220" fill="none" stroke={ink} strokeWidth="1" strokeLinejoin="round" style={{ display: "block" }}>
      {/* the tank behind: hidden line */}
      <path d="M36 44 V30 H84 V44 M36 150 V156 M84 150 V156" strokeDasharray="3 2" stroke={INK.i48} />
      {/* hopper lid and smoked glass */}
      <rect x="33" y="6" width="54" height="5" rx="1.5" strokeDasharray={dash} />
      <path d="M35 11 H85 L79 50 H41 Z" fill={ghost ? "none" : INK.i12} strokeDasharray={dash} />
      <path d="M43 40 H77" stroke={INK.i48} strokeWidth="0.6" strokeDasharray={dash} />
      {/* body */}
      <rect x="30" y="50" width="60" height="100" rx="6" fill={INK.paper} strokeDasharray={dash} />
      {/* the one round control and its state ring */}
      <circle cx="60" cy="84" r="10.5" strokeDasharray={dash} />
      <circle cx="60" cy="84" r="14" stroke={ring ? INK.ink : INK.i24} strokeWidth={ring ? 2 : 0.75} />
      {/* outlet */}
      <path d="M54 150 V156 H66 V150" strokeDasharray={dash} />
      {/* carafe */}
      <path d="M44 162 H76 L78 168 V198 Q78 204 72 204 H48 Q42 204 42 198 V168 Z" fill={INK.paper} strokeDasharray={dash} />
      {cups > 0 && <path d={`M43 ${level} H77 V198 Q77 203 72 203 H48 Q43 203 43 198 Z`} fill={INK.i24} stroke="none" />}
      {/* base */}
      <rect x="24" y="204" width="72" height="8" rx="2" strokeDasharray={dash} />
    </svg>
  )
}

export { penTick }
