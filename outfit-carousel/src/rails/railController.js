import { createSpring, stepSpring, setTarget, holdSpring } from '../motion/spring.js'
import { project, withRubberband, createVelocityTracker } from '../motion/project.js'
import { RAIL, RAILS, MOTION, STAGE, springFor } from '../config.js'

// Position is expressed as a continuous item index: `pos` is the index sitting at
// the origin. Item i therefore lives at (i - pos) * spacing along the rail axis.
// Snap targets are just the integers, and bounds are [0, count-1].

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const TAU = Math.PI * 2

export function createRailController(counts, onSelect) {
  const rails = RAILS.map((r) => {
    const rad = (r.angle * Math.PI) / 180
    const count = counts[r.id]
    const start = Math.floor(count / 2) // mid-collection: items fall on BOTH sides
    return {
      ...r,
      rad,
      dir: [Math.cos(rad), Math.sin(rad)],
      count,
      pos: createSpring({ value: start, ...springFor('rail') }),
      glow: createSpring({ value: 0, ...springFor('highlight') }),
      selected: start,
      tracker: createVelocityTracker(6),
      wheelTimer: 0,
      held: false,
    }
  })

  const c = {
    rails,
    active: -1,
    dragging: false,
    dragRail: -1,
    dragStartT: 0,
    dragStartPos: 0,
    dragMoved: 0,
    committed: false,
  }

  // --- hover targeting -----------------------------------------------------
  // One handler, no per-rail hitboxes: fold the pointer's angle into [0, PI)
  // because a rail is an axis, not a direction, then take the nearest.
  c.hoverAt = (x, y) => {
    if (c.dragging) return
    const r = Math.hypot(x, y)
    if (r < STAGE.radius) { c.active = -1; return }
    let a = Math.atan2(y, x)
    a = ((a % Math.PI) + Math.PI) % Math.PI
    const tol = (RAIL.hoverToleranceDeg * Math.PI) / 180
    let best = -1, bestD = Infinity
    rails.forEach((rail, i) => {
      let d = Math.abs(a - rail.rad)
      d = Math.min(d, Math.PI - d) // wrap across the fold
      if (d < bestD) { bestD = d; best = i }
    })
    c.active = bestD <= tol ? best : -1
  }

  c.clearHover = () => { if (!c.dragging) c.active = -1 }

  // --- wheel ---------------------------------------------------------------
  // Accumulate continuously (trackpads emit a stream with their own momentum),
  // then project + snap once the stream goes quiet.
  c.wheel = (delta, now) => {
    if (c.active < 0) return
    const rail = rails[c.active]
    rail.held = true
    rail.wheelTimer = now
    holdSpring(rail.pos, rail.pos.value + delta * 0.01)
    rail.tracker.add(rail.pos.value, now)
  }

  // --- drag ----------------------------------------------------------------
  const axisT = (rail, x, y) => x * rail.dir[0] + y * rail.dir[1]

  c.dragStart = (x, y, now) => {
    if (c.active < 0) return
    const rail = rails[c.active]
    c.dragging = true
    c.dragRail = c.active
    c.committed = false
    c.dragMoved = 0
    c.dragStartT = axisT(rail, x, y)
    c.dragStartPos = rail.pos.value
    rail.held = true
    rail.tracker.reset()
    rail.tracker.add(rail.pos.value, now)
  }

  c.dragMove = (x, y, now) => {
    if (!c.dragging) return
    const rail = rails[c.dragRail]
    const t = axisT(rail, x, y)
    const dWorld = t - c.dragStartT
    c.dragMoved = Math.abs(dWorld)
    // hysteresis, expressed in world units rather than px so it is resolution-independent
    if (!c.committed && c.dragMoved < MOTION.dragThreshold * MOTION.worldPerPx) return
    c.committed = true
    // 1:1 along the axis: dragging toward +dir carries items with the pointer
    holdSpring(rail.pos, c.dragStartPos - dWorld / RAIL.spacing)
    rail.tracker.add(rail.pos.value, now)
  }

  c.dragEnd = () => {
    if (!c.dragging) return
    const rail = rails[c.dragRail]
    c.dragging = false
    rail.held = false
    if (!c.committed) return
    const v = rail.tracker.get() // items / second
    settle(rail, v)
  }

  // Land where the flick was THROWN, not where it was released.
  function settle(rail, v) {
    const projected = rail.pos.value + project(v, MOTION.decel)
    const capped = clamp(
      projected,
      rail.pos.value - MOTION.maxFlingItems,
      rail.pos.value + MOTION.maxFlingItems,
    )
    const target = clamp(Math.round(capped), 0, rail.count - 1)
    setTarget(rail.pos, target, v) // hand off velocity -- no seam
  }

  // --- per-frame -----------------------------------------------------------
  c.step = (dt, now) => {
    rails.forEach((rail, i) => {
      // a quiet wheel stream means the gesture ended
      if (rail.held && !c.dragging && rail.wheelTimer && now - rail.wheelTimer > MOTION.wheelEndMs) {
        rail.held = false
        rail.wheelTimer = 0
        settle(rail, rail.tracker.get())
      }
      if (!rail.held) stepSpring(rail.pos, dt)
      setTarget(rail.glow, i === c.active ? 1 : 0)
      stepSpring(rail.glow, dt)

      const shown = c.display(rail)
      const sel = clamp(Math.round(shown), 0, rail.count - 1)
      if (sel !== rail.selected) {
        rail.selected = sel
        onSelect?.(rail.id, sel)
      }
    })
  }

  // Resistance past the ends. Applied for display only, so the spring keeps
  // pulling the raw value back into range underneath.
  c.display = (rail) =>
    withRubberband(rail.pos.value, 0, rail.count - 1, 3.2)

  return c
}
