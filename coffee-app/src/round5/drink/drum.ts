import { animate, motionValue, type AnimationPlaybackControls, type MotionValue } from "motion/react"
import { useLayoutEffect, useState, type KeyboardEvent, type PointerEvent, type RefObject, type WheelEvent } from "react"
import { SPRING } from "../kit"

/**
 * The drum: a real cylinder, as iOS's picker is. Every row sits on a drum of radius R whose axis runs across the
 * phone; a row `o` rows from the centre is turned `o × step` round it (step = pitch / R, so the rows are `pitch`
 * apart along the drum's face) and seen through one shared perspective:
 *
 *   transform: translateZ(−R) rotateX(−angle) translateZ(R) scale(k)   (the parent: perspective P, origin on the focus row)
 *
 * The centre row faces you, white and full size; the rest turn away, shorter, smaller and dimmer, and past 90° they're
 * round the back. The perspective is long (a telephoto view, 2400), so a row's letters stay upright: a short one leans
 * the type like italics wherever it isn't straight ahead. The nearness a short view would give (rows smaller as they
 * turn away) is put back with `scale(k)`, k = near / (near − z), about the row's own start, so its left edge holds. The drum turns with the hand 1:1 (a drag of `pitch` px is one row), keeps the flick's momentum
 * (Apple's projection), and the kit's spring settles it on a row, carrying the release velocity. A tap on a row turns
 * it to the centre. A wheel or trackpad turns it too.
 */
export type Geom = {
  /** the drum's radius, px */
  R: number
  /** the rows' spacing along the drum's face, px (a drag of this much turns it one row) */
  pitch: number
  /** the perspective distance, px (long: the type stays upright) */
  P: number
  /** the view distance the rows' size falls off by, px (they get smaller as they turn away) */
  near: number
  /** extra room round the drum's face after the centre row, px (for a second line under the focused one) */
  gap?: number
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))

/** a row's angle on the drum, radians, `o` rows from the centre (+ below) */
export const angleOf = (o: number, g: Geom) => (o * g.pitch + (g.gap ?? 0) * clamp(o, 0, 1)) / g.R

/** where a row lands on screen: its y from the focus row (px, + below), its scale, and how much of its height shows */
export function seen(o: number, g: Geom) {
  const a = angleOf(o, g)
  const z = g.R * Math.cos(a) - g.R
  const k = g.P / (g.P - z)
  return { a, y: g.R * Math.sin(a) * k, scale: k, squash: Math.cos(a) * k }
}

/** a row's transform, and whether it's on the front of the drum */
export function place(o: number, g: Geom) {
  const a = angleOf(o, g)
  const z = g.R * Math.cos(a) - g.R
  const k = g.near / (g.near - z)
  return { transform: `translateZ(${-g.R}px) rotateX(${-a}rad) translateZ(${g.R}px) scale(${k})`, front: Math.abs(a) < Math.PI / 2 - 0.02 }
}

/** how bright a row is, by rows from the centre: white at the centre, then his dim white (38 %), then fainter */
export function fade(o: number, stops: number[] = [1, 0.38, 0.16, 0]) {
  const x = Math.abs(o)
  const i = Math.floor(x)
  if (i >= stops.length - 1) return stops[stops.length - 1]
  return stops[i] + (stops[i + 1] - stops[i]) * (x - i)
}

/** a surface the drum turns from: its geometry, and where its focus row is (px from its top) */
export type Surface = { geom: Geom; cy: number; taps?: boolean }

type Drag = { id: number; y0: number; p0: number; scale: number; top: number; moved: boolean; hist: { t: number; y: number }[]; s: Surface }

/** Apple's momentum projection (Designing Fluid Interfaces), in rows: where a flick of v rows/s comes to rest */
const DECELERATION = 0.996
const project = (v: number) => ((v / 1000) * DECELERATION) / (1 - DECELERATION)

/** soft ends: past the first or last row the drum follows less and less (rubber band) */
const rubber = (x: number, d = 1, c = 0.55) => (x * d * c) / (d + c * Math.abs(x))

/**
 * One drum's state, shared by every surface that turns it (the wheel under the sheet, the machine's display): the
 * position in rows (a motion value), the drag, and who to tell when the row in the centre changes.
 */
export class Drum {
  readonly pos: MotionValue<number>
  count: number
  /** the row in the centre, as last told */
  picked: number
  onPick?: (i: number) => void
  private drag: Drag | null = null
  private anim: AnimationPlaybackControls | null = null
  private timer = 0

  constructor(count: number, at: number) {
    this.count = count
    this.picked = at
    this.pos = motionValue(at)
    this.pos.on("change", (v) => {
      const near = clamp(Math.round(v), 0, this.count - 1)
      if (near !== this.picked) {
        this.picked = near
        this.onPick?.(near)
      }
    })
  }

  get busy() {
    return this.drag !== null || (this.anim !== null && this.anim.state === "running")
  }

  private bounded(x: number) {
    const max = this.count - 1
    return x < 0 ? -rubber(-x) : x > max ? max + rubber(x - max) : x
  }

  /** turn to a row on the kit's spring, carrying a velocity (rows/s) */
  to(target: number, velocity = 0) {
    const t = clamp(Math.round(target), 0, this.count - 1)
    this.anim?.stop()
    window.clearTimeout(this.timer)
    const left = t - this.pos.get()
    // a flick toward an end mustn't throw the drum far past it: the spring takes no more speed than the distance asks
    const v = Math.sign(velocity) * Math.min(Math.abs(velocity), 3 + 7 * Math.abs(left))
    this.anim = animate(this.pos, t, { ...SPRING, velocity: v })
  }

  /** stop where it is, on the nearest row, and tell (Choose while it's still turning takes the row it names) */
  settle() {
    this.anim?.stop()
    window.clearTimeout(this.timer)
    this.drag = null
    const t = clamp(Math.round(this.pos.get()), 0, this.count - 1)
    this.pos.set(t)
    return t
  }

  /** the row the order says, without a turn (on arriving, or when frozen) */
  jump(at: number) {
    this.anim?.stop()
    window.clearTimeout(this.timer)
    this.picked = at
    this.pos.set(at)
  }

  /** a new list under the drum (the time wheel's slots when the day changes): its length, and the row to sit on, unturned */
  resize(count: number, at: number) {
    this.count = count
    this.drag = null
    this.jump(clamp(at, 0, count - 1))
  }

  /** where a tap at `y` px from the focus row lands, in rows (the drum's projection, inverted) */
  private rowsAt(y: number, g: Geom) {
    let lo = -3.4
    let hi = 3.4
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2
      if (seen(mid, g).y < y) lo = mid
      else hi = mid
    }
    return (lo + hi) / 2
  }

  /** the handlers a surface spreads on its element */
  bind(s: Surface) {
    return {
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        if (e.button !== 0) return
        const el = e.currentTarget
        el.setPointerCapture(e.pointerId)
        this.anim?.stop()
        window.clearTimeout(this.timer)
        const r = el.getBoundingClientRect()
        const scale = r.height / (el.offsetHeight || r.height) || 1
        this.drag = { id: e.pointerId, y0: e.clientY, p0: this.pos.get(), scale, top: r.top, moved: false, hist: [{ t: e.timeStamp, y: e.clientY }], s }
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        const d = this.drag
        if (!d || e.pointerId !== d.id) return
        const dy = (e.clientY - d.y0) / d.scale
        if (!d.moved && Math.abs(dy) < 4) return
        d.moved = true
        this.pos.set(this.bounded(d.p0 - dy / d.s.geom.pitch))
        d.hist.push({ t: e.timeStamp, y: e.clientY })
        while (d.hist.length > 2 && e.timeStamp - d.hist[0].t > 90) d.hist.shift()
      },
      onPointerUp: (e: PointerEvent<HTMLElement>) => {
        const d = this.drag
        if (!d || e.pointerId !== d.id) return
        this.drag = null
        if (!d.moved) {
          if (!d.s.taps) return this.to(this.pos.get())
          const y = (e.clientY - d.top) / d.scale - d.s.cy
          return this.to(this.pos.get() + this.rowsAt(y, d.s.geom))
        }
        const a = d.hist[0]
        const b = d.hist[d.hist.length - 1]
        const dt = Math.max(16, b.t - a.t)
        const v = -((b.y - a.y) / d.scale / dt) * 1000 / d.s.geom.pitch // rows/s, + = toward the later rows
        const p = this.pos.get()
        this.to(p + project(v), v)
      },
      onPointerCancel: () => {
        if (!this.drag) return
        this.drag = null
        this.to(this.pos.get())
      },
      onWheel: (e: WheelEvent<HTMLElement>) => {
        const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
        if (!dy) return
        // a mouse wheel's notch is one row; a trackpad turns it continuously, then it settles
        if (Math.abs(dy) >= 60 && Number.isInteger(dy)) return this.to(Math.round(this.pos.get()) + Math.sign(dy))
        this.anim?.stop()
        this.pos.set(this.bounded(this.pos.get() + dy / s.geom.pitch))
        window.clearTimeout(this.timer)
        this.timer = window.setTimeout(() => this.to(this.pos.get()), 140)
      },
      onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
        const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0
        if (!step) return
        e.preventDefault()
        this.to(Math.round(this.pos.get()) + step)
      },
    }
  }
}

/**
 * One drum per phone and name ("drink", "cups", "day", "time"), so every surface that turns the same thing turns one
 * drum: the drink's wheel under the sheet and the machine's display turn together
 */
const drums = new WeakMap<Element, Map<string, Drum>>()

/**
 * The phone's drum by name, found from an element inside it, and its position in rows, live. Frozen (`still`), it's
 * just the order's row: nothing listens, nothing moves.
 */
export function useDrum(ref: RefObject<HTMLElement | null>, count: number, at: number, still: boolean, name = "drink") {
  const [drum, setDrum] = useState<Drum | null>(null)
  const [pos, setPos] = useState(at)
  useLayoutEffect(() => {
    if (still) return
    const phone = ref.current?.closest("[data-r5-phone]")
    if (!phone) return
    let all = drums.get(phone)
    if (!all) drums.set(phone, (all = new Map()))
    let d = all.get(name)
    if (!d) all.set(name, (d = new Drum(count, at)))
    else if (d.count !== count) d.resize(count, at)
    else if (!d.busy) d.jump(at)
    setDrum(d)
    setPos(d.pos.get())
    return d.pos.on("change", setPos)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still, name])
  return { drum, pos: still || !drum ? at : pos }
}
