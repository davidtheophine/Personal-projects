import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Image, Platform, Pressable, StyleSheet, View } from 'react-native'
import { Easing, useAnimatedReaction, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { scheduleOnRN } from 'react-native-worklets'
import * as Haptics from 'expo-haptics'
import { StatusBar } from 'expo-status-bar'
import ControlCenter from './ControlCenter'
import DynamicIsland from './DynamicIsland'
import LockScreen, { ShapeSwitch } from './LockScreen'
import { WALLPAPER } from './wallpapers'
import ActivityBridge from './ActivityBridge'
import WebDevControl from './WebDevControl'
import { setGlyphSource } from './Glyph'
import { setGlassLook } from './Glass'
import { pullProgress, releaseOpens, settle } from './ccMotion'
import { distanceText, needleTarget, turnCarry, walkLine, wrapPi } from './format'
import { PAGE_LOOKS } from './pages'
import { BEER_TAP, CC_PULL, CC_SLIDE, CRUMB_ACTIVE, CRUMB_IDLE, DEV_PULL, FALLBACK_BAR, GLASS_ON_ABOVE, GRAVITY, INTRO, LONG_BAR_NAME, MINIMIZE, SHAPE, SHAPE_SWAP_MS, START_STATE, WEB_WHEEL } from './config'
import { STAGE } from './islandGeometry'
import { useDevLinks } from '../dev/devLinks'

// The phone: David's lock screen, our Control Center over it, and the Dynamic Island over both.
// Stacked by document order only (expo-gl loses its context if iOS reorders the views): the
// wallpaper, the lock screen (clock, quick buttons), Control Center, the island's backdrop, the
// island, its hit pad, the Circle | Card switch.
//
//   lock screen ──beer button──▶ island opens (pour, search, settle) ──close──▶ the hardware pill
//        │                          ▲                                               │
//        └─pull down─▶ Control Center (its beer opens it too)    └──── the beer again ┘
//   Closing is a tap outside the island, a tap on it, or the beer again: the beer ends and the
//   island goes back into the hardware pill (MINIMIZE 'close'; 'compact' brings back the Live
//   Activity pill). In the open island, swipe sideways for the next nearest bar, in the next
//   bottle (pages.js).

// the wallpaper behind it all: Apple's iPhone 17 defaults (wallpapers.js). assets/home.png is
// his old home screen, which the Bottle Lab still uses.
const ACTIVE_STATES = ['open', 'opening', 'compact', 'arrived']
const ZERO = [0, 0, 0]
const NO_BAR = { name: null, distance: null, arrived: false, status: 'idle', reason: null }

function islandFor(o) {
  if (o.state === 'open' || o.state === 'opening' || o.state === 'arrived') return 'open'
  if (o.state === 'compact' || o.beer) return 'compact'
  return 'rest'
}

function haptic(style) {
  if (Platform.OS !== 'web') Haptics.impactAsync(style).catch(() => {})
}

export default function Phone({ launch }) {
  // with no dev link, start on our Control Center (START_STATE): see config.js
  const L0 = launch || {}
  const L = L0.state ? L0 : { ...L0, state: START_STATE }
  const reduced = useReducedMotion()

  // ---- dev options that must be in place before anything draws ------------------------------
  useState(() => {
    if (L.glyphs) setGlyphSource(L.glyphs)
    if (L.glass) setGlassLook(L.glass)
    return null
  })
  const [renderScale] = useState(L.renderScale ?? 1)
  const [barOverride, setBarOverride] = useState(L.bar === 'long' ? LONG_BAR_NAME : L.bar || null)
  const [ring, setRing] = useState(!!L.ring)

  // ---- Control Center ---------------------------------------------------------------------------
  const ccP = useSharedValue(L.state === 'cc' ? 1 : L.state === 'cc-half' ? L.t : 0)
  const ccDrag = useSharedValue(0)
  const ccLift = useSharedValue(0) // 0 in place .. 1 slid up and faded (closing)
  const pullIgnored = useSharedValue(0)
  const [ccOpen, setCcOpen] = useState(L.state === 'cc')
  const [glassOn, setGlassOn] = useState(L.state === 'cc')

  // The phone's own status bar shows on the home screen and over the open island (home.png has
  // none of its own: David's phone showed two). It hides while our Control Center is out, which
  // draws its own status row as iOS's does, and behind the compact pill, which reaches under
  // where the signal bars sit: a real Live Activity makes the status bar step aside; ours can't.
  const [ccShowing, setCcShowing] = useState(L.state === 'cc' || L.state === 'cc-half')
  useAnimatedReaction(
    () => ccP.get() > 0.01,
    (on, prev) => {
      if (on !== prev) scheduleOnRN(setCcShowing, on)
    },
  )

  // glass switches on once the Control Center has settled open, off the moment it's touched
  useAnimatedReaction(
    () => ccDrag.get() === 0 && ccP.get() > GLASS_ON_ABOVE && ccLift.get() < CC_SLIDE.glassOffAt,
    (on, prev) => {
      if (on !== prev) scheduleOnRN(setGlassOn, on)
    },
  )

  // Closing slides the Control Center up off the screen (its tiles keep their glass: only a
  // translate moves them), then it's put away out of sight. Reduced motion: a quick fade.
  // what waits for the Control Center to be out of sight (the beer's island opens only then)
  const afterSlide = useRef(null)
  const runAfterSlide = useCallback(() => {
    const fn = afterSlide.current
    afterSlide.current = null
    if (fn) fn()
  }, [])
  useAnimatedReaction(
    () => ccLift.get() > CC_SLIDE.goneAt,
    (gone, was) => {
      if (gone && !was) scheduleOnRN(runAfterSlide)
    },
  )
  const openCC = useCallback(() => {
    afterSlide.current = null
    ccLift.set(0) // a slide in flight is caught and put back
    setCcOpen(true)
    ccP.set(settle(true, 0, reduced))
  }, [ccP, ccLift, reduced])
  const onSlidOff = useCallback(() => {
    ccP.set(0)
    ccLift.set(0)
    setCcOpen(false)
  }, [ccP, ccLift])
  // `then`: run once it's out of sight (at once when it wasn't showing; after the fade under
  // reduced motion)
  const closeCC = useCallback((then) => {
    const after = typeof then === 'function' ? then : null // (a Pressable hands us its event)
    setCcOpen(false)
    if (reduced || ccP.get() < 0.5) {
      setGlassOn(false)
      const showing = ccP.get() >= 0.5
      ccP.set(settle(false, 0, reduced))
      if (after) {
        if (showing) setTimeout(after, CC_SLIDE.reducedThenMs)
        else after()
      }
      return
    }
    afterSlide.current = after
    ccLift.set(
      withSpring(1, CC_SLIDE.spring, (finished) => {
        'worklet'
        if (!finished) return
        ccP.set(0)
        ccLift.set(0)
      }),
    )
  }, [ccP, ccLift, reduced])
  // dev: a pull-down in code, through the same path as a finger (dragging, then a released flick)
  const simulatePull = useCallback(() => {
    setGlassOn(false)
    ccDrag.set(1)
    ccP.set(0)
    ccP.set(
      withTiming(DEV_PULL.to, { duration: DEV_PULL.ms, easing: Easing.out(Easing.quad) }, (finished) => {
        'worklet'
        if (!finished) return
        ccDrag.set(0)
        ccP.set(settle(true, DEV_PULL.flick, reduced))
        scheduleOnRN(setCcOpen, true)
      }),
    )
  }, [ccDrag, ccP, reduced])

  // ---- the beer activity and the island -----------------------------------------------------------
  const [active, setActive] = useState(ACTIVE_STATES.includes(L.state) || !!L.beer)
  const activeRef = useRef(active)
  activeRef.current = active
  const [island, setIsland] = useState(islandFor(L))
  const [freeze, setFreeze] = useState(L.state === 'opening' ? L.t : null)
  const [forceArrived, setForceArrived] = useState(L.state === 'arrived')
  const [info, setInfo] = useState(NO_BAR)
  const compass = useRef(null)
  // The bottle lands on the real bar: until this activation knows one (live or the bundled
  // fixtures), it searches (keeps turning, no ticks) and spins in the moment the bar arrives.
  const targetKnown = useRef(false)

  // ---- the intro: the island grows, the empty bottle appears, beer pours in while it races
  // round, searching; once it's full and the bar is known it winds down onto the bearing like a
  // spun bottle (the card then grows down to the name; DynamicIsland draws it, INTRO times it)
  const [introOn, setIntroOn] = useState(false)
  const [textReady, setTextReady] = useState(true)
  const introRef = useRef({ filled: false, settled: false })
  const maybeSettle = useCallback(() => {
    const s = introRef.current
    if (!s.filled || !targetKnown.current || s.settled) return
    s.settled = true
    compass.current?.trigger('windDown', { turns: INTRO.landTurns, seconds: INTRO.landS })
  }, [])
  const startIntro = useCallback(() => {
    introRef.current = { filled: false, settled: false }
    if (reduced) {
      setIntroOn(false)
      setTextReady(true)
      return
    }
    setTextReady(false)
    setIntroOn(true)
    // empty the bottle now, under the black, so it never shows full before it pours
    compass.current?.trigger('pour', { seconds: INTRO.pourS, hold: true })
    compass.current?.trigger('search', { speed: INTRO.searchSpeed, ramp: INTRO.searchRamp })
  }, [reduced])
  const onIntroReveal = useCallback(() => {
    compass.current?.trigger('pourGo')
  }, [])
  const onEngineEvent = useCallback(
    (name) => {
      if (name === 'filled') {
        introRef.current.filled = true
        maybeSettle()
      } else if (name === 'land' && introRef.current.settled) {
        setTextReady(true)
        setIntroOn(false)
      }
    },
    [maybeSettle],
  )
  // ---- the pages: the nearest bars, one bottle design each -------------------------------------
  const [page, setPage] = useState(0)
  const pager = useRef(null)
  const onPage = useCallback((next, dir) => {
    compass.current?.swap(PAGE_LOOKS[next] ?? PAGE_LOOKS[0], dir)
    setPage(next)
  }, [])
  const resetActivity = useCallback(() => {
    targetKnown.current = false
    setInfo(NO_BAR)
    // every activation starts on the nearest bar, in the base bottle
    setPage(0)
    compass.current?.swap(PAGE_LOOKS[0], 0)
  }, [])
  const turn = useSharedValue(needleTarget(L.dir ?? FALLBACK_BAR.bearing, 0))
  const rose = useSharedValue(0) // the circle's compass card: minus the heading, radians
  // the island's morph progress, shared with the lock screen (its clock steps back under it)
  const islandOpen = useSharedValue(islandFor(L) === 'open' ? 1 : 0)

  // ---- which island: the circle or the card (the switch between the lock screen's buttons) ------
  const [shape, setShape] = useState(L.shape ?? SHAPE)
  const wall = WALLPAPER
  const HOME = wall.source
  // every prototype control hidden at once (the eye in the switch; H on the web)
  const [controlsHidden, setControlsHidden] = useState(!!L.clean)
  const toggleControls = useCallback(() => setControlsHidden((h) => !h), [])
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined
    const onKey = (e) => {
      if ((e.key === 'h' || e.key === 'H') && !e.metaKey && !e.ctrlKey && !e.altKey) toggleControls()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggleControls])
  const shapeTimer = useRef(0)
  useEffect(() => () => clearTimeout(shapeTimer.current), [])

  // read by the GL loop every frame
  const nav = useRef(null)
  if (!nav.current) {
    nav.current = {
      bearing: FALLBACK_BAR.bearing,
      heading: null,
      sim: 0, // web: the dragged heading
      dir: L.dir ?? null, // dev: a forced bearing
      arrived: false,
      sampleHeading: null, // useHeading's sample(): { heading, turn } right now
      turn: null, // the gyro turn at the last frame
      roseAt: 0, // the compass card's angle as last set (unwound, so it turns the short way)
      get target() {
        if (this.dir != null) return wrapPi((this.dir * Math.PI) / 180)
        const s = this.sampleHeading ? this.sampleHeading() : null
        return needleTarget(this.bearing, (s && s.heading) ?? this.heading ?? this.sim)
      },
      // Once per drawn frame: the needle's target, and how far the phone turned under it since the
      // last frame (the needle is carried back by that at once, holding its direction in the
      // world; format.js turnCarry). It also turns the circle's compass card in step, so north on
      // the dial and the bottle never drift apart.
      frame() {
        if (this.dir != null) {
          this.turn = null
          this.setRose(0)
          return { target: wrapPi((this.dir * Math.PI) / 180), carry: 0 }
        }
        const s = this.sampleHeading ? this.sampleHeading() : null
        const h = (s && s.heading) ?? this.heading ?? this.sim
        const turn = s ? s.turn : null
        const carry = turnCarry(this.turn, turn)
        this.turn = turn
        this.setRose((-h * Math.PI) / 180)
        return { target: needleTarget(this.bearing, h), carry }
      },
      // the GL loop (re)starts: no carry across the pause
      restart() {
        this.turn = null
      },
      setRose(a) {
        if (!this.rose) return
        const next = this.roseAt + wrapPi(a - this.roseAt)
        if (Math.abs(next - this.roseAt) < 1e-4) return
        this.roseAt = next
        this.rose.set(next)
      },
    }
  }
  nav.current.rose = rose
  const poseSource = useMemo(
    () => ({
      motion: null, // the sensor hook's ref (ActivityBridge)
      tilt: L.gravity === 'flat' ? 1 : 0, // stand-in: 0 upright .. 1 flat
      forced: !!L.gravity,
      cacheTilt: -1,
      cached: null,
      read() {
        const m = this.motion && this.motion.current
        if (m && m.gravity && !this.forced) return m
        if (this.cacheTilt !== this.tilt) {
          const a = (this.tilt * Math.PI) / 2
          this.cacheTilt = this.tilt
          this.cached = { gravity: [0, -GRAVITY * Math.cos(a), -GRAVITY * Math.sin(a)], userAccel: ZERO, rotationRate: ZERO }
        }
        return this.cached
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  const pose = useMemo(() => ({ get current() { return poseSource.read() } }), [poseSource])

  // a launch heading (dev, ?heading=): as if the phone faced it (the web and the Simulator have
  // no compass)
  useEffect(() => {
    if (L.heading !== undefined) onWebHeading(L.heading)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // a launch into the open island spins the bottle in, as the Control Center tap does; ?pull=1
  // runs a pull-down the way a finger would (the Simulator can't swipe)
  useEffect(() => {
    const id = L.pull ? setTimeout(() => simulatePull(), DEV_PULL.delayMs) : 0
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const beerTimer = useRef(0)
  useEffect(() => () => clearTimeout(beerTimer.current), [])
  // the beer ends: the island goes back into the hardware pill (the GL keeps drawing a moment
  // while it shrinks)
  const endActivity = useCallback(() => {
    clearTimeout(beerTimer.current)
    activeRef.current = false
    setActive(false)
    setForceArrived(false)
    setIsland('rest')
    setIntroOn(false)
  }, [])
  const onBeer = useCallback(() => {
    haptic(Haptics.ImpactFeedbackStyle.Light)
    clearTimeout(beerTimer.current)
    if (activeRef.current) {
      endActivity()
      return
    }
    resetActivity()
    activeRef.current = true // (the render that sets it hasn't happened yet)
    setActive(true)
    const openIsland = () => {
      if (!activeRef.current) return
      setFreeze(null)
      setIsland('open')
      startIntro()
    }
    // From Control Center the control lights up, Control Center slides off the screen, and only
    // then does the island open. From the lock screen it opens on the press: the button's own
    // swell and fill are the feedback.
    if (ccP.get() >= 0.5) beerTimer.current = setTimeout(() => closeCC(openIsland), BEER_TAP.closeDelayMs)
    else openIsland()
  }, [closeCC, resetActivity, startIntro, endActivity, ccP])

  // a tap outside the open island, or on it
  const onCollapse = useCallback(() => {
    if (MINIMIZE === 'compact') setIsland('compact')
    else endActivity()
  }, [endActivity])
  const onOpenCompact = useCallback(() => {
    setFreeze(null)
    setIsland('open')
    compass.current?.trigger('pourGo') // folded mid-intro: the beer carries on pouring
  }, [])

  // web: the dev bar's Turn slider stands in for turning round (a desktop has no compass; a drag
  // across the island turns the page)
  const onWebHeading = useCallback(
    (deg) => {
      const n = nav.current
      n.sim = deg
      const a = n.target
      const cur = turn.get()
      turn.set(cur + ((((a - cur) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI)
      // and the compass card: north stays north as you turn (the GL loop keeps it there too)
      n.setRose((-deg * Math.PI) / 180)
    },
    [turn],
  )
  const onTilt = useCallback(
    (t) => {
      poseSource.tilt = t
      poseSource.forced = true
    },
    [poseSource],
  )

  // ---- the island's words ---------------------------------------------------------------------
  const arrived = active && (forceArrived || info.arrived)
  nav.current.arrived = arrived
  const name = barOverride ?? info.name
  let title
  let subtitle
  if (arrived) {
    title = 'You’re here'
    subtitle = name
  } else if (name) {
    title = name
    subtitle = walkLine(info.distance)
  } else {
    // no words yet: the card hugs the bottle while it pours and searches (once it falls back,
    // the bundled Toronto bars stand in, so a name always comes)
    title = ''
    subtitle = ''
  }
  const showText = !!title && textReady
  // the circle's dial carries just the distance (David: "too cluttered. Remove the place name")
  const dialText = arrived ? 'You’re here' : distanceText(info.distance)
  const compactText = arrived ? 'Here' : distanceText(info.distance) || '…'
  const pageWords = info.pages || null
  const pageCount = pageWords ? pageWords.length : 0

  const wasArrived = useRef(false)
  useEffect(() => {
    if (arrived === wasArrived.current) return
    wasArrived.current = arrived
    compass.current?.trigger(arrived ? 'arrive' : 'depart')
  }, [arrived])

  // ---- dev links opened while the app runs --------------------------------------------------------
  useDevLinks((o) => {
    if (o.glyphs) setGlyphSource(o.glyphs)
    if (o.bar !== undefined) setBarOverride(o.bar === 'long' ? LONG_BAR_NAME : o.bar)
    if (o.dir !== undefined) nav.current.dir = o.dir
    if (o.gravity) {
      poseSource.tilt = o.gravity === 'flat' ? 1 : 0
      poseSource.forced = true
    }
    if (o.renderScale) compass.current?.setRenderScale?.(o.renderScale)
    if (o.ring !== undefined) setRing(o.ring)
    if (o.tap === 'beer') onBeer()
    if (o.pull) simulatePull()
    if (o.swipe) pager.current?.go(o.swipe === 'prev' ? -1 : 1)
    if (o.shape) switchShape(o.shape)
    if (o.heading !== undefined) onWebHeading(o.heading)
    if (!o.state) return
    const on = ACTIVE_STATES.includes(o.state) || !!o.beer
    if (on && !activeRef.current) resetActivity()
    setActive(on)
    setForceArrived(o.state === 'arrived')
    setFreeze(o.state === 'opening' ? o.t : null)
    setIsland(islandFor(o))
    if (o.state === 'cc') openCC()
    else if (o.state === 'cc-half') {
      setCcOpen(false)
      ccP.set(o.t)
    } else closeCC()
    // a dev link opens straight onto the full island (?tap=beer runs the intro)
    setIntroOn(false)
    setTextReady(true)
    compass.current?.trigger('pourGo') // an intro cut short leaves no empty bottle behind
  })

  // launch-link actions (dev): the launch link only sets the first frame, so a ?tap=beer or
  // ?pull=1 in it acts once things have settled, as if the finger did it
  useEffect(() => {
    if (L0.tap !== 'beer' && !L0.pull && !L0.swipe) return undefined
    const t = setTimeout(() => {
      if (L0.tap === 'beer') onBeer()
      if (L0.pull) simulatePull()
    }, 900)
    // a swipe needs the island open and the bars in: give the spin time to land
    const w = L0.swipe ? setTimeout(() => pager.current?.go(L0.swipe === 'prev' ? -1 : 1), L0.tap === 'beer' ? 6500 : 4000) : 0
    return () => {
      clearTimeout(t)
      clearTimeout(w)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ---- pull down anywhere on the home screen (not from the very top edge) --------------------------
  const pull = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!ccOpen && island !== 'open')
        .activeOffsetY(CC_PULL.activeOffset)
        .failOffsetX([-CC_PULL.failOffsetX, CC_PULL.failOffsetX])
        .onBegin((e) => {
          // Expo Go keeps the top edge for the real Control Center: judge where the finger
          // landed (onStart's position is already past the activation slop)
          pullIgnored.set(e.y < CC_PULL.topGuard ? 1 : 0)
        })
        .onStart(() => {
          if (!pullIgnored.get()) ccDrag.set(1)
        })
        .onUpdate((e) => {
          if (pullIgnored.get()) return
          ccP.set(pullProgress(e.translationY / CC_PULL.distance, reduced))
        })
        .onEnd((e, success) => {
          if (pullIgnored.get()) return
          // !success: iOS took the gesture (its own Control Center, a notification): settle closed
          const opens = success && releaseOpens(ccP.get(), e.velocityY)
          ccP.set(settle(opens, success ? e.velocityY : 0, reduced))
          scheduleOnRN(setCcOpen, opens)
        })
        .onFinalize(() => {
          ccDrag.set(0)
          pullIgnored.set(0)
        }),
    [ccOpen, island, reduced, ccP, ccDrag, pullIgnored],
  )

  // ---- the web: a two-finger trackpad swipe stands in for the pull (a desktop has no swipe) -----
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined
    let sum = 0
    let sumX = 0
    let last = 0
    let fired = false
    const onWheel = (e) => {
      const now = Date.now()
      if (now - last > WEB_WHEEL.gapMs) {
        sum = 0
        sumX = 0
        fired = false
      }
      last = now
      if (fired) return
      // sideways over the open island: the next or previous bar (fingers left: the next page,
      // as if the page were dragged left)
      sumX += e.deltaX
      if (island === 'open' && Math.abs(sumX) > WEB_WHEEL.threshold && Math.abs(sumX) > Math.abs(sum)) {
        fired = true
        pager.current?.go(sumX > 0 ? 1 : -1)
        return
      }
      // natural scrolling: fingers moving down give negative deltaY, like pulling the sheet down
      sum += -e.deltaY
      if (!ccOpen && island !== 'open' && sum > WEB_WHEEL.threshold) {
        fired = true
        openCC()
      } else if (ccOpen && sum < -WEB_WHEEL.threshold) {
        fired = true
        closeCC()
      }
    }
    window.addEventListener('wheel', onWheel, { passive: true })
    return () => window.removeEventListener('wheel', onWheel)
  }, [ccOpen, island, openCC, closeCC])

  const onCcSettled = useCallback((open) => setCcOpen(open), [])

  // The other island, in the prototype: when it's open it folds into the hardware pill and grows
  // back as the other shape (a jump cut between two shapes reads as a glitch). The beer carries
  // on: only the island's shape changes.
  const islandRef = useRef(island)
  islandRef.current = island
  const switchShape = useCallback(
    (next) => {
      if (next !== 'circle' && next !== 'card') return
      clearTimeout(shapeTimer.current)
      if (islandRef.current !== 'open') {
        setShape(next)
        return
      }
      setIsland('rest')
      shapeTimer.current = setTimeout(() => {
        setShape(next)
        if (activeRef.current) setIsland('open')
      }, SHAPE_SWAP_MS)
    },
    [],
  )
  // the bridge resets when the activity ends; keep the last words while the island closes. The
  // first bar of an activation lands a searching bottle on it.
  const onInfo = useCallback(
    (i) => {
      if (!activeRef.current) return
      setInfo(i)
      if (i.name && !targetKnown.current) {
        targetKnown.current = true
        maybeSettle()
      }
    },
    [maybeSettle],
  )

  const hideStatus = ccShowing || island === 'compact'
  return (
    <View style={styles.phone}>
      <StatusBar style={ccShowing ? 'light' : wall.statusBar} hidden={hideStatus} animated hideTransitionAnimation="fade" />
      <GestureDetector gesture={pull}>
        <View style={StyleSheet.absoluteFill} collapsable={false}>
          <Image source={HOME} style={styles.home} resizeMode="cover" draggable={false} />
        </View>
      </GestureDetector>

      {/* while the island is open, a tap anywhere but on it (or a lock screen button, which sit
          above this) closes it */}
      <Pressable style={StyleSheet.absoluteFill} onPress={onCollapse} pointerEvents={island === 'open' ? 'auto' : 'none'} accessibilityLabel="Close Beer Island" />

      <LockScreen beerOn={active} onBeer={onBeer} open={islandOpen} reduced={reduced} ink={wall.ink} />

      <ControlCenter
        p={ccP}
        lift={ccLift}
        onSlidOff={onSlidOff}
        dragging={ccDrag}
        open={ccOpen}
        glassOn={glassOn}
        home={HOME}
        crumb={active ? CRUMB_ACTIVE : CRUMB_IDLE}
        beerOn={active}
        onBeer={onBeer}
        onClose={closeCC}
        onSettled={onCcSettled}
        reduced={reduced}
      />

      <DynamicIsland
        state={island}
        freeze={freeze}
        reduced={reduced}
        title={title}
        subtitle={subtitle}
        compactText={compactText}
        turn={turn}
        compass={compass}
        nav={nav}
        pose={pose}
        look={PAGE_LOOKS[0]}
        prepare={PAGE_LOOKS}
        canWarm={!ccShowing}
        renderScale={renderScale}
        ring={ring}
        onCollapse={onCollapse}
        onOpenCompact={onOpenCompact}
        compactEnabled={!ccOpen}
        page={page}
        pageCount={pageCount}
        pageWords={pageWords}
        onPage={onPage}
        pager={pager}
        intro={introOn}
        showText={showText}
        onReveal={onIntroReveal}
        onEngineEvent={onEngineEvent}
        shape={shape}
        openSV={islandOpen}
        rose={rose}
        dialText={dialText}
      />

      <ShapeSwitch
        shape={shape}
        onShape={switchShape}
        hidden={ccShowing}
        controlsHidden={controlsHidden}
        onToggleControls={toggleControls}
      />

      <WebDevControl visible={active} hidden={controlsHidden} initial={poseSource.tilt} onTilt={onTilt} onHeading={onWebHeading} />

      <ActivityBridge enabled={active} demo={!!L.demo} nav={nav} pose={poseSource} turn={turn} reduced={reduced} page={page} onInfo={onInfo} />
    </View>
  )
}

const styles = StyleSheet.create({
  phone: { width: STAGE.width, height: STAGE.height, overflow: 'hidden', backgroundColor: '#000' },
  home: { position: 'absolute', left: 0, top: 0, width: STAGE.width, height: STAGE.height },
})
