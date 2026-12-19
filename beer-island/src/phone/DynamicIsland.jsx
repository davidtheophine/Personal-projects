import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { PixelRatio, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { Easing, useAnimatedProps, useAnimatedReaction, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { scheduleOnRN } from 'react-native-worklets'
import * as Haptics from 'expo-haptics'
import Svg, { Path } from 'react-native-svg'
import IslandCompass from './IslandCompass'
import CompassRose from './CompassRose'
import DialText from './DialText'
import BeerGlyph from './BeerGlyph'
import { clamp, mix } from './motion'
import { pageDrag, settlePage } from './pages'
import { bridgePath, circleAt, neckAt } from './islandShape'
import { BOTTLE_SPAN, CIRCLE, COMPACT, GLYPH_MASS, OPEN, PILL, STAGE, centerX, glRect } from './islandGeometry'
import { CLOSE_SPRING, GL_TAIL_MS, INTRO, ISLAND_FADE, ISLAND_REDUCED_MS, OPEN_SPRING, PAGER, TEXT_BAND_STRENGTH } from './config'
import { NAME as NAME_FONT, SUB as SUB_FONT, candidates, fitIslandText, scaledMeasure, textBand } from './islandText'

// The Dynamic Island. One spring-driven progress, `open` (0 a pill, 1 open), and `wide` (0 the
// hardware pill, 1 the compact Live Activity) describe every shape, in either of two `shape`s:
//
//   rest     the hardware pill (it sits exactly over the real one)
//   open     card: the pill grows into Face ID's rounded card hanging from the top
//            circle: a drop swells out of the pill's middle into a circle hanging just under it,
//            joined by two smooth necks; the bottle turns on a faint compass inside it, with the
//            distance set along the dial's foot
//   compact  a wider pill: the bottle on the left of the camera, the distance on the right
//            (off in this prototype: config MINIMIZE closes the island instead)
//
// A tap on the open island calls onCollapse (Phone closes it; a tap outside it is Phone's too,
// on a backdrop under the lock screen's buttons, so the beer stays pressable while it's open).
//
// Three black pieces make the shape, stacked: the necks (circle only, an SVG path redrawn each
// frame), the body (the card or the circle; it holds the bottle) and the pill part on top (it
// holds the compact row). Inside each, things sit at fixed stage coordinates in a counter-moving
// layer, so the clip reveals them without moving them: the GL view never moves or resizes, and
// it's the same view in both shapes (the circle only translates its box and reframes the bottle).
const AnimatedPath = Animated.createAnimatedComponent(Path)
// the necks' SVG: just the region where the pill meets the circle (the rest of the path, inside
// the circle, is under the body anyway)
const NECK_BOX = { left: 70, top: 12, width: 262, height: 100 }
const NECK_VIEW = `${NECK_BOX.left} ${NECK_BOX.top} ${NECK_BOX.width} ${NECK_BOX.height}`
// the bottle's box moves from the card's square to the circle's centre
const CIRCLE_DY = CIRCLE.cy - (glRect().top + glRect().height / 2)
const FRAME = { card: { span: BOTTLE_SPAN, pivot: 0.5 }, circle: { span: CIRCLE.span, pivot: CIRCLE.pivot } }

const GL = glRect()
const COMPACT_LEFT = centerX(COMPACT.width)
const COMPACT_CY = COMPACT.top + COMPACT.height / 2
// What a finger presses to open the compact island: the pill from the top of the screen to a
// little below it (the camera itself can't feel touch on a phone).
const HIT = { left: COMPACT_LEFT, top: 0, width: COMPACT.width, height: COMPACT.top + COMPACT.height + 12 }

const MEASURE_AT = 15 // every candidate line is laid out once at this size, then scaled
const PAGE_W = OPEN.width // a page is the island's width: it slides out past the island's edge
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)
const pageTick = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {})
}
const COMPACT_HOLD_MS = 320

// t: 0 the pill .. 1 open; wide: 0 the hardware pill .. 1 the compact one; words: 0 the card
// hugs the bottle (nothing to say yet) .. 1 it's grown down to hold the name
const HUG_HEIGHT = OPEN.hugHeight ?? OPEN.height
function shapeAt(t, wide, words) {
  'worklet'
  const width = mix(mix(PILL.width, COMPACT.width, wide), OPEN.width, t)
  const height = mix(mix(PILL.height, COMPACT.height, wide), mix(HUG_HEIGHT, OPEN.height, words), t)
  const top = mix(mix(PILL.top, COMPACT.top, wide), OPEN.top, t)
  const r = mix(mix(PILL.radius, COMPACT.radius, wide), OPEN.radius, t)
  return { left: (STAGE.width - width) / 2, top, width, height: Math.max(1, height), radius: Math.min(r, width / 2, Math.max(1, height) / 2) }
}
// the body: the card, or the circle (round 1)
function bodyAt(t, wide, words, round) {
  'worklet'
  if (round > 0.5) {
    const c = circleAt(t)
    return { left: c.cx - c.r, top: c.cy - c.r, width: 2 * c.r, height: 2 * c.r, radius: c.r }
  }
  return shapeAt(t, wide, words)
}

// The name and the distance, laid out by islandText.js (the lab draws the same): one line if it
// fits, else two balanced lines, never an ellipsis. Every candidate line is measured once,
// off-screen, at 15 pt; the rule scales those widths. The square prints them over the foot of
// the bottle's view, so it tells the engine how high they reach (onBand, in points).
// `extra`: the other pages' words, measured ahead so the next bar's name is laid out before its
// page slides in.
function IslandText({ title, subtitle, extra, onBand }) {
  const own = useMemo(() => [...candidates(title).map((t) => `n:${t}`), ...(subtitle ? [`s:${subtitle}`] : [])], [title, subtitle])
  const strings = useMemo(() => {
    const all = new Set(own)
    for (const e of extra || []) {
      for (const t of candidates(e.title)) all.add(`n:${t}`)
      if (e.subtitle) all.add(`s:${e.subtitle}`)
    }
    return [...all]
  }, [own, extra])
  const [widths, setWidths] = useState({})
  const ready = own.every((k) => Number.isFinite(widths[k]))
  const layout = useMemo(() => (ready ? fitIslandText(title, subtitle, scaledMeasure(widths, MEASURE_AT)) : null), [ready, title, subtitle, widths])
  const band = layout ? textBand(layout) : null
  useEffect(() => {
    if (band != null) onBand(band)
  }, [band, onBand])
  return (
    <>
      <View style={styles.measure} pointerEvents="none">
        {strings.map((k) => (
          <Text
            key={k}
            accessible={false}
            style={[k[0] === 'n' ? styles.nameFont : styles.subFont, { fontSize: MEASURE_AT }]}
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width
              setWidths((m) => (m[k] === w ? m : { ...m, [k]: w }))
            }}
          >
            {k.slice(2)}
          </Text>
        ))}
      </View>
      {layout &&
        layout.lines.map((l, i) => (
          <Text
            key={`${i}:${l.text}`}
            numberOfLines={1}
            style={[l.role === 'name' ? styles.nameFont : styles.subFont, styles.line, { top: OPEN.top + l.top, height: l.lh, fontSize: l.size, lineHeight: l.lh }]}
          >
            {l.text}
          </Text>
        ))}
    </>
  )
}

// The pages (pages.js): swipe the open island sideways for the next nearest bar. The page (the
// bottle's view and the words) follows the finger and is clipped by the island; a release past
// the commit point slides it out, `onPage(next)` swaps the bottle and the bar while it's out of
// sight, and the next page springs in from the other side. `pager` gets
// { go(dir) } for the web's trackpad and the dev links.
// The intro (`intro`, while the beer's activity starts): the card grows from the pill hugging
// the bottle's circle; at INTRO.revealAt of the way the empty bottle materializes (scale and
// opacity) and `onReveal()` starts the pour; `showText` grows the card down to the words once
// the bottle has settled on the bar. Opened any other way (the compact pill, dev links), the
// bottle is simply there.
// `openSV`: the morph's progress, shared with the lock screen (its clock steps back as the island
// opens). `rose`: the compass card's turn (radians clockwise: minus the heading).
// `dialText`: the circle's words, set on its dial: just the distance (the card keeps the name).
function DynamicIsland({ state, freeze, reduced, title, subtitle, compactText, turn, compass, nav, pose, look, renderScale, prepare, canWarm, ring, onOpenCompact, onCollapse, compactEnabled, page = 0, pageCount = 1, pageWords, onPage, pager, intro = false, showText = true, onReveal, onEngineEvent, shape = 'card', openSV, rose, dialText = '' }) {
  const ownOpen = useSharedValue(state === 'open' ? 1 : 0)
  const open = openSV || ownOpen
  const ownRose = useSharedValue(0)
  const roseSV = rose || ownRose
  const round = useSharedValue(shape === 'circle' ? 1 : 0)
  const circle = shape === 'circle'
  useEffect(() => {
    round.set(circle ? 1 : 0)
    // the bottle sits in each shape its own way; the circle prints no words over it
    compass.current?.setFrame?.(FRAME[circle ? 'circle' : 'card'])
    if (circle) compass.current?.setTextBand?.(0, 0)
  }, [circle, round, compass])
  const wide = useSharedValue(state === 'compact' ? 1 : 0)
  const words = useSharedValue(showText ? 1 : 0)
  const reveal = useSharedValue(intro ? 0 : 1)
  const introSV = useSharedValue(intro ? 1 : 0)
  useEffect(() => {
    introSV.set(intro ? 1 : 0)
    if (intro) reveal.set(0)
  }, [intro, introSV, reveal])
  useEffect(() => {
    const to = showText ? 1 : 0
    words.set(reduced ? withTiming(to, { duration: ISLAND_REDUCED_MS }) : withSpring(to, INTRO.textSpring))
  }, [showText, reduced, words])
  // the bottle appears once the card has (nearly) grown, and the pour begins
  const revealNow = useCallback(() => onReveal && onReveal(), [onReveal])
  useAnimatedReaction(
    () => introSV.get() === 1 && open.get() > INTRO.revealAt,
    (go, was) => {
      if (!go || was) return
      introSV.set(0)
      reveal.set(withTiming(1, { duration: reduced ? ISLAND_REDUCED_MS : INTRO.revealMs, easing: EASE_OUT }))
      scheduleOnRN(revealNow)
    },
  )
  // continuous corners snap from circle to squircle near a circle, so the morph runs on circular
  // corners and the island takes Apple's continuous ones once it has settled open
  const [settled, setSettled] = useState(false)

  // The morph. Direction-aware springs; 160 ms timings under reduced motion.
  useEffect(() => {
    setSettled(false)
    if (freeze != null) {
      open.set(freeze)
      wide.set(0)
      return
    }
    const target = state === 'open' ? 1 : 0
    const landed = (finished) => {
      'worklet'
      if (finished && target === 1) scheduleOnRN(setSettled, true)
    }
    const morph = (to, done) => (reduced ? withTiming(to, { duration: ISLAND_REDUCED_MS }, done) : withSpring(to, to > 0 ? OPEN_SPRING : CLOSE_SPRING, done))
    open.set(morph(target, landed))
    // the card hides the compact width behind its shrink; the circle's pill part is always in
    // view, so it widens and narrows on the spring
    if (state === 'compact') wide.set(!circle && open.get() > 0.5 ? 1 : morph(1))
    else if (state === 'rest') wide.set(wide.get() > 0 ? morph(0) : 0)
    else if (state === 'open' && circle) wide.set(wide.get() > 0 ? morph(0) : 0) // the drop hangs from the hardware pill
  }, [state, freeze, reduced, open, wide, circle])

  // keep drawing a moment after leaving "open", so the bottle doesn't freeze mid-morph
  const [tail, setTail] = useState(false)
  const wasOpen = useRef(state === 'open')
  useEffect(() => {
    const leaving = wasOpen.current && state !== 'open'
    wasOpen.current = state === 'open'
    if (!leaving) return undefined
    setTail(true)
    const id = setTimeout(() => setTail(false), GL_TAIL_MS)
    return () => clearTimeout(id)
  }, [state])
  const running = state === 'open' || tail

  // the words over the bottle's view: the engine eases the bottle down under them
  const onBand = useMemo(
    () => (points) => compass.current?.setTextBand(PixelRatio.getPixelSizeForLayoutSize(points), TEXT_BAND_STRENGTH),
    [compass],
  )

  const clip = useAnimatedStyle(() => {
    const s = bodyAt(open.get(), wide.get(), words.get(), round.get())
    return { left: s.left, top: s.top, width: s.width, height: s.height, borderRadius: s.radius }
  })
  // the counter-moving layer: stage coordinates inside the clip
  const layer = useAnimatedStyle(() => {
    const s = bodyAt(open.get(), wide.get(), words.get(), round.get())
    return { left: -s.left, top: -s.top }
  })
  // the pill part, on top: the hardware pill or the compact one. Under the card it steps back as
  // the card grows (the card's own top is the pill); the circle hangs from it, so it stays.
  const neck = useAnimatedStyle(() => {
    const n = neckAt(wide.get())
    return { left: n.left, top: n.top, width: n.width, height: n.height, borderRadius: n.radius, opacity: round.get() > 0.5 ? 1 : clamp(1 - open.get() / 0.2, 0, 1) }
  })
  const neckLayer = useAnimatedStyle(() => {
    const n = neckAt(wide.get())
    return { left: -n.left, top: -n.top }
  })
  // the necks between the pill and the circle
  const necks = useAnimatedProps(() => {
    const t = open.get()
    return { d: round.get() > 0.5 && t > 0.01 ? bridgePath(neckAt(wide.get()), circleAt(t), CIRCLE.neck) : '' }
  })
  // the bottle: under black while the island grows; then it materializes (a slight scale-up
  // with the fade), on the intro once the card has grown, otherwise with the morph
  const cover = useAnimatedStyle(() => {
    const morph = clamp((open.get() - ISLAND_FADE.glFrom) / (ISLAND_FADE.glTo - ISLAND_FADE.glFrom), 0, 1)
    return { opacity: 1 - morph * reveal.get() }
  })
  // In the circle, everything inside rides the drop: the bottle, the compass and the distance
  // scale with its radius and follow its centre, so they come out of the pill as it opens and go
  // back into it as it closes (the clip alone cropped the bottle). Not under reduced motion.
  const appear = useAnimatedStyle(() => {
    const k = reduced ? 1 : INTRO.appearFrom + (1 - INTRO.appearFrom) * reveal.get()
    if (round.get() < 0.5) return { transform: [{ translateY: 0 }, { scale: k }] }
    const c = circleAt(open.get())
    return { transform: [{ translateY: CIRCLE_DY + (reduced ? 0 : c.cy - CIRCLE.cy) }, { scale: k * (reduced ? 1 : c.r / CIRCLE.r) }] }
  })
  // the compass and the distance: a full-stage layer scaled about the circle's centre
  const ride = useAnimatedStyle(() => {
    const p = CIRCLE.cy - STAGE.height / 2
    if (reduced || round.get() < 0.5) return { transform: [{ translateY: p }, { scale: 1 }, { translateY: -p }] }
    const c = circleAt(open.get())
    return { transform: [{ translateY: p + (c.cy - CIRCLE.cy) }, { scale: c.r / CIRCLE.r }, { translateY: -p }] }
  })
  const text = useAnimatedStyle(() => ({
    opacity: clamp((open.get() - ISLAND_FADE.textFrom) / (ISLAND_FADE.textTo - ISLAND_FADE.textFrom), 0, 1) * clamp((words.get() - 0.35) / 0.65, 0, 1),
  }))
  const compact = useAnimatedStyle(() => ({
    opacity: clamp(1 - open.get() / ISLAND_FADE.compactFrom, 0, 1) * clamp((wide.get() - 0.5) * 2, 0, 1),
  }))
  const glyph = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get()}rad` }] }))

  // ---- the pages ----------------------------------------------------------------------------
  const pageX = useSharedValue(0)
  const pageO = useSharedValue(1)
  const pageSV = useSharedValue(page) // the page the worklets see (props lag a render behind)
  const countSV = useSharedValue(pageCount)
  const busy = useSharedValue(0) // a page is on its way out: hold new swipes until it's swapped
  const leaving = useSharedValue(0) // the way the old page is going (+1 left, -1 right), 0 once swapped
  const nextSV = useSharedValue(page)
  useEffect(() => {
    countSV.set(pageCount)
  }, [pageCount, countSV])
  // a page set from outside (a new activation starts on the nearest bar): just be there
  useEffect(() => {
    if (pageSV.get() === page) return
    pageSV.set(page)
    pageX.set(0)
    pageO.set(1)
  }, [page, pageSV, pageX, pageO])

  // RN side, while the old page is out of sight: swap the bottle and the bar, then bring the
  // new page in from the side it's coming from
  const swapIn = useCallback(
    (next, dir) => {
      pageSV.set(next)
      onPage && onPage(next, dir)
      busy.set(0)
      if (reduced) {
        pageX.set(0)
        pageO.set(withTiming(1, { duration: PAGER.reducedMs }))
        return
      }
      pageO.set(1)
      pageX.set(withSequence(withTiming(dir * PAGE_W * PAGER.inFrom, { duration: 0 }), withSpring(0, PAGER.inSpring)))
    },
    [onPage, reduced, pageSV, pageX, pageO, busy],
  )
  // The old page leaves; the swap happens the moment it's out of sight (the reaction below),
  // not when its slide ends, so the island is never empty for long. Reduced motion: it fades.
  const leave = useCallback(
    (next, dir) => {
      'worklet'
      busy.set(1)
      nextSV.set(next)
      if (reduced) {
        pageO.set(
          withTiming(0, { duration: PAGER.reducedMs }, (finished) => {
            'worklet'
            if (finished) scheduleOnRN(swapIn, next, dir)
            else busy.set(0)
          }),
        )
        return
      }
      leaving.set(dir)
      pageO.set(withTiming(1 - PAGER.dragFade, { duration: PAGER.outMs }))
      pageX.set(withTiming(-dir * PAGE_W, { duration: PAGER.outMs, easing: EASE_OUT }))
    },
    [reduced, busy, nextSV, leaving, pageO, pageX, swapIn],
  )
  useAnimatedReaction(
    () => leaving.get() !== 0 && Math.abs(pageX.get()) >= PAGE_W * PAGER.goneAt,
    (gone, was) => {
      if (!gone || was) return
      const dir = leaving.get()
      leaving.set(0)
      scheduleOnRN(swapIn, nextSV.get(), dir)
    },
  )
  if (pager) {
    pager.current = {
      go(dir) {
        const p = pageSV.get()
        const next = clamp(p + dir, 0, countSV.get() - 1)
        if (next === p || busy.get() || state !== 'open' || intro) return
        pageTick()
        leave(next, dir)
      },
    }
  }

  const swipe = useMemo(
    () =>
      Gesture.Pan()
        .enabled(state === 'open' && pageCount > 1 && !intro && showText) // not mid-pour
        .activeOffsetX([-PAGER.activeOffsetX, PAGER.activeOffsetX])
        .failOffsetY([-PAGER.failOffsetY, PAGER.failOffsetY])
        .onUpdate((e) => {
          if (busy.get() || open.get() < 0.9) return
          const x = pageDrag(e.translationX, pageSV.get(), countSV.get(), PAGE_W)
          pageX.set(x)
          pageO.set(1 - Math.min(1, Math.abs(x) / PAGE_W) * PAGER.dragFade)
        })
        .onEnd((e) => {
          if (busy.get() || open.get() < 0.9) return
          const p = pageSV.get()
          const next = settlePage(p, countSV.get(), e.translationX, e.velocityX, PAGE_W)
          if (next === p) {
            pageX.set(withSpring(0, { duration: PAGER.backSpring.duration, dampingRatio: PAGER.backSpring.dampingRatio, velocity: e.velocityX }))
            pageO.set(withTiming(1, { duration: 160 }))
            return
          }
          // the page turns the moment the finger lets go: the tick is now, not when it lands
          scheduleOnRN(pageTick)
          leave(next, next > p ? 1 : -1)
        }),
    [state, pageCount, intro, showText, busy, open, pageSV, countSV, pageX, pageO, leave],
  )
  // a tap on the open island closes it (a drag sideways turns the page: whichever starts first)
  const tapClose = useMemo(
    () =>
      Gesture.Tap()
        .enabled(state === 'open')
        .maxDistance(10)
        .maxDuration(450)
        .runOnJS(true)
        .onEnd((_e, success) => {
          if (success && onCollapse) onCollapse()
        }),
    [state, onCollapse],
  )
  const gestures = useMemo(() => Gesture.Race(swipe, tapClose), [swipe, tapClose])
  const pageStyle = useAnimatedStyle(() => ({ opacity: pageO.get(), transform: [{ translateX: pageX.get() }] }))
  // the circle's words, on its dial: they come in once the bottle has settled, and fade through
  // a page turn (they're printed on the dial, so they don't slide with the bottle)
  const caption = useAnimatedStyle(() => ({
    opacity:
      clamp((open.get() - ISLAND_FADE.textFrom) / (ISLAND_FADE.textTo - ISLAND_FADE.textFrom), 0, 1) *
      clamp((words.get() - 0.35) / 0.65, 0, 1) *
      clamp((pageO.get() - (1 - PAGER.dragFade)) / PAGER.dragFade, 0, 1),
  }))

  // a long press on the compact pill: a firm tap as it starts to grow, like the real island
  const onLongOpen = useCallback(() => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
    onOpenCompact && onOpenCompact()
  }, [onOpenCompact])

  // continuous corners on the card once it's settled; a circle stays a true circle
  const corners = { borderCurve: !circle && settled && state === 'open' ? 'continuous' : 'circular' }
  const island = (
    <View style={styles.stack} pointerEvents="box-none" collapsable={false}>
      {circle && (
        <Svg style={styles.necks} width={NECK_BOX.width} height={NECK_BOX.height} viewBox={NECK_VIEW} pointerEvents="none">
          <AnimatedPath animatedProps={necks} fill="#000" />
        </Svg>
      )}
      <Animated.View style={[styles.island, corners, clip]}>
        <Animated.View style={[styles.layer, layer]}>
          {/* the page: the bottle's view and the words slide together; the GL view is mounted
              once in here and never moves out of it (the translate is the only thing that changes) */}
          <Animated.View style={[styles.page, pageStyle]} pointerEvents="none">
            <Animated.View style={[styles.glBox, appear]} pointerEvents="none">
              <IslandCompass running={running} control={compass} nav={nav} pose={pose} look={look} renderScale={renderScale} prepare={prepare} canWarm={canWarm} onEvent={onEngineEvent} />
              <Animated.View style={[styles.cover, cover]} pointerEvents="none" />
            </Animated.View>
            {!circle && (
              <Animated.View style={[styles.text, text]} pointerEvents="none">
                <IslandText title={title} subtitle={subtitle} extra={pageWords} onBand={onBand} />
              </Animated.View>
            )}
          </Animated.View>
          {/* the compass stays put when a page turns: it's the earth's, not the bar's */}
          {circle && (
            <Animated.View style={[StyleSheet.absoluteFill, ride]} pointerEvents="none">
              <CompassRose rose={roseSV} open={open} />
              <Animated.View style={[StyleSheet.absoluteFill, caption]} pointerEvents="none">
                <DialText text={dialText} />
              </Animated.View>
            </Animated.View>
          )}
        </Animated.View>
      </Animated.View>
      <Animated.View style={[styles.island, styles.pill, neck]} pointerEvents="none">
        <Animated.View style={[styles.layer, neckLayer]}>
          <Animated.View style={[styles.compactRow, compact]} pointerEvents="none">
            <Animated.View style={[styles.lead, glyph]}>
              <BeerGlyph size={COMPACT.glyph} tilt={0} color="#fff" />
            </Animated.View>
            <Text style={styles.trail} numberOfLines={1}>
              {compactText}
            </Text>
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </View>
  )

  return (
    <>
      <GestureDetector gesture={gestures}>{island}</GestureDetector>
      {/* the compact pill opens on a tap, or on a long press, as a Live Activity expands */}
      <Pressable
        style={styles.hit}
        onPress={onOpenCompact}
        onLongPress={onLongOpen}
        delayLongPress={COMPACT_HOLD_MS}
        pointerEvents={state === 'compact' && compactEnabled ? 'auto' : 'none'}
        accessibilityRole="button"
        accessibilityLabel="Beer Island: open the compass"
      />
      {/* dev (?ring=1): a hairline round the resting pill, to check it against the real cutout */}
      {ring && <View style={styles.ring} pointerEvents="none" />}
    </>
  )
}

export default memo(DynamicIsland)

const styles = StyleSheet.create({
  stack: { position: 'absolute', left: 0, top: 0, width: STAGE.width, height: STAGE.height },
  necks: { position: 'absolute', left: NECK_BOX.left, top: NECK_BOX.top, width: NECK_BOX.width, height: NECK_BOX.height },
  island: { position: 'absolute', backgroundColor: '#000', overflow: 'hidden' },
  pill: { borderCurve: 'circular' },
  layer: { position: 'absolute', width: STAGE.width, height: STAGE.height },
  page: { position: 'absolute', left: 0, top: 0, width: STAGE.width, height: STAGE.height },
  // the bottle's box: the GL view and its black cover, at glRect(); it scales as the bottle appears
  glBox: { position: 'absolute', left: GL.left, top: GL.top, width: GL.width, height: GL.height },
  cover: { position: 'absolute', left: 0, top: 0, width: GL.width, height: GL.height, backgroundColor: '#000' },
  text: { position: 'absolute', left: 0, top: 0, width: STAGE.width, height: STAGE.height },
  measure: { position: 'absolute', left: 0, top: 0, width: 1000, opacity: 0, alignItems: 'flex-start' },
  nameFont: { color: NAME_FONT.color, fontWeight: NAME_FONT.weight, letterSpacing: NAME_FONT.tracking },
  subFont: { color: SUB_FONT.color, fontWeight: SUB_FONT.weight, letterSpacing: SUB_FONT.tracking },
  line: { position: 'absolute', left: centerX(OPEN.width), width: OPEN.width, textAlign: 'center' },
  compactRow: { position: 'absolute', left: 0, top: 0, width: STAGE.width, height: COMPACT.top + COMPACT.height },
  // the glyph's mass (not its box) on the end-cap's centre, and it turns about that point
  lead: {
    position: 'absolute',
    left: COMPACT.glyphCx - COMPACT.glyph / 2,
    top: COMPACT_CY - COMPACT.glyph * GLYPH_MASS,
    width: COMPACT.glyph,
    height: COMPACT.glyph,
    transformOrigin: `50% ${GLYPH_MASS * 100}%`,
  },
  trail: {
    position: 'absolute',
    left: COMPACT.textRight - COMPACT.textWidth,
    width: COMPACT.textWidth,
    top: COMPACT_CY - 9,
    height: 18,
    lineHeight: 18,
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.2,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  hit: { position: 'absolute', ...HIT },
  ring: {
    position: 'absolute',
    left: centerX(PILL.width),
    top: PILL.top,
    width: PILL.width,
    height: PILL.height,
    borderRadius: PILL.radius,
    borderWidth: 0.5,
    borderColor: '#fff',
  },
})
