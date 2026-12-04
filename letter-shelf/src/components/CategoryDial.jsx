// The category dial (config.js DIAL): an arc of fine lines, the inbox's categories along it, the
// current one over a white pin at its focus; a wide arc along the foot of the screen, or a small one
// in its bottom-right corner (the control panel's Dial).
//
//   drag along it    the next category (or the previous): the shelf tips into a stack, turns to
//                    that category's first envelope and tips back up (lib/cylinder.js); a flick
//                    does it too
//   tap a name       the same, to that one
//   hold it          it zooms in: its lines spread apart, one an envelope, finer ones growing in
//                    between, one continuous ruler of every envelope on the shelf. Slide the same
//                    finger to scrub through them, as far as you like: the ruler follows the finger,
//                    and the shelf steps from envelope to envelope with it, ticking (never resting
//                    between two); let go and it settles and zooms back out
//
// Drawn in its own picture over the shelf's (render/dial.js). It reads and turns the shelf's own
// shared values (MailShelf.jsx passes them in), so the shelf's ticks and baking carry on as they do
// for a drag on the shelf. Everything runs on the UI thread; React hears only the category (for
// VoiceOver) and the dial's shape.
//
// The finger is read by its angle round the arc's middle, so a drag along either shape turns it as
// a dial turns. The gestures race: a hold (a pan that activates after DIAL.holdMs without moving:
// Gesture Handler's activateAfterLongPress, which then follows the finger until it lifts), a drag (a
// pan that activates as soon as the finger moves) and a tap. A LongPress gesture would not do: it
// cancels itself as soon as the finger moves past its limit, even after it fires, so the ruler
// opened and shut again at the first slide.

import { useEffect, useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Canvas, Picture, Skia } from '@shopify/react-native-skia'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { Easing, ReduceMotion, cancelAnimation, useAnimatedReaction, useDerivedValue, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets'
import * as Haptics from 'expo-haptics'
import { CATEGORIES, CYLINDER, DIAL, SHELF } from '../config.js'
import { CATEGORY_OF } from '../data/mail.js'
import { categoryAt, switchTarget } from '../lib/categories.js'
import { turnMs } from '../lib/cylinder.js'
import { angleAt, categoryStep, geometryFor, inBox, turnBetween } from '../lib/dial.js'
import { shelfCapacity } from '../lib/shelf.js'
import { rubber } from '../lib/spring.js'
import { drawDial } from '../render/dial.js'
import { PHASE, focusIndex } from '../render/scene.js'

const COUNT = CATEGORIES.length
const LABELS = CATEGORIES.map((c) => c.label)
const CAP = 0.727 // Inter's cap height, of its size
const H = 240 // the dial's canvas: the strip along the foot of the screen either shape draws in
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1)
const EASE_TURN = Easing.bezier(0.65, 0, 0.35, 1) // the stack's turn: away, round and in again
const SNAP = { duration: 380, dampingRatio: 0.84 } // the dial settling on a category
const STEP_TO = { duration: 240, dampingRatio: 1 } // the shelf stepping to the envelope the ruler's at

// what the finger on the dial is doing
const IDLE = 0
const TURN = 1 // dragging it round to the next category
const RULER = 2 // held: zoomed in, scrubbing through the envelopes

function smooth01(x) {
  'worklet'
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}

// --- haptics (JS side), each with its visual in the same frame ----------------------------------
const stepTick = () => Haptics.selectionAsync()
const holdBump = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
const crossBump = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft)

/**
 * The dial's state, gestures and picture. The shelf's: view, kit, theme (shared), hidden (no art
 * yet, or the Undo pill is up), tuning, order, s, sTarget, phase, active, quiet (no focus ticks),
 * reduce (shared), zoom (the cylinder, 0 … 1), and its settleTo and capNow worklets.
 */
export function useCategoryDial({ view, kit, theme, hidden, tuning, order, s, sTarget, phase, active, quiet, reduce, zoom, settleTo, capNow }) {
  const dialC = useSharedValue(0) // the dial's turn at rest, in slots (fractional while it turns)
  const dialPos = useSharedValue(0) // the slot it's turned to (unbounded: it goes round and round)
  const open = useSharedValue(0) // zoomed into the ruler (0 … 1)
  const mode = useSharedValue(IDLE)
  const aLast = useSharedValue(0) // the finger's angle round the arc's middle, last frame
  const aSum = useSharedValue(0) // how far round it's gone since it took hold (radians, unwrapped)
  const eSum = useSharedValue(0) // the scrub so far, in envelopes
  const U0 = useSharedValue(0) // the shelf position the zoom began at
  const scrubU = useSharedValue(0) // the ruler's position, following the finger (the shelf steps after it)
  const snapTo = useSharedValue(0) // the envelope the shelf was last sent to
  const lastId = useSharedValue(0)
  const inFlight = useSharedValue(0) // the shelf's turn to another category in flight (its id), or 0
  const hiddenSV = useSharedValue(!!hidden)
  const away = useSharedValue(1) // hidden (1) … shown (0)
  const [category, setCategory] = useState(0) // for VoiceOver
  const [shape, setShape] = useState(() => tuning.get().dial || 0) // the control panel's Dial

  useEffect(() => {
    hiddenSV.set(!!hidden)
  }, [hidden, hiddenSV])
  useAnimatedReaction(
    () => tuning.get().dial || 0,
    (v, prev) => {
      if (v !== prev) scheduleOnRN(setShape, v)
    },
  )
  // the dial's shape for this screen (worklets ask for it afresh, so the Dial changes at once)
  const vw = view.w
  const vh = view.h

  const api = useMemo(() => {
    const G = () => {
      'worklet'
      return geometryFor(tuning.get().dial || 0, { w: vw, h: vh }, DIAL)
    }
    const ready = () => {
      'worklet'
      return phase.get() === PHASE.SHELF && active.get() === null && order.get().length > 0
    }
    const catAt = (pos) => {
      'worklet'
      const ids = order.get()
      if (!ids.length) return -1
      return categoryAt(ids, focusIndex(pos, ids.length, capNow().loop), CATEGORY_OF)
    }
    // the dial turned to category `cat`: the short way round (halfway round, `prefer`'s way)
    const showCategory = (cat, prefer, velocity) => {
      'worklet'
      if (cat < 0) return
      const pos = dialPos.get()
      const cur = ((pos % COUNT) + COUNT) % COUNT
      const step = categoryStep(cur, cat, COUNT, prefer)
      dialPos.set(pos + step)
      dialC.set(withSpring(pos + step, { ...SNAP, velocity: velocity || 0 }))
      scheduleOnRN(setCategory, cat)
    }
    const endSwitch = (id) => {
      'worklet'
      if (inFlight.get() !== id) return
      inFlight.set(0)
      quiet.set(false)
      // (where it landed, if a delete or a skip moved it)
      showCategory(catAt(s.get()), 1, 0)
    }
    // The shelf to the next (dir 1) or previous (−1) category's first envelope: it tips into the
    // stack, turns, and tips back up, one smooth move (Reduce Motion: it's simply there). A second
    // drag while it's turning goes on from where it was headed. Returns where it's going (a shelf
    // position), or null if there's nowhere to go.
    const switchCategory = (dir) => {
      'worklet'
      if (!ready()) return null
      const cap = capNow()
      const from = inFlight.get() ? sTarget.get() : Math.round(s.get())
      const target = switchTarget(order.get(), CATEGORY_OF, COUNT, from, dir, cap.loop)
      if (target === null) return null
      const id = lastId.get() + 1
      lastId.set(id)
      inFlight.set(id)
      sTarget.set(target)
      cancelAnimation(s)
      if (reduce.get()) {
        s.set(target)
        endSwitch(id)
        return target
      }
      quiet.set(true)
      const ms = turnMs(target - s.get(), CYLINDER)
      s.set(withTiming(target, { duration: ms, easing: EASE_TURN, reduceMotion: ReduceMotion.Never }, (done) => done && endSwitch(id)))
      const z = zoom.get()
      zoom.set(
        withSequence(
          withTiming(1, { duration: Math.max(60, ms * 0.34 * (1 - z)), easing: EASE_OUT, reduceMotion: ReduceMotion.Never }),
          withTiming(1, { duration: ms * 0.14, reduceMotion: ReduceMotion.Never }),
          withTiming(0, { duration: ms * 0.52, easing: EASE_IN_OUT, reduceMotion: ReduceMotion.Never }),
        ),
      )
      return target
    }
    // a finger on the shelf mid-turn takes it from there: back out of the stack, quickly
    const cancelSwitch = () => {
      'worklet'
      if (!inFlight.get() && zoom.get() < 1e-3) return
      inFlight.set(0)
      quiet.set(false)
      cancelAnimation(zoom)
      zoom.set(withTiming(0, { duration: 200, easing: EASE_OUT, reduceMotion: ReduceMotion.Never }))
    }
    // a step to the next (or previous) category, the dial turning with it (its spin carried on)
    const step = (dir, velocity) => {
      'worklet'
      const target = switchCategory(dir)
      if (target === null) {
        dialC.set(withSpring(dialPos.get(), { ...SNAP, velocity: velocity || 0 }))
        return false
      }
      showCategory(catAt(target), dir, velocity)
      scheduleOnRN(stepTick)
      return true
    }
    // --- dragged along: one category at a time ---
    const turnTo = (slots) => {
      'worklet'
      dialC.set(dialPos.get() + rubber(slots, -1, 1))
    }
    const letGo = (slots, vSlots) => {
      'worklet'
      const fast = Math.abs(vSlots) > DIAL.flick
      const dir = Math.abs(slots) > DIAL.commit ? Math.sign(slots) : fast ? Math.sign(vSlots) : 0
      if (dir !== 0) step(dir, vSlots)
      else dialC.set(withSpring(dialPos.get(), { ...SNAP, velocity: vSlots }))
    }
    // --- held: the ruler ---
    const openRuler = () => {
      'worklet'
      if (!ready()) return false
      // a turn in flight stops where it is; the scrub takes it from there
      if (inFlight.get()) cancelSwitch()
      cancelAnimation(s)
      const here = Math.round(s.get())
      settleTo(here, 0)
      mode.set(RULER)
      U0.set(here)
      eSum.set(0)
      scrubU.set(here)
      snapTo.set(here)
      open.set(withSpring(1, { duration: 420, dampingRatio: 0.86 }))
      scheduleOnRN(holdBump)
      return true
    }
    // the ruler at shelf position u (fractional), round and round (a shelf that doesn't loop gives at
    // its ends); the shelf steps to the envelope nearest it, each step a quick settle
    const rulerTo = (u) => {
      'worklet'
      const cap = capNow()
      const n = order.get().length
      const x = cap.loop ? u : rubber(u, 0, Math.max(0, n - 1))
      scrubU.set(x)
      let t = Math.round(x)
      if (!cap.loop) t = Math.min(Math.max(0, t), Math.max(0, n - 1))
      if (t === snapTo.get()) return
      snapTo.set(t)
      sTarget.set(t)
      s.set(withSpring(t, { ...STEP_TO, reduceMotion: ReduceMotion.Never }))
    }
    const closeRuler = () => {
      'worklet'
      if (mode.get() !== RULER) return
      mode.set(IDLE)
      open.set(withSpring(0, { duration: 360, dampingRatio: 0.92 }))
      const cap = capNow()
      const n = order.get().length
      let target = Math.round(scrubU.get())
      if (!cap.loop) target = Math.min(Math.max(0, target), Math.max(0, n - 1))
      // the ruler settles on it as it zooms back out; the shelf is there already, or nearly
      scrubU.set(withSpring(target, { duration: 260, dampingRatio: 1 }))
      settleTo(target, 0)
      showCategory(catAt(target), 1, 0)
    }
    // --- a tap on a name: that one ---
    const tapAt = (x, y) => {
      'worklet'
      if (mode.get() !== IDLE) return
      const g = G()
      const k = Math.round(dialC.get() + (g.f * turnBetween(g.p, angleAt(x, y, g.cx, g.cy))) / g.step)
      const dir = Math.sign(k - dialPos.get())
      if (dir !== 0) step(dir, 0)
    }
    return { G, ready, catAt, showCategory, switchCategory, cancelSwitch, step, turnTo, letGo, openRuler, rulerTo, closeRuler, tapAt }
    // shared values are stable for the component's life (and the dial's place with the screen)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vw, vh])

  // the dial follows the shelf: scrolled (or scrubbed) into another category, it turns to it, and
  // a scrub that crosses into another category bumps as it does
  useAnimatedReaction(
    () => {
      const ids = order.get()
      if (!ids.length) return -1
      const loop = shelfCapacity(ids.length, tuning.get().visible, SHELF.loop).loop
      return categoryAt(ids, focusIndex(s.get(), ids.length, loop), CATEGORY_OF)
    },
    (cat, prev) => {
      if (cat < 0 || cat === prev) return
      if (prev === null || prev === undefined) {
        // where the shelf starts: no turn
        dialPos.set(cat)
        dialC.set(cat)
        scheduleOnRN(setCategory, cat)
        return
      }
      if (mode.get() === RULER) scheduleOnRN(crossBump)
      if (inFlight.get() || mode.get() === TURN) return
      api.showCategory(cat, 1, 0)
    },
  )
  // it steps aside while an email is open, and while the Undo pill is up
  useAnimatedReaction(
    () => phase.get() !== PHASE.SHELF || hiddenSV.get(),
    (h, prev) => {
      if (h !== prev) away.set(withTiming(h ? 1 : 0, { duration: h ? 140 : 260, easing: EASE_OUT }))
    },
  )

  // --- the gestures: read by the finger's angle round the arc's middle -------------------------
  const gesture = useMemo(() => {
    const on = (e) => {
      'worklet'
      return away.get() < 0.5 && inBox(e.absoluteX, e.absoluteY, api.G().touch, 6)
    }
    // the finger's turn round the arc's middle since last frame (radians)
    const turned = (e) => {
      'worklet'
      const g = api.G()
      const a = angleAt(e.absoluteX, e.absoluteY, g.cx, g.cy)
      const d = turnBetween(aLast.get(), a)
      aLast.set(a)
      aSum.set(aSum.get() + d)
      return d
    }
    // how fast it was turning as it was let go, radians a second: (x·vy − y·vx) / r²
    const spin = (e) => {
      'worklet'
      const g = api.G()
      const x = e.absoluteX - g.cx
      const y = e.absoluteY - g.cy
      return (x * e.velocityY - y * e.velocityX) / Math.max(1, x * x + y * y)
    }
    // held still, then slid: zoomed in, scrubbing as far as the finger goes (faster when it's fast)
    const hold = Gesture.Pan()
      .activateAfterLongPress(DIAL.holdMs)
      .shouldCancelWhenOutside(false)
      .onStart((e) => {
        'worklet'
        if (!on(e) || !api.openRuler()) return
        const g = api.G()
        aLast.set(angleAt(e.absoluteX, e.absoluteY, g.cx, g.cy))
        aSum.set(0)
      })
      .onUpdate((e) => {
        'worklet'
        if (mode.get() !== RULER) return
        const g = api.G()
        const d = turned(e)
        const boost = 1 + DIAL.boost * smooth01((Math.abs(spin(e)) * Math.hypot(e.absoluteX - g.cx, e.absoluteY - g.cy) - 450) / 1100)
        // (its lines follow the finger round: a turn the previous way brings the next envelope up)
        eSum.set(eSum.get() - (g.f * d * boost) / g.per)
        api.rulerTo(U0.get() + eSum.get())
      })
      .onFinalize(() => {
        'worklet'
        api.closeRuler()
      })
    // dragged along: the dial turns with the finger, a category at most, and moves on as it's let go
    const drag = Gesture.Pan()
      .minDistance(10)
      .shouldCancelWhenOutside(false)
      .onBegin((e) => {
        'worklet'
        const g = api.G()
        aLast.set(angleAt(e.absoluteX, e.absoluteY, g.cx, g.cy))
        aSum.set(0)
      })
      .onStart((e) => {
        'worklet'
        if (!on(e) || !api.ready()) return
        mode.set(TURN)
        cancelAnimation(dialC)
      })
      .onUpdate((e) => {
        'worklet'
        turned(e)
        if (mode.get() !== TURN) return
        const g = api.G()
        api.turnTo((-g.f * aSum.get()) / g.step)
      })
      .onEnd((e) => {
        'worklet'
        if (mode.get() !== TURN) return
        mode.set(IDLE)
        const g = api.G()
        api.letGo((-g.f * aSum.get()) / g.step, (-g.f * spin(e)) / g.step)
      })
      .onFinalize(() => {
        'worklet'
        // taken away by the system mid-drag: back to rest
        if (mode.get() === TURN) {
          mode.set(IDLE)
          api.letGo(0, 0)
        }
      })
    const tap = Gesture.Tap()
      .maxDuration(240)
      .maxDistance(10)
      .onEnd((e, ok) => {
        'worklet'
        if (ok && on(e)) api.tapAt(e.absoluteX, e.absoluteY)
      })
    return Gesture.Race(hold, drag, tap)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api])

  // --- the picture ---
  const font = useMemo(() => (kit ? Skia.Font(kit.typeface('inter', 500), DIAL.font) : null), [kit])
  // each name's glyphs and their advances, measured once: the picture sets them on the curve
  const names = useMemo(
    () =>
      LABELS.map((l) => {
        if (!font) return { ids: [], widths: [], total: 0 }
        const ids = font.getGlyphIDs(l)
        const widths = font.getGlyphWidths(ids)
        return { ids, widths, total: widths.reduce((t, w) => t + w, 0) }
      }),
    [font],
  )
  const picture = useDerivedValue(() => {
    const rec = Skia.PictureRecorder()
    const c = rec.beginRecording()
    const ids = order.get()
    const t = tuning.get()
    const loop = shelfCapacity(ids.length, t.visible, SHELF.loop).loop
    const G = geometryFor(t.dial || 0, { w: vw, h: vh }, DIAL)
    const op = open.get()
    const D = { ox: 0, oy: vh - H, names, font, capH: DIAL.font * CAP, c: dialC.get(), open: op, U: op > 0.001 ? scrubU.get() : s.get(), U0: U0.get(), ids, of: CATEGORY_OF, loop, alpha: 1 - away.get(), onLight: theme.get() === 'light' }
    drawDial(Skia, c, G, D, DIAL)
    return rec.finishRecordingAsPicture()
  })

  const touch = useMemo(() => geometryFor(shape, { w: vw, h: vh }, DIAL).touch, [shape, vw, vh])
  return { api, gesture, picture, category, touch }
}

/** The dial's canvas along the foot of the screen, and the patch a finger takes hold of it in. */
export default function CategoryDial({ dial, view }) {
  const onAction = (e) => {
    const dir = e.nativeEvent.actionName === 'increment' ? 1 : e.nativeEvent.actionName === 'decrement' ? -1 : 0
    if (dir) scheduleOnUI(dial.api.step, dir, 0)
  }
  const b = dial.touch
  return (
    <>
      <Canvas pointerEvents="none" style={[styles.canvas, { top: view.h - H, width: view.w, height: H }]}>
        <Picture picture={dial.picture} />
      </Canvas>
      <GestureDetector gesture={dial.gesture}>
        <View
          collapsable={false}
          style={[styles.touch, { left: b.x, top: b.y, width: b.w, height: b.h }]}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Category"
          accessibilityValue={{ text: LABELS[dial.category] || '' }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={onAction}
        />
      </GestureDetector>
    </>
  )
}

const styles = StyleSheet.create({
  canvas: { position: 'absolute', left: 0 },
  touch: { position: 'absolute' },
})
