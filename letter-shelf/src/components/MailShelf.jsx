// @refresh reset
// (every envelope is baked once, when this mounts: a live edit remounts it, so they're baked again)
// The inbox: one Skia canvas, re-recorded every frame on the UI thread, and the gestures that
// drive it. Nothing here re-renders React while you touch it; React only hears about a delete
// (for the Undo pill).
//
// On the shelf: drag up and down (a flick lands at most a couple of envelopes away), tap one on a
// shelf to bring it to the middle, swipe the one in the middle sideways to delete it, tap it to
// open it. The dial in the corner (CategoryDial.jsx) turns it to another category: the shelf zooms
// out into a cylinder and turns there (lib/cylinder.js); held, the dial scrubs the category. Open: drag to read (the page slides up as a whole, and stops at its end); at its top,
// pull it down to put it away — past a third of the way, or with a flick, it goes; short of that
// it springs back. A tap on its handle puts it away too.

import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Canvas, Picture, Skia } from '@shopify/react-native-skia'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { Easing, ReduceMotion, cancelAnimation, useAnimatedReaction, useDerivedValue, useFrameCallback, useSharedValue, withDecay, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets'
import * as Haptics from 'expo-haptics'
import { CATEGORY_OF, SHELF_ORDER } from '../data/mail.js'
import CategoryDial, { useCategoryDial } from './CategoryDial.jsx'
import { CATEGORIES, CURL, HAPTICS, LETTER, PAPER, SHELF, SWIPE } from '../config.js'
import { buildArt, buildFocus, compileEffects, loadArtworks, loadFonts, loadPortraits } from '../render/art.js'
import { ENVELOPE_TYPES } from '../look/envelopeTypes.js'
import { PHASE, drawScene, focusIndex, focusLayout, hitCard, shelfCards, shelfFrame, shelfPaintOrder, thrownMatrix } from '../render/scene.js'
import { SHRED } from '../render/shred.js'
import { loopDistance, shelfCapacity } from '../lib/shelf.js'
import { rubber, settleSpring, throwTarget } from '../lib/spring.js'
import { BACK_Z, FLAP_COMMIT, PULL_FULL, SHEET_TOP, TURN_MS, closeFlap, closeFold, flapFor, liftFor, openFlap, openFold, outFlapAt, outFold, pullTime, sheetCloseTimes, sheetOpenTimes, sheetOutTimes } from '../lib/sheetMotion.js'
import { flapLagTarget } from '../lib/flapBend.js'

const W = PAPER.width
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1)
const REDUCED_MS = 240 // Reduce Motion: the open and close are a crossfade this long
const COMMIT = 0.33 // of PULL_FULL: let go past this and the sheet goes back in its envelope
const FLICK = 450 // pt/s down: a flick this fast puts it away, however short the pull

// what the finger is doing
const NONE = 0
const SCRUB = 1
const THROW = 2
const READ = 3
const MAYBE_THROW = 4
const BUSY = 5
const FLAP = 6 // turned over: lifting its flap
const UNTURN = 7 // turned over: a drag off it turns it back

// --- haptics (JS side), each paired with its visual in the same frame ---------------------------
let lastTick = 0
function tick() {
  const now = Date.now()
  if (now - lastTick < HAPTICS.minGapMs) return
  lastTick = now
  Haptics.selectionAsync()
}
const commitBump = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
const liftBump = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
const landBump = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft)
// the tearing: a quick ripple of light taps as the tear runs across it
const shredBump = () => {
  for (let i = 0; i < 4; i++) setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), 30 + i * 55)
}

const MailShelf = forwardRef(function MailShelf({ tuning, view, reduce, dev, theme = 'dark', dialHidden = false, onDeleted, onRestored, onOpenChange }, ref) {
  // Everything printed on paper: fonts, portraits and the stamps' artworks load once, then every
  // envelope is baked in its own set (look/looks.js).
  const [kit, setKit] = useState(null)
  const [portraits, setPortraits] = useState(null)
  const [artworks, setArtworks] = useState(null)
  const effects = useMemo(() => compileEffects(), [])
  useEffect(() => {
    loadFonts().then(setKit)
    loadPortraits().then(setPortraits)
    loadArtworks().then(setArtworks)
  }, [])
  // the tuning panel's Envelopes: each its own, or every one the same type (look/envelopeTypes.js).
  // The new set is baked a beat after the choice, so the panel shows it at once and the shelf follows
  const typeAt = (i) => (ENVELOPE_TYPES[i] && ENVELOPE_TYPES[i].look) || null
  const [envChoice, setEnvChoice] = useState(() => tuning.get().envelopes ?? 0)
  const [envType, setEnvType] = useState(() => tuning.get().envelopes ?? 0)
  useAnimatedReaction(
    () => tuning.get().envelopes ?? 0,
    (v, prev) => {
      if (v !== prev) scheduleOnRN(setEnvChoice, v)
    },
  )
  useEffect(() => {
    const t = setTimeout(() => setEnvType(envChoice), 30)
    return () => clearTimeout(t)
  }, [envChoice])
  // and its See-through: how much a see-through envelope lets through is baked into its paper, so
  // they're baked again once the slider has rested a moment (not on every step of a drag)
  const [seeChoice, setSeeChoice] = useState(() => tuning.get().seeThrough ?? 1)
  const [seeThrough, setSeeThrough] = useState(() => tuning.get().seeThrough ?? 1)
  useAnimatedReaction(
    () => tuning.get().seeThrough ?? 1,
    (v, prev) => {
      if (v !== prev) scheduleOnRN(setSeeChoice, v)
    },
  )
  useEffect(() => {
    const t = setTimeout(() => setSeeThrough(seeChoice), 350)
    return () => clearTimeout(t)
  }, [seeChoice])
  const art = useMemo(() => (kit && portraits && artworks ? buildArt(kit, effects, portraits, W, undefined, typeAt(envType), { seeThrough }, artworks) : null), [kit, effects, portraits, artworks, envType, seeThrough])
  const font = useMemo(() => (kit ? Skia.Font(kit.typeface('inter', 500), 12) : null), [kit])
  // the word a swipe uncovers
  const label = useMemo(() => {
    if (!kit) return null
    const f = Skia.Font(kit.typeface('inter', 600), 17)
    return { font: f, w: f.getTextWidth('Delete'), capH: 17 * 0.727 }
  }, [kit])
  const artSV = useSharedValue(null)
  const artRef = useRef(null)
  const baked = useRef(null) // the id the JS side last baked

  const order = useSharedValue(SHELF_ORDER.slice()) // by category (data/mail.js), each one run of envelopes
  const focus = useSharedValue(null) // the email in focus, baked (render/art.js buildFocus)
  const pendingOpen = useSharedValue(null) // tapped before it was baked: open once it is
  const s = useSharedValue(0) // the shelf position, in cards
  const sTarget = useSharedValue(0)
  const shifts = useSharedValue({}) // per id: how many places a card still has to travel
  const gap = useSharedValue(0) // 1 → 0 as the cards close a gap (or open one)
  const zoom = useSharedValue(0) // turning to another category: 0 the shelf at rest … 1 the cylinder (lib/cylinder.js)
  const active = useSharedValue(null) // the email opening, open, or being thrown away
  const swipeX = useSharedValue(0)
  const armed = useSharedValue(false)
  const swiping = useSharedValue(false) // the swipe's word showing
  const shred = useSharedValue(null) // an envelope shredding (render/shred.js)
  const shredT = useSharedValue(0) // s since it was let go
  const quiet = useSharedValue(false) // no focus ticks while a gap closes
  const phase = useSharedValue(PHASE.SHELF)
  const openMs = useSharedValue(0) // ms into the open
  const turnMs = useSharedValue(0) // ms into turning over (0 … TURN_MS), turned over
  const flapSV = useSharedValue(0) // turned over: how open its flap is (0 … 1)
  const flapLift0 = useSharedValue(0) // the flap's lift where the finger took hold of it
  const outFlap = useSharedValue(-1) // opening: from turned over, its flap let go this open (−1: from the shelf)
  const pendingTurn = useSharedValue(false) // the tap waiting for its bake turns it over (not opens it)
  const closeMs = useSharedValue(0) // ms into the close (a pull holds it part-way)
  const u = useSharedValue(0) // the sheet scrolled, pt
  const u0 = useSharedValue(0)
  const pulled = useSharedValue(0) // pt pulled down from the sheet's top
  // the paper's give: how far its panels bow with the speed of the fold (flex), and how far the
  // top panel's free edge lags the scroll (curl), each a spring that overshoots a little and settles
  const flex = useSharedValue(0)
  const flexV = useSharedValue(0)
  const lastFold = useSharedValue(-1)
  const curl = useSharedValue(0)
  const curlV = useSharedValue(0)
  const lastU = useSharedValue(0)
  // and the flap's: how far its free end trails its speed (it swings past and settles as it stops)
  const flapFlex = useSharedValue(0)
  const flapFlexV = useSharedValue(0)
  const lastFlap = useSharedValue(-1)
  const flapHeld = useSharedValue(false) // a finger has the flap by its tip
  // and the envelopes on the shelf curling in the air as it moves: how far (−1 … 1), on a spring
  // that follows the shelf's speed (config.js CURL)
  const shelfCurl = useSharedValue(dev.curl !== undefined ? Number(dev.curl) : 0)
  const shelfCurlV = useSharedValue(0)
  const lastS = useSharedValue(null)
  const forceReduce = dev.reduce !== undefined // ?reduce: Reduce Motion, for the simulator
  const reduceSV = useSharedValue(!!reduce || forceReduce)
  const themeSV = useSharedValue(theme)
  const fps = useSharedValue(dev.fps !== undefined ? 16 : 0)
  const frameError = useSharedValue(false)
  const debug = dev.debug !== undefined
  const diag = useSharedValue('')
  // gesture state
  const ctx = useSharedValue(NONE)
  const bx = useSharedValue(0)
  const by = useSharedValue(0)
  const s0 = useSharedValue(0)
  const lastMove = useSharedValue(0)
  const wasMoving = useSharedValue(false)
  const activated = useSharedValue(false)

  useEffect(() => {
    reduceSV.set(!!reduce || forceReduce)
  }, [reduce, forceReduce, reduceSV])
  useEffect(() => {
    themeSV.set(theme)
  }, [theme, themeSV])

  // --- the frame ----------------------------------------------------------------------------------
  // Every shared value is read right here, in the derived value's own body: Reanimated only finds
  // a mapper's inputs in its own closure, so reads tucked inside a helper would freeze the picture.
  const picture = useDerivedValue(() => {
    const state = {
      view,
      tuning: tuning.get(),
      order: order.get(),
      art: artSV.get(),
      focus: focus.get(),
      s: s.get(),
      shifts: shifts.get(),
      gap: gap.get(),
      zoom: zoom.get(),
      active: active.get(),
      swipeX: swipeX.get(),
      swiping: swiping.get(),
      armed: armed.get(),
      label,
      shred: shred.get(),
      shredT: shredT.get(),
      theme: themeSV.get(),
      phase: phase.get(),
      turnMs: turnMs.get(),
      flap: flapSV.get(),
      outFlap: outFlap.get(),
      openMs: openMs.get(),
      closeMs: closeMs.get(),
      u: u.get(),
      flex: flex.get(),
      curl: curl.get(),
      shelfCurl: shelfCurl.get(),
      flapFlex: flapFlex.get(),
      reduce: reduceSV.get(),
      fps: fps.get(),
      font,
      diag: debug ? diag.get() : '',
    }
    const rec = Skia.PictureRecorder()
    const c = rec.beginRecording() // no bounds: a bounds rect adds an R-tree that culls badly under perspective
    try {
      drawScene(c, state)
    } catch (err) {
      // a frame that throws would take the whole app down: log it once and draw nothing
      if (!frameError.get()) {
        frameError.set(true)
        console.error('[letter-shelf] frame failed:', err && err.message)
      }
      if (debug) diag.set(`frame failed: ${err && err.message}`)
    }
    return rec.finishRecordingAsPicture()
  })

  // The paper's give, a frame at a time (and the frame-time readout, ?fps).
  useFrameCallback((f) => {
    const dt = f.timeSincePreviousFrame
    if (dt === null || dt === undefined || dt <= 0) return
    if (fps.get() > 0) fps.set(fps.get() * 0.92 + dt * 0.08)
    const sec = Math.min(0.05, dt / 1000)
    const still = reduceSV.get()
    // how folded the letter is, and so how fast it's folding: the panels bow with it, and swing
    // back a little as it stops
    const ph = phase.get()
    const cm = closeMs.get()
    const fold = ph === PHASE.OPENING ? (outFlap.get() >= 0 ? outFold(openMs.get(), outFlap.get()) : openFold(openMs.get())) : ph === PHASE.CLOSING || (ph === PHASE.SHEET && cm > 0.5) ? closeFold(cm) : ph === PHASE.SHEET ? 0 : 1
    const lf = lastFold.get()
    lastFold.set(fold)
    const vf = lf < 0 || still ? 0 : (fold - lf) / sec
    const follow = (x, v, target, hz, zeta) => {
      const w = 2 * Math.PI * hz
      const a = w * w * (target - x) - 2 * zeta * w * v
      const nv = v + a * sec
      return [x + nv * sec, nv]
    }
    const ft = Math.max(-1.2, Math.min(1.2, vf * 0.55))
    const fx = flex.get()
    const fv = flexV.get()
    if (Math.abs(ft) > 1e-4 || Math.abs(fx) > 1e-4 || Math.abs(fv) > 1e-3) {
      const [x, v] = follow(fx, fv, ft, 2.2, 0.32)
      flex.set(Math.abs(x) < 1e-4 && Math.abs(ft) < 1e-4 && Math.abs(v) < 1e-3 ? 0 : x)
      flexV.set(v)
    }
    // the flap's speed: its free end trails it, swings past as it stops, and settles
    const fl = ph === PHASE.BACK ? flapSV.get() : ph === PHASE.OPENING ? (outFlap.get() >= 0 ? outFlapAt(openMs.get(), outFlap.get()) : openFlap(openMs.get())) : ph === PHASE.CLOSING || (ph === PHASE.SHEET && cm > 0.5) ? closeFlap(cm) : ph === PHASE.SHEET ? 1 : 0
    const lfl = lastFlap.get()
    lastFlap.set(fl)
    // held by its tip and pulled, it's the crease that lags (it curls more the faster it's pulled);
    // moving on its own (springing open or shut), the free end trails
    const give = tuning.get().flapGive ?? 1
    const wt = lfl < 0 || still ? 0 : (flapHeld.get() ? -1 : 1) * give * flapLagTarget((Math.PI * (fl - lfl)) / sec)
    const gx = flapFlex.get()
    const gv = flapFlexV.get()
    if (Math.abs(wt) > 1e-4 || Math.abs(gx) > 1e-4 || Math.abs(gv) > 1e-3) {
      const [x, v] = follow(gx, gv, wt, 2.6, 0.3)
      flapFlex.set(Math.abs(x) < 1e-4 && Math.abs(wt) < 1e-4 && Math.abs(v) < 1e-3 ? 0 : x)
      flapFlexV.set(v)
    }
    // the shelf's speed: its envelopes' free ends trail it, curling, and swing a little past as it stops
    // (?curl=0.8 holds a curl, for screenshots)
    const sv = s.get()
    const ls = lastS.get()
    lastS.set(sv)
    if (dev.curl === undefined) {
      const ds = ls === null ? 0 : sv - ls
      const vs = still || Math.abs(ds) > 3 ? 0 : ds / sec
      const st = Math.max(-1, Math.min(1, vs * CURL.gain))
      const sx = shelfCurl.get()
      const sw = shelfCurlV.get()
      if (Math.abs(st) > 1e-4 || Math.abs(sx) > 1e-4 || Math.abs(sw) > 1e-3) {
        const [x, v] = follow(sx, sw, st, CURL.hz, CURL.zeta)
        shelfCurl.set(Math.abs(x) < 1e-4 && Math.abs(st) < 1e-4 && Math.abs(v) < 1e-3 ? 0 : Math.max(-1.2, Math.min(1.2, x)))
        shelfCurlV.set(v)
      }
    }
    // the page's speed: the top panel's free edge trails a quick scroll
    const uu = u.get()
    const vu = still ? 0 : (uu - lastU.get()) / sec
    lastU.set(uu)
    const ct = Math.max(-1, Math.min(1, vu / 1400))
    const cx = curl.get()
    const cv = curlV.get()
    if (Math.abs(ct) > 1e-4 || Math.abs(cx) > 1e-4 || Math.abs(cv) > 1e-3) {
      const [x, v] = follow(cx, cv, ct, 1.6, 0.42)
      curl.set(Math.abs(x) < 1e-4 && Math.abs(ct) < 1e-4 && Math.abs(v) < 1e-3 ? 0 : x)
      curlV.set(v)
    }
  })

  // Bake the email in focus (JS thread, in steps) and hand it to the UI thread. The last few are
  // kept, so coming back to one (an Undo, a scrub back) opens it without baking it again. A bake
  // the shelf has moved on from is abandoned between its steps. `now` skips the short rest a
  // settle waits for (a tap that's waiting to open it).
  const devPose = useRef(null)
  const cache = useRef(new Map()) // id → baked focus, most recent last
  const baking = useRef({ id: null, want: null, timer: 0 })
  const handOver = (f) => {
    baked.current = f.id
    focus.set(f)
    if (devPose.current) {
      devPose.current(f)
      return
    }
    // tapped while it was baking: turn it over (or open it) now
    scheduleOnUI((id) => {
      'worklet'
      if (pendingOpen.get() !== id) return
      if (pendingTurn.get()) api.startTurn()
      else api.startOpen()
    }, f.id)
  }
  const prepareFocus = (id, now = false) => {
    const a = artRef.current
    if (!a) return
    const b = baking.current
    b.want = id
    clearTimeout(b.timer)
    const hit = cache.current.get(id)
    if (hit) {
      cache.current.delete(id)
      cache.current.set(id, hit)
      handOver(hit)
      return
    }
    if (b.id === id) return // already on its way
    const run = async () => {
      if (b.want !== id) return
      b.id = id
      const t0 = Date.now()
      let f = null
      try {
        f = await buildFocus(a, id, undefined, undefined, () => baking.current.want !== id || artRef.current !== a)
      } catch (err) {
        console.error('[letter-shelf] baking the email failed:', err && err.message)
        diag.set(`bake failed: ${err && err.message}`)
      }
      if (b.id === id) b.id = null
      // the art was baked again under it (Envelopes, or See-through): what it made is the old art's
      if (f && artRef.current !== a) f = null
      if (!f) {
        // abandoned for another, or for the new art: bake what's wanted now
        if (b.want && b.id === null && (b.want !== id || artRef.current !== a)) prepareFocus(b.want, true)
        return
      }
      cache.current.set(id, f)
      while (cache.current.size > 4) cache.current.delete(cache.current.keys().next().value)
      diag.set(`baked ${id} in ${Date.now() - t0} ms (${f.height} pt)`)
      if (b.want === id) handOver(f)
      // the shelf moved on as this one finished: bake that one now
      else if (b.want && b.id === null) prepareFocus(b.want, true)
    }
    if (b.id) return // one's baking: it hands over to this when it's done (or abandons)
    if (now) run()
    else b.timer = setTimeout(run, 260)
  }

  // --- the opening and closing ---------------------------------------------------------------------
  const api = useMemo(() => {
    const capNow = () => {
      'worklet'
      return shelfCapacity(order.get().length, tuning.get().visible, SHELF.loop)
    }
    const focusId = () => {
      'worklet'
      const ids = order.get()
      if (!ids.length) return null
      return ids[focusIndex(sTarget.get(), ids.length, capNow().loop)]
    }
    const settleTo = (target, v) => {
      'worklet'
      sTarget.set(target)
      s.set(withSpring(target, { ...settleSpring(SHELF.settleSec, v), reduceMotion: ReduceMotion.Never }))
    }
    // The email in focus is baked on the JS thread when the shelf settles on it.
    const ensureFocus = (id) => {
      'worklet'
      const cur = focus.get()
      if (cur && cur.id === id) return
      scheduleOnRN(prepareFocus, id)
    }
    const layNow = () => {
      'worklet'
      return focusLayout(view, artSV.get(), focus.get())
    }
    const frameNow = () => {
      'worklet'
      return { view, tuning: tuning.get(), order: order.get(), art: artSV.get(), s: s.get(), shifts: shifts.get(), gap: gap.get() }
    }
    const inFocusCard = (x, y) => {
      'worklet'
      const a = artSV.get()
      if (!a) return false
      const left = view.cx - a.card.w / 2
      return x >= left - 6 && x <= left + a.card.w + 6 && y >= view.cy - a.card.h / 2 - 6 && y <= view.cy + a.card.h / 2 + 6
    }
    const startOpen = () => {
      'worklet'
      const id = active.get()
      const f = focus.get()
      if (!f || f.id !== id || phase.get() !== PHASE.SHELF) return
      pendingOpen.set(null)
      cancelAnimation(u)
      u.set(0)
      closeMs.set(0)
      openMs.set(0)
      outFlap.set(-1)
      phase.set(PHASE.OPENING)
      const total = reduceSV.get() ? REDUCED_MS : sheetOpenTimes().total
      openMs.set(
        withTiming(total, { duration: total, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (done) => {
          if (done) {
            phase.set(PHASE.SHEET)
            scheduleOnRN(landBump)
          }
        }),
      )
      scheduleOnRN(liftBump)
    }
    const openLetter = () => {
      'worklet'
      const id = focusId()
      if (id === null) return
      active.set(id)
      pendingTurn.set(false)
      const f = focus.get()
      if (f && f.id === id) startOpen()
      else {
        // not baked yet (the shelf only just settled): open the moment it is
        pendingOpen.set(id)
        scheduleOnRN(prepareFocus, id, true)
      }
    }
    // --- turned over first: a tap turns it over, lifting its flap opens it ---
    // the envelope turned over, nearer: where a finger takes hold of it (its open flap above it too)
    const inBackCard = (x, y) => {
      'worklet'
      const a = artSV.get()
      if (!a) return false
      const k = LETTER.perspective / (LETTER.perspective - BACK_Z)
      const hw = (a.card.w * k) / 2 + 12
      const hh = (a.card.h * k) / 2 + 12
      const up = flapSV.get() > 0.45 ? 0.7 * hh : 0
      return x >= view.cx - hw && x <= view.cx + hw && y >= view.cy - hh - up && y <= view.cy + hh
    }
    // turned over, the flap lifts a little and falls back, once: it can be lifted
    const hintFlap = () => {
      'worklet'
      if (phase.get() !== PHASE.BACK || ctx.get() === FLAP) return
      flapSV.set(withSequence(withTiming(0.13, { duration: 240, easing: EASE_OUT }), withSpring(0, { duration: 520, dampingRatio: 0.55 })))
    }
    const startTurn = () => {
      'worklet'
      const id = active.get()
      const f = focus.get()
      if (!f || f.id !== id || phase.get() !== PHASE.SHELF) return
      pendingOpen.set(null)
      cancelAnimation(flapSV)
      flapSV.set(0)
      outFlap.set(-1)
      turnMs.set(0)
      phase.set(PHASE.BACK)
      turnMs.set(withTiming(TURN_MS, { duration: TURN_MS, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (done) => done && hintFlap()))
      scheduleOnRN(liftBump)
    }
    const turnOver = () => {
      'worklet'
      const id = focusId()
      if (id === null) return
      active.set(id)
      pendingTurn.set(true)
      const f = focus.get()
      if (f && f.id === id) startTurn()
      else {
        pendingOpen.set(id)
        scheduleOnRN(prepareFocus, id, true)
      }
    }
    // back over onto its shelf, from however far it had turned
    const turnBack = () => {
      'worklet'
      if (phase.get() !== PHASE.BACK) return
      cancelAnimation(turnMs)
      cancelAnimation(flapSV)
      flapSV.set(withTiming(0, { duration: 160, easing: EASE_OUT }))
      const from = turnMs.get()
      turnMs.set(
        withTiming(0, { duration: Math.max(140, from), easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (done) => {
          if (!done) return
          phase.set(PHASE.SHELF)
          flapSV.set(0)
          active.set(null)
          scheduleOnRN(landBump)
        }),
      )
    }
    // the flap let go past the point: open from here
    const openFromBack = () => {
      'worklet'
      if (phase.get() !== PHASE.BACK) return
      cancelAnimation(flapSV)
      cancelAnimation(turnMs)
      const f0 = Math.min(1, Math.max(0, flapSV.get()))
      turnMs.set(TURN_MS)
      outFlap.set(f0)
      cancelAnimation(u)
      u.set(0)
      closeMs.set(0)
      openMs.set(0)
      phase.set(PHASE.OPENING)
      const total = sheetOutTimes(f0).total
      openMs.set(
        withTiming(total, { duration: total, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (done) => {
          if (done) {
            phase.set(PHASE.SHEET)
            scheduleOnRN(landBump)
          }
        }),
      )
      scheduleOnRN(commitBump)
    }
    const finishClose = () => {
      'worklet'
      phase.set(PHASE.SHELF)
      turnMs.set(0)
      flapSV.set(0)
      outFlap.set(-1)
      closeMs.set(0)
      openMs.set(0)
      u.set(0)
      active.set(null)
      scheduleOnRN(landBump)
    }
    // put it away, from `from` ms into the close (where a pull let go)
    const closeFrom = (from) => {
      'worklet'
      const p = phase.get()
      if (p !== PHASE.SHEET && p !== PHASE.OPENING) return
      cancelAnimation(u)
      cancelAnimation(openMs)
      const reduceNow = reduceSV.get()
      const total = reduceNow ? REDUCED_MS : sheetCloseTimes().total
      const start = reduceNow ? 0 : Math.min(from, total - 1)
      phase.set(PHASE.CLOSING)
      closeMs.set(start)
      closeMs.set(withTiming(total, { duration: total - start, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (done) => done && finishClose()))
    }
    // a short pull, let go: the close runs back to the open sheet
    const springBack = () => {
      'worklet'
      closeMs.set(withTiming(0, { duration: 220, easing: EASE_OUT, reduceMotion: ReduceMotion.Never }))
    }
    // Move the cards after an insert or removal: each one starts where it was on screen and glides
    // to its new place. A card hidden at both ends (or crossing the loop's seam) just jumps.
    const reflow = (prev, next, sPrev, sNext) => {
      'worklet'
      const vis = tuning.get().visible + 1
      const c0 = shelfCapacity(prev.length, tuning.get().visible, SHELF.loop)
      const c1 = shelfCapacity(next.length, tuning.get().visible, SHELF.loop)
      const was = {}
      for (let j = 0; j < prev.length; j++) was[prev[j]] = loopDistance(j, sPrev, prev.length, c0.loop)
      const sh = {}
      for (let j = 0; j < next.length; j++) {
        const id = next[j]
        if (was[id] === undefined) continue
        const now = loopDistance(j, sNext, next.length, c1.loop)
        const d = was[id] - now
        const hidden = Math.abs(was[id]) > vis && Math.abs(now) > vis
        const seam = Math.sign(was[id]) !== Math.sign(now) && Math.abs(d) > 2
        if (!hidden && !seam && Math.abs(d) > 1e-6) sh[id] = d
      }
      shifts.set(sh)
      gap.set(1)
      quiet.set(true)
      gap.set(
        withSpring(0, { ...settleSpring(SHELF.settleSec), reduceMotion: ReduceMotion.Never }, (done) => {
          if (done) quiet.set(false)
        }),
      )
    }
    const wrapPos = (x, n) => {
      'worklet'
      return n > 0 ? x - n * Math.floor(x / n) : 0
    }
    const removeActive = (sign) => {
      'worklet'
      const prev = order.get()
      const id = active.get()
      const i = prev.indexOf(id)
      if (i < 0) return
      const n = prev.length
      const loopNow = capNow().loop
      const sPrev = loopNow ? wrapPos(sTarget.get(), n) : sTarget.get()
      const next = prev.slice(0, i).concat(prev.slice(i + 1))
      const c1 = shelfCapacity(next.length, tuning.get().visible, SHELF.loop)
      let sNext = sPrev
      if (!c1.loop) sNext = Math.min(Math.max(0, Math.round(loopNow ? i : sPrev)), Math.max(0, next.length - 1))
      reflow(prev, next, sPrev, sNext)
      order.set(next)
      s.set(sNext)
      sTarget.set(sNext)
      swipeX.set(0)
      active.set(null)
      if (onDeleted) scheduleOnRN(onDeleted, id, i, sign)
    }
    // Let go far enough: it shreds where it is (render/shred.js), and the shelf closes up at once.
    const shredNow = (sign, vx) => {
      'worklet'
      swiping.set(false)
      const S = frameNow()
      const id = active.get()
      if (S.art && id !== null && !reduceSV.get()) {
        const F = shelfFrame(S, 0)
        const cards = shelfCards(S, F)
        let card = null
        for (let k = 0; k < cards.length; k++) if (cards[k].id === id) card = cards[k]
        if (card && S.art.faces[id]) {
          cancelAnimation(shredT)
          shred.set({ face: S.art.faces[id], back: S.art.edges[id] || [0.92, 0.92, 0.9], w: card.w, h: card.h, m: thrownMatrix(S, F, card, swipeX.get()), sign, vx, seed: 1 + Math.random() * 97 })
          shredT.set(0)
          shredT.set(
            withTiming(SHRED.duration, { duration: SHRED.duration * 1000, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (done) => {
              if (done) shred.set(null)
            }),
          )
        }
      }
      removeActive(sign)
    }
    // (dev: the shred held `t` s in, for screenshots)
    const shredAt = (sign, t) => {
      'worklet'
      active.set(focusId())
      shredNow(sign, 0)
      cancelAnimation(shredT)
      shredT.set(t)
    }
    const restore = (id, index, sign) => {
      'worklet'
      cancelAnimation(shredT)
      shred.set(null)
      swiping.set(false)
      const prev = order.get()
      if (prev.indexOf(id) >= 0) return
      const at = Math.min(Math.max(0, index), prev.length)
      const n = prev.length
      const loopNow = capNow().loop
      const sPrev = n === 0 ? 0 : loopNow ? wrapPos(s.get(), n) : s.get()
      const next = prev.slice(0, at).concat([id], prev.slice(at))
      reflow(prev, next, sPrev, at)
      order.set(next)
      cancelAnimation(s)
      s.set(at)
      sTarget.set(at)
      active.set(id)
      swipeX.set(sign * (view.w + W * 0.2))
      swipeX.set(withSpring(0, { duration: 460, dampingRatio: 0.86 }, (done) => done && active.set(null)))
      if (onRestored) scheduleOnRN(onRestored, id)
    }
    const goToCard = (d) => {
      'worklet'
      settleTo(Math.round(s.get() + d), 0)
    }
    const throwAway = (sign) => {
      'worklet'
      const id = focusId()
      if (id === null || phase.get() !== PHASE.SHELF) return
      active.set(id)
      swiping.set(true)
      swipeX.set(withTiming(sign * W * 0.42, { duration: 260, easing: EASE_OUT }, (done) => done && shredNow(sign, 0)))
      scheduleOnRN(commitBump)
    }
    return { capNow, focusId, settleTo, ensureFocus, layNow, frameNow, inFocusCard, startOpen, openLetter, inBackCard, startTurn, turnOver, turnBack, openFromBack, closeFrom, springBack, removeActive, shredNow, shredAt, restore, goToCard, throwAway }
    // shared values are stable for the component's life
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // the category dial in the corner: it turns the shelf (zoomed out into the cylinder) and scrubs it
  const dial = useCategoryDial({ view, kit, theme: themeSV, hidden: !art || dialHidden, tuning, order, s, sTarget, phase, active, quiet, reduce: reduceSV, zoom, settleTo: api.settleTo, capNow: api.capNow })
  // (a worklet may hold the dial's worklets, never the dial itself: its gesture can't cross threads)
  const cancelSwitch = dial.api.cancelSwitch
  const dialStep = dial.api.step
  const openRuler = dial.api.openRuler
  const scrubTo = dial.api.rulerTo

  useEffect(() => {
    artRef.current = art
    artSV.set(art)
    if (!art) return
    baked.current = null
    cache.current.clear()
    // (dev: ?shred=0.6 holds a shred 0.6 s in, once the envelopes are baked)
    if (dev.shred !== undefined) setTimeout(() => scheduleOnUI(api.shredAt, Number(dev.dir) < 0 ? -1 : 1, Number(dev.shred) || 0.5), 400)
    const ids = order.get()
    const i = Math.round(sTarget.get())
    prepareFocus(ids[((i % ids.length) + ids.length) % ids.length])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [art])

  // --- gestures ------------------------------------------------------------------------------------
  const gesture = useMemo(() => {
    const per = SHELF.dragPerCard
    const pan = Gesture.Pan()
      .minDistance(SHELF.tapSlop)
      .onBegin((e) => {
        'worklet'
        bx.set(e.absoluteX)
        by.set(e.absoluteY)
        lastMove.set(Date.now())
        activated.set(false)
        const p = phase.get()
        if (p === PHASE.SHEET) {
          // reading: a touch stops a coasting page where it is
          cancelAnimation(u)
          u0.set(u.get())
          pulled.set(0)
          ctx.set(READ)
          wasMoving.set(false)
          return
        }
        if (p === PHASE.BACK) {
          // turned over: a drag on it lifts its flap (once it's all the way round); one off it
          // turns it back over
          wasMoving.set(false)
          if (turnMs.get() >= TURN_MS - 0.5 && api.inBackCard(e.x, e.y)) {
            cancelAnimation(flapSV)
            const L = api.layNow()
            flapLift0.set(liftFor(flapSV.get(), L ? L.tip * (LETTER.perspective / (LETTER.perspective - BACK_Z)) : 100))
            ctx.set(FLAP)
            flapHeld.set(true)
          } else ctx.set(UNTURN)
          return
        }
        if (p !== PHASE.SHELF || active.get() !== null) {
          ctx.set(BUSY)
          wasMoving.set(true)
          return
        }
        // a touch stops a moving shelf where it is, like a scroll view (turning to another
        // category, it comes back out of the cylinder as it stops)
        cancelSwitch()
        const moving = Math.abs(s.get() - sTarget.get()) > 0.002
        wasMoving.set(moving)
        cancelAnimation(s)
        if (!moving) s.set(sTarget.get())
        s0.set(s.get())
        ctx.set(!moving && api.inFocusCard(e.x, e.y) ? MAYBE_THROW : SCRUB)
      })
      .onStart((e) => {
        'worklet'
        activated.set(true)
        // Gesture Handler zeroes translation when a pan activates, so the axis comes from the
        // touch's own positions since it began.
        const dx = e.absoluteX - bx.get()
        const dyy = e.absoluteY - by.get()
        const sideways = Math.abs(dx) > Math.abs(dyy)
        if (ctx.get() === MAYBE_THROW) ctx.set(sideways ? THROW : SCRUB)
        if (ctx.get() === UNTURN) {
          api.turnBack()
          ctx.set(BUSY)
        }
        if (ctx.get() === THROW) {
          active.set(api.focusId())
          armed.set(false)
          swiping.set(true)
        }
      })
      .onUpdate((e) => {
        'worklet'
        const dx = e.absoluteX - bx.get()
        const dyy = e.absoluteY - by.get()
        if (Math.abs(e.velocityX) > 8 || Math.abs(e.velocityY) > 8) lastMove.set(Date.now())
        const c0 = ctx.get()
        if (c0 === SCRUB) {
          const raw = s0.get() - dyy / per
          const cap = api.capNow()
          s.set(cap.loop ? raw : rubber(raw, 0, Math.max(0, order.get().length - 1)))
        } else if (c0 === THROW) {
          swipeX.set(dx)
          const past = Math.abs(dx) > SWIPE.commit * W
          if (past !== armed.get()) {
            armed.set(past)
            if (past) scheduleOnRN(commitBump)
          }
        } else if (c0 === FLAP) {
          // the flap's tip goes with the finger
          const L = api.layNow()
          const tip = L ? L.tip * (LETTER.perspective / (LETTER.perspective - BACK_Z)) : 100
          flapSV.set(Math.min(1, flapFor(flapLift0.get() - dyy, tip)))
        } else if (c0 === READ) {
          const L = api.layNow()
          if (!L) return
          // the page follows the finger; dragged down past its top, the pull takes hold of the
          // sheet to put it away (the fold goes with the finger)
          const raw = u0.get() - dyy / L.s
          if (raw < 0) {
            u.set(0)
            pulled.set(-raw * L.s)
            closeMs.set(reduceSV.get() ? 0 : pullTime(-raw * L.s))
          } else {
            u.set(Math.min(L.range, raw))
            pulled.set(0)
            closeMs.set(0)
          }
        }
      })
      .onEnd((e) => {
        'worklet'
        const still = Date.now() - lastMove.get() > SHELF.pauseMs
        const c0 = ctx.get()
        if (c0 === SCRUB) {
          const v = still ? 0 : -e.velocityY / per
          const cap = api.capNow()
          let target = throwTarget(s.get(), s0.get(), v, SHELF.throwSec, SHELF.throwMax)
          if (!cap.loop) target = Math.min(Math.max(0, target), Math.max(0, order.get().length - 1))
          api.settleTo(target, v)
        } else if (c0 === THROW) {
          const x = swipeX.get()
          const vx = still ? 0 : e.velocityX
          const fast = Math.abs(vx) > SWIPE.velocity && Math.sign(vx) === Math.sign(x || vx)
          if (Math.abs(x) > SWIPE.commit * W || fast) {
            const sign = (fast ? Math.sign(vx) : Math.sign(x)) || 1
            if (!armed.get()) scheduleOnRN(commitBump)
            scheduleOnRN(shredBump)
            // it shreds where it is, the scraps carrying on the way it was going
            api.shredNow(sign, vx)
          } else {
            swipeX.set(
              withSpring(0, { duration: 320, dampingRatio: 0.82, velocity: vx }, (done) => {
                if (done) {
                  active.set(null)
                  swiping.set(false)
                }
              }),
            )
          }
        } else if (c0 === FLAP) {
          const up = still ? 0 : -e.velocityY
          const f = flapSV.get()
          const dyy = e.absoluteY - by.get()
          // past the point (or flicked up), it opens; pulled down, it turns back over; short of
          // it, the flap falls shut
          if (f > FLAP_COMMIT || (up > 500 && f > 0.04)) api.openFromBack()
          else if (dyy > 70 || up < -700) api.turnBack()
          else flapSV.set(withSpring(0, { duration: 420, dampingRatio: 0.62, velocity: -up / 200 }))
        } else if (c0 === READ) {
          const L = api.layNow()
          if (pulled.get() > 0) {
            const v = still ? 0 : e.velocityY
            if (pulled.get() > COMMIT * PULL_FULL || v > FLICK) api.closeFrom(closeMs.get())
            else api.springBack()
            pulled.set(0)
          } else if (L) {
            const v = still ? 0 : -e.velocityY / L.s
            u.set(withDecay({ velocity: v, deceleration: 0.998, clamp: [0, L.range], reduceMotion: ReduceMotion.Never }))
          }
        }
      })
      .onFinalize((e, success) => {
        'worklet'
        flapHeld.set(false)
        // a touch that stopped a glide without dragging still lands on a card
        if (!activated.get() && wasMoving.get() && ctx.get() !== BUSY && phase.get() === PHASE.SHELF) api.settleTo(Math.round(s.get()), 0)
        // a throw the system cancelled goes back to the shelf
        if (!success && activated.get() && ctx.get() === THROW) {
          swipeX.set(
            withSpring(0, { duration: 320, dampingRatio: 0.82 }, (done) => {
              if (done) {
                active.set(null)
                swiping.set(false)
              }
            }),
          )
        }
        // a flap the system took the finger from (or one only touched) falls shut
        if ((!success || !activated.get()) && ctx.get() === FLAP && phase.get() === PHASE.BACK) flapSV.set(withSpring(0, { duration: 420, dampingRatio: 0.62 }))
        // a pull the system cancelled goes back to the sheet
        if (!success && activated.get() && ctx.get() === READ && pulled.get() > 0) {
          pulled.set(0)
          api.springBack()
        }
      })

    const tap = Gesture.Tap()
      .maxDuration(250)
      .maxDistance(SHELF.tapSlop)
      .onEnd((e, success) => {
        'worklet'
        if (!success) return
        const p = phase.get()
        if (p === PHASE.SHEET) {
          // the handle, at the sheet's top: put it away
          const L = api.layNow()
          const handleY = (L ? L.topSeen : SHEET_TOP) + 12 * (L ? L.s : 1)
          if (Math.abs(e.y - handleY) < 26 && u.get() < 1) api.closeFrom(0)
          return
        }
        if (p === PHASE.BACK) {
          // turned over: a tap turns it back over onto its shelf (lifting its flap opens it)
          api.turnBack()
          return
        }
        if (wasMoving.get() || p !== PHASE.SHELF || active.get() !== null || zoom.get() > 0.01) return // a tap that stops a glide only stops it
        if (api.inFocusCard(e.x, e.y)) {
          // it turns over (Reduce Motion: it simply opens, a crossfade)
          if (reduceSV.get()) api.openLetter()
          else api.turnOver()
          return
        }
        // the topmost card under the finger: the paint order, from the front
        const S = api.frameNow()
        if (!S.art) return
        const F = shelfFrame(S, 0)
        const cards = shelfPaintOrder(F, shelfCards(S, F))
        for (let k = cards.length - 1; k >= 0; k--) {
          if (Math.abs(cards[k].d) < 0.5) continue
          if (hitCard(cards[k], e.x, e.y)) {
            api.goToCard(cards[k].d)
            return
          }
        }
      })
    return Gesture.Race(pan, tap)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // --- reactions: the focus tick, the email in focus made ready -----------------------------------
  useAnimatedReaction(
    () => {
      const ids = order.get()
      if (!ids.length) return null
      return ids[focusIndex(s.get(), ids.length, shelfCapacity(ids.length, tuning.get().visible, SHELF.loop).loop)]
    },
    (id, prev) => {
      if (id === null || prev === null || prev === undefined || id === prev) return
      if (!quiet.get() && phase.get() === PHASE.SHELF && active.get() === null) scheduleOnRN(tick)
    },
  )
  // When the shelf comes to rest, bake the email in focus so a tap opens it at once.
  useAnimatedReaction(
    () => {
      if (phase.get() !== PHASE.SHELF || Math.abs(s.get() - sTarget.get()) > 1e-3 || gap.get() > 1e-3) return null
      return api.focusId()
    },
    (id) => {
      if (id !== null) api.ensureFocus(id)
    },
  )

  // the control panel's button steps aside while an email is open
  useAnimatedReaction(
    () => phase.get() !== PHASE.SHELF,
    (open, was) => {
      if (open !== was && onOpenChange) scheduleOnRN(onOpenChange, open)
    },
  )

  useImperativeHandle(ref, () => ({
    undo: (entry) => scheduleOnUI(api.restore, entry.id, entry.index, entry.sign),
  }))

  // --- dev links: frozen poses and demo loops for the simulator -----------------------------------
  //   ?id=kettle  ?s=2.5  ?open=600 (ms into the open)  ?read=300 (pt scrolled)  ?pull=120 (pt)
  //   ?close=500 (ms into the close)  ?swipe=0.3  ?back (turned over; &flap=0.4 its flap lifted)
  //   ?out=300 (ms into the open from turned over; &flap=0.4 as it was let go)
  //   ?demo=open|flip|lift|scrub|switch  ?reduce  ?fps  ?debug
  //   ?cat=social (its first)  ?zoom=0.6 (the cylinder held that far out)  ?ruler (the dial opened out)
  const demoTimer = useRef(null)
  useEffect(() => {
    const ids = SHELF_ORDER
    const catStart = dev.cat ? ids.findIndex((id) => CATEGORIES[CATEGORY_OF[id]]?.key === dev.cat) : -1
    const start = dev.id ? Math.max(0, ids.indexOf(dev.id)) : Math.max(0, catStart)
    const sStart = dev.s !== undefined ? Number(dev.s) : start
    scheduleOnUI(
      (sv, swipeT, zoomT) => {
        'worklet'
        s.set(sv)
        sTarget.set(sv)
        if (zoomT !== null) zoom.set(zoomT)
        if (swipeT !== null) {
          active.set(api.focusId())
          swipeX.set(swipeT * W)
          swiping.set(true)
          armed.set(Math.abs(swipeT) > SWIPE.commit)
        }
      },
      sStart,
      dev.swipe !== undefined ? Number(dev.swipe) : null,
      dev.zoom !== undefined ? Number(dev.zoom) : null,
    )
    // (?ruler&scrub=4.5: opened out and scrubbed to shelf position 4.5, held there)
    if (dev.ruler !== undefined) setTimeout(() => scheduleOnUI(openRuler), 3500)
    if (dev.ruler !== undefined && dev.scrub !== undefined) setTimeout(() => scheduleOnUI(scrubTo, Number(dev.scrub)), 4200)
    const held = ['open', 'read', 'pull', 'close', 'back', 'out'].find((k) => dev[k] !== undefined)
    if (held) {
      const v = Number(dev[held] || 0)
      devPose.current = (f) => {
        devPose.current = null
        scheduleOnUI(
          (id, kind, value, flap0) => {
            'worklet'
            active.set(id)
            if (kind === 'back') {
              phase.set(PHASE.BACK)
              turnMs.set(value > 0 ? value : TURN_MS)
              flapSV.set(flap0)
            } else if (kind === 'out') {
              phase.set(PHASE.OPENING)
              turnMs.set(TURN_MS)
              outFlap.set(flap0)
              openMs.set(value)
            } else if (kind === 'open') {
              phase.set(PHASE.OPENING)
              openMs.set(value)
            } else if (kind === 'close') {
              phase.set(PHASE.CLOSING)
              closeMs.set(value)
            } else {
              phase.set(PHASE.SHEET)
              u.set(kind === 'read' ? value : 0)
              closeMs.set(kind === 'pull' ? pullTime(value) : 0)
            }
          },
          f.id,
          held,
          v,
          Number(dev.flap || 0),
        )
      }
    }
    if (!dev.demo) return undefined
    let step = 0
    const loop = () => {
      step++
      let wait = 1600
      if (dev.demo === 'open') {
        const k = step % 3
        if (k === 1) {
          scheduleOnUI(api.openLetter)
          wait = 2200
        } else if (k === 2) {
          // read: down a way, then back up to the top
          scheduleOnUI(() => {
            'worklet'
            const L = api.layNow()
            if (!L) return
            u.set(withTiming(Math.min(320, L.range), { duration: 900, easing: EASE_IN_OUT }, (done) => done && u.set(withTiming(0, { duration: 800, easing: EASE_IN_OUT }))))
          })
          wait = 2400
        } else {
          scheduleOnUI(api.closeFrom, 0)
          wait = 2200
        }
      }
      if (dev.demo === 'lift') {
        // the flap lifted by a finger (held: its crease lags), held a moment, let go short: it falls shut
        if (step === 1) scheduleOnUI(api.turnOver)
        else
          scheduleOnUI(() => {
            'worklet'
            flapHeld.set(true)
            flapSV.set(
              withTiming(0.62, { duration: 460, easing: EASE_IN_OUT }, (done) => {
                if (!done) return
                flapSV.set(
                  withTiming(0.62, { duration: 380 }, (held) => {
                    if (!held) return
                    flapHeld.set(false)
                    flapSV.set(withSpring(0, { duration: 420, dampingRatio: 0.62 }))
                  }),
                )
              }),
            )
          })
        wait = step === 1 ? 1400 : 2400
      }
      if (dev.demo === 'flip') {
        // turn it over, lift the flap (a drag, played), read, put it away
        const k = step % 3
        if (k === 1) {
          scheduleOnUI(api.turnOver)
          setTimeout(() => {
            scheduleOnUI(() => {
              'worklet'
              flapSV.set(withTiming(0.5, { duration: 420, easing: EASE_IN_OUT }, (done) => done && api.openFromBack()))
            })
          }, 1100)
          wait = 3400
        } else if (k === 2) {
          wait = 1200
        } else {
          scheduleOnUI(api.closeFrom, 0)
          wait = 2200
        }
      }
      if (dev.demo === 'scrub') scheduleOnUI(api.goToCard, step % 6 < 3 ? 1 : -1)
      if (dev.demo === 'switch') scheduleOnUI(dialStep, step % 8 < 4 ? 1 : -1, 0)
      demoTimer.current = setTimeout(loop, wait)
    }
    demoTimer.current = setTimeout(loop, 2500)
    return () => clearTimeout(demoTimer.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <View style={StyleSheet.absoluteFill}>
      <GestureDetector gesture={gesture}>
        <Canvas style={StyleSheet.absoluteFill}>
          <Picture picture={picture} />
        </Canvas>
      </GestureDetector>
      <CategoryDial dial={dial} view={view} />
    </View>
  )
})

export default MailShelf
