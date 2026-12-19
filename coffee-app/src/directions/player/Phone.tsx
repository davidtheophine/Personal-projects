import { useEffect, useRef, useState } from "react"
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform, type MotionValue } from "motion/react"
import { Droplet } from "lucide-react"
import { useBrew } from "../../brew/useBrew"
import { BAGS } from "../../brew/data"
import type { Bag, BagId, Brew } from "../../brew/types"
import type { PhoneProps, PhoneScreen } from "../types"
import { Sleeve } from "./Sleeve"
import { BarText, BrewButton, Cups, DialIn, Hero, HomeTrack, Levels, MachineGlyph, PlayerTop, QueueRow, Scrubber, Status, TasteCheck, TasteLine, barLine, kindOfBar, modeVars, type BarKind } from "./parts"
import { G, MODES, N, SPRING, queueAfter } from "./tokens"
import s from "./player.module.css"

const clamp = (v: number) => Math.max(0, Math.min(1, v))
const lerp = (a: number, b: number) => (p: number) => a + (b - a) * p

/** Now brewing: Home, and the bar at its foot that grows into the player (the Brew sheet) */
export function Phone({ screen, state, bag, still, onScreen }: PhoneProps) {
  const brew = useBrew(state, { still })
  const [cur, setCur] = useState<BagId>(bag.id)
  useEffect(() => setCur(bag.id), [bag.id])
  const [open, setOpen] = useState(screen === "brew")
  useEffect(() => setOpen(screen === "brew"), [screen])
  const [picked, setPicked] = useState<"bright" | "right" | "rich" | undefined>()
  const [note, setNote] = useState<string | null>(null)

  const go = (to: PhoneScreen) => {
    setOpen(to === "brew")
    onScreen?.(to)
  }

  const reduce = useReducedMotion()
  const p = useMotionValue(open ? 1 : 0)
  useEffect(() => {
    const to = open ? 1 : 0
    if (still || reduce) {
      p.set(to)
      return
    }
    const a = animate(p, to, open ? SPRING.open : SPRING.close)
    return () => a.stop()
  }, [open, still, reduce, p])

  const b = BAGS[cur]
  const kind: BarKind = brew.phase === "brewing" ? "brewing" : brew.phase === "done" ? "done" : brew.phase === "scheduled" ? "scheduled" : brew.blocked ? "water" : "ready"

  const press = () => {
    if (kind === "brewing") return brew.stop()
    if (kind === "done") {
      setPicked(undefined)
      return brew.stop()
    }
    if (kind === "water") return
    setNote(null)
    setPicked(undefined)
    brew.start()
    if (open) go("home")
  }

  const pick = (k: "bright" | "right" | "rich") => {
    setPicked(k)
    if (k === "bright") brew.setStrength(brew.strength + 0.15)
    if (k === "rich") brew.setStrength(brew.strength - 0.15)
    setNote(k === "right" ? "Next cup the same" : k === "bright" ? "Next cup a touch richer" : "Next cup a touch brighter")
    if (!still) window.setTimeout(() => brew.stop(), 700)
  }

  // the screen behind the player steps back as the player arrives
  const homeT = useTransform(p, (v) => `translateY(${v * 46}px) scale(${1 - v * 0.075})`)
  const homeR = useTransform(p, (v) => v * 40)
  const dim = useTransform(p, (v) => v * 0.34)
  const [statusLight, setStatusLight] = useState(open)
  useMotionValueEvent(p, "change", (v) => setStatusLight(v > 0.5))
  useEffect(() => setStatusLight(p.get() > 0.5), [open, p])

  return (
    <div className={s.root} data-open={open || undefined}>
      <motion.div className={s.homeLayer} style={{ transform: homeT, borderRadius: homeR }}>
        <Home still={still} brew={brew} bag={b} kind={kind} note={note} picked={picked} onPick={pick} onBag={(id) => setCur(id)} />
        <motion.div className={s.dim} style={{ opacity: dim, pointerEvents: open ? "auto" : "none" }} onClick={() => go("home")} />
      </motion.div>
      <Status ink={statusLight ? "#FFFFFF" : N.ink} />
      <Deck p={p} bag={b} brew={brew} kind={kind} open={open} onOpen={() => go("brew")} onClose={() => go("home")} onPress={press} still={still} />
    </div>
  )
}

/* ── Home: the room, its levels, the coffee loaded now, and what's up next ─────────────────── */
function Home({ brew, bag, kind, note, picked, onPick, onBag, still }: { still?: boolean; brew: Brew; bag: Bag; kind: BarKind; note: string | null; picked?: "bright" | "right" | "rich"; onPick: (k: "bright" | "right" | "rich") => void; onBag: (id: BagId) => void }) {
  const m = brew.machine
  return (
    <div className={s.home}>
      <header className={s.homeHead}>
        <h1 className={s.homeTitle}>Kitchen</h1>
        <button type="button" className={s.roundBtn} aria-label="Ondo settings">
          <MachineGlyph size={18} />
        </button>
      </header>
      <Levels water={m.water} beans={m.beans} onRefill={brew.refill} />
      <div className={s.heroSlot}>
        <Hero bag={bag} lifted={kind === "brewing" || kind === "done"} />
      </div>
      {kind === "brewing" ? (
        <HomeTrack progress={brew.progress} detail={brew.stageDetail} left={brew.timeLeft} run={!still} />
      ) : (
        <div className={s.under}>
          {kind === "scheduled" ? (
            <>
              <span className={s.underLead}>
                Ready at <span className={s.num}>{m.schedule.time}</span> tomorrow
              </span>
              <span className={s.underSoft}>{m.schedule.inText}</span>
            </>
          ) : kind === "done" ? (
            <>
              <span className={s.underLead}>Ready to pour</span>
              <span className={s.underSoft}>{brew.cups} cups</span>
            </>
          ) : (
            <>
              <span className={s.underNotes}>{note ?? bag.notes.map((n, i) => (i ? n.toLowerCase() : n)).join(", ")}</span>
              <span className={s.underMark}>
                <DialIn bag={bag} />
              </span>
            </>
          )}
        </div>
      )}
      {kind === "done" ? (
        <div className={s.homeCheck}>
          <TasteCheck bag={bag} picked={picked} onPick={onPick} />
        </div>
      ) : (
        <section className={s.queue}>
          <h2 className={s.queueTitle}>Up next</h2>
          {queueAfter(bag.id).map((id) => (
            <QueueRow key={id} bag={BAGS[id]} onClick={() => onBag(id)} />
          ))}
        </section>
      )}
    </div>
  )
}

/* ── the deck: one set of layers that is the bar at 0 and the player at 1 ──────────────────── */
function Deck({ p, bag, brew, kind, open, onOpen, onClose, onPress, still }: { p: MotionValue<number>; bag: Bag; brew: Brew; kind: BarKind; open: boolean; onOpen: () => void; onClose: () => void; onPress: () => void; still?: boolean }) {
  const mode = MODES[bag.id]
  const { bar, thumb, cover, play, sheetY, W, H } = G
  const coverX = (W - cover.s) / 2
  const k0 = thumb.s / cover.s
  const btn0 = G.bbtn.s / play.s
  const playX = W / 2 - play.s / 2
  const playY = play.cy - play.s / 2
  const bx0 = bar.x + bar.w - G.bbtn.dr - G.bbtn.s
  const by0 = bar.y + (bar.h - G.bbtn.s) / 2

  const clip = useTransform(p, (v) => {
    const t = lerp(bar.y - sheetY, 0)(v)
    const lr = lerp(bar.x, 0)(v)
    const bt = lerp(H - (bar.y + bar.h), 0)(v)
    const r = lerp(bar.r, 40)(v)
    return `inset(${t}px ${lr}px ${bt}px ${lr}px round ${r}px)`
  })
  const solid = useTransform(p, (v) => clamp(v * 1.6))
  const shadowO = useTransform(p, (v) => clamp(1 - v * 3))
  const coverT = useTransform(p, (v) => `translate(${lerp(bar.x + thumb.dx - coverX, 0)(v)}px, ${lerp(bar.y + thumb.dy - cover.y, 0)(v)}px) scale(${lerp(k0, 1)(v)})`)
  const coverR = useTransform(p, (v) => lerp(thumb.r / k0, cover.r)(v))
  const btnT = useTransform(p, (v) => `translate(${lerp(bx0 - playX, 0)(v)}px, ${lerp(by0 - playY, 0)(v)}px) scale(${lerp(btn0, 1)(v)})`)
  const barO = useTransform(p, (v) => clamp(1 - v * 4))
  const playerO = useTransform(p, (v) => clamp((v - 0.45) / 0.55))
  const playerT = useTransform(p, (v) => `translateY(${(1 - clamp((v - 0.45) / 0.55)) * 28}px)`)

  // drag the player down to put it back in the bar
  const drag = useRef<{ y: number; on: boolean; scale: number; last: number; t: number; v: number } | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const down = (e: React.PointerEvent) => {
    if (!open) return
    const r = root.current?.getBoundingClientRect()
    drag.current = { y: e.clientY, on: false, scale: r ? r.height / H : 1, last: e.clientY, t: performance.now(), v: 0 }
  }
  const move = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dy = (e.clientY - d.y) / d.scale
    if (!d.on && dy > 6) {
      d.on = true
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    }
    if (!d.on) return
    const now = performance.now()
    d.v = ((e.clientY - d.last) / d.scale / Math.max(1, now - d.t)) * 1000
    d.last = e.clientY
    d.t = now
    p.set(clamp(1 - Math.max(0, dy) / (bar.y - sheetY)))
  }
  const up = () => {
    const d = drag.current
    drag.current = null
    if (!d?.on) return
    if (p.get() < 0.82 || d.v > 700) onClose()
    else animate(p, 1, SPRING.open)
  }

  const btnKind = kindOfBar(kind)
  const live = kind === "brewing"
  const scrubLabel =
    kind === "brewing" ? (
      brew.stageDetail
    ) : kind === "done" ? (
      "Ready to pour"
    ) : kind === "scheduled" ? (
      <>
        Ready at <span className={s.num}>7:00</span> tomorrow
      </>
    ) : kind === "water" ? (
      <>
        <Droplet size={13} strokeWidth={2.4} className={s.inlineIcon} /> {brew.blocked}
      </>
    ) : (
      <>
        Heat to <span className={s.num}>{bag.recipe.tempC}°</span>, then bloom
      </>
    )

  return (
    <div ref={root} className={s.deck} style={modeVars(mode)} data-open={open || undefined} data-still={still || undefined}>
      <motion.div className={s.deckShadow} style={{ opacity: shadowO, left: bar.x, top: bar.y, width: bar.w, height: bar.h, borderRadius: bar.r }} />
      <motion.div className={s.surface} style={{ clipPath: clip, top: sheetY }} onClick={() => !open && onOpen()}>
        <span className={s.surfaceGlass} />
        <motion.span className={s.surfaceSolid} style={{ opacity: solid }} />
      </motion.div>

      {/* the bar's own words, which leave first */}
      <motion.div
        className={s.barWords}
        style={{ opacity: barO, left: bar.x + thumb.dx + thumb.s + 12, top: bar.y, height: bar.h, width: bar.w - thumb.dx - thumb.s - 12 - G.bbtn.s - G.bbtn.dr - 10, pointerEvents: open ? "none" : "auto" }}
        onClick={onOpen}
      >
        <BarText name={bag.name} line={barLine(kind, { cups: brew.cups, detail: brew.stageDetail, left: brew.timeLeft, reason: brew.blocked, time: brew.machine.schedule.time })} />
      </motion.div>

      {/* the player's own words and controls, which arrive last */}
      <motion.div className={s.player} style={{ opacity: playerO, transform: playerT, pointerEvents: open ? "auto" : "none" }}>
        <div className={s.dragZone} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <PlayerTop onClose={onClose} />
        </div>
        <div className={s.pTitle} style={{ top: cover.y + cover.s + 22 }}>
          <div className={s.pName}>{bag.name}</div>
          <div className={s.pSub}>
            {bag.roaster} · {bag.country}
          </div>
          <div className={s.pBadge}>
            <DialIn bag={bag} />
            <span className={s.pBadgeNums}>
              · <span className={s.num}>{bag.recipe.tempC}°</span> · <span className={s.num}>{bag.recipe.ratio}</span> · {bag.recipe.grind}
            </span>
          </div>
        </div>
        <div className={s.pScrub}>
          <Scrubber progress={brew.progress} live={live} label={scrubLabel} />
        </div>
        <div className={s.pTaste}>
          <TasteLine value={brew.strength} word={brew.strengthWord} onChange={brew.setStrength} locked={live} />
        </div>
        <div className={s.pCups}>
          <Cups value={brew.cups} onChange={brew.setCups} locked={live} max={brew.machine.water.cups} />
        </div>
      </motion.div>

      {/* shared layers: the cover and the button travel between the bar and the player */}
      <motion.div
        className={s.coverLayer}
        data-lifted={live || kind === "done" || undefined}
        style={{ left: coverX, top: cover.y, width: cover.s, height: cover.s, transform: coverT, borderRadius: coverR }}
        onClick={() => !open && onOpen()}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <Sleeve id={bag.id} size={cover.s} />
      </motion.div>
      <motion.div className={s.btnLayer} style={{ left: playX, top: playY, width: play.s, height: play.s, transform: btnT }}>
        <BrewButton kind={btnKind} size={play.s} progress={brew.progress} onClick={onPress} />
      </motion.div>
    </div>
  )
}
