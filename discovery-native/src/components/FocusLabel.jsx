import { useEffect, useMemo, useRef, useState } from 'react'
import { View, StyleSheet, useWindowDimensions } from 'react-native'
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import RegionDial from './RegionDial.jsx'
import { fabRect } from '../lib/fab.js'
import { FAB } from '../config.js'

// The FAB, over the pane of glass the explore grid draws at fabRect. Close up it's the label of
// where you are, the focused album's genre and "Song · Artist", and a control: it gives a little
// under the finger and leans the way you swipe it; swipe it up, down, left or right and the grid
// glides off that way, a random distance, or tap it to go anywhere. On the globe its glass shrinks
// round the region dial's name in focus (the grid draws both) and this is the dial's touch surface
// (RegionDial): swipe or scrub it to turn the globe from region to region. The pill never
// changes size; a long label ends in an ellipsis. It fades away while the player or the control
// panel is up (except on the panel's FAB tab, which tunes it).
//
// A new label comes in from the way the focus moved on the board — dropping in from above
// after a swipe down, rising from below after a swipe up (left and right count as up and down,
// in reading order; see focusStep in board.js) — and the old one leaves the same way, so a
// swipe reads as one continuous roll. Only the text moves: a short slide with a strong
// ease-out. The old label leaves fast and the new one starts as it goes, so the two never sit
// on top of each other; the new one's second line follows a beat behind the first. A new
// label mid-move takes over from wherever the last one is. With Reduce Motion the labels
// crossfade in place.
const SLOTS = 3 // labels on screen at once at most: the one coming in, and up to two leaving
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)
const ENTER = { duration: FAB.enterMs, easing: EASE_OUT, reduceMotion: ReduceMotion.Never }
const EXIT = { duration: FAB.exitMs, easing: EASE_OUT, reduceMotion: ReduceMotion.Never }
const AT_ONCE = { duration: 0, reduceMotion: ReduceMotion.Never }
const PRESS_IN = { duration: 100, easing: EASE_OUT, reduceMotion: ReduceMotion.Never }
const PRESS_OUT = { duration: 160, easing: EASE_OUT, reduceMotion: ReduceMotion.Never }
const UPRIGHT = { duration: 300, dampingRatio: 0.8, reduceMotion: ReduceMotion.Never } // the lean springing back
const FLICK = 400 // pt/s: a swipe this fast counts however short

// how far the pill leans for a finger `d` pt along: follows at first, then gives less and less
function lean(d) {
  'worklet'
  return FAB.lean * Math.tanh(d / (FAB.lean * 4))
}

// one line of a label: comes in from `dir` (-1 above, +1 below) after `delay`, or leaves
function move(y, o, state, dir, travel, delay) {
  if (state === 'in') {
    y.set(withSequence(withTiming(dir * travel, AT_ONCE), withDelay(delay, withTiming(0, ENTER))))
    o.set(withSequence(withTiming(0, AT_ONCE), withDelay(delay, withTiming(1, ENTER))))
  } else {
    y.set(withTiming(-dir * travel, EXIT))
    o.set(withTiming(0, EXIT))
  }
}

function LabelSlot({ text, state, dir, seq, travel }) {
  const y1 = useSharedValue(0)
  const o1 = useSharedValue(state === 'in' ? 1 : 0)
  const y2 = useSharedValue(0)
  const o2 = useSharedValue(state === 'in' ? 1 : 0)
  useEffect(() => {
    if (seq === 0) return // the first label starts in place
    move(y1, o1, state, dir, travel, FAB.enterDelayMs)
    move(y2, o2, state, dir, travel, FAB.enterDelayMs + FAB.staggerMs)
  }, [state, seq])
  const line1 = useAnimatedStyle(() => ({ opacity: o1.get(), transform: [{ translateY: y1.get() }] }))
  const line2 = useAnimatedStyle(() => ({ opacity: o2.get(), transform: [{ translateY: y2.get() }] }))
  if (text === null || !text.title) return null // nothing to say: on the globe the dial takes over
  return (
    <View style={styles.slot}>
      <Animated.Text style={[styles.genre, line1]} numberOfLines={1}>
        {text.title}
      </Animated.Text>
      <Animated.Text style={[styles.track, line2]} numberOfLines={1}>
        {text.subtitle}
      </Animated.Text>
    </View>
  )
}

// `label` is { key, title, subtitle, dir }: a new key pushes the new text in from `dir` (on the
// globe App gives an empty one, and the dial drops in instead). `region` is the region in front
// of you on the globe, `onPick(region)` turns the globe to another, and `onShuffle(swipe,
// velocity)` sends the grid off (the swipe's { x, y } in pt and its speed, or nulls for a tap).
// `dialPos` is the dial's position, `dialLean` and `dialTouch` the swipe hint's (see RegionDial).
export default function FocusLabel(props) {
  const { label, globe, region, onPick, onShuffle, open, fabAway, fabPress, fabDX, fabDY, interactive, tuning } = props
  const { dialPos, dialLean, dialTouch } = props
  const insets = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const reduce = useReducedMotion()
  const rect = fabRect(width, height, insets.bottom)

  // the labels in the pill: exactly one 'in', the others leaving or empty
  const [slots, setSlots] = useState(() =>
    Array.from({ length: SLOTS }, (_, k) => ({ text: k === 0 ? label : null, state: k === 0 ? 'in' : 'out', dir: 1, seq: 0 })),
  )
  const shown = useRef(label.key)
  useEffect(() => {
    if (label.key === shown.current) return
    shown.current = label.key
    setSlots((prev) => {
      const i = prev.findIndex((s) => s.state === 'in')
      const j = (i + 1) % SLOTS
      const seq = Math.max(...prev.map((s) => s.seq)) + 1
      return prev.map((s, k) => {
        if (k === j) return { text: label, state: 'in', dir: label.dir, seq }
        if (k === i) return { ...s, state: 'out', dir: label.dir, seq }
        return s
      })
    })
  }, [label.key])

  const away = useAnimatedStyle(() => ({
    opacity: (1 - Math.min(1, Math.max(0, open.get() * 2))) * (1 - fabAway.get()),
    transform: [{ translateX: fabDX.get() }, { translateY: fabDY.get() }, { scale: 1 - (1 - FAB.pressScale) * fabPress.get() }],
  }))
  const travel = reduce ? 0 : FAB.pushPt


  // Close up: one pan from the first touch, so the pill gives at once. Let go and it's a swipe
  // (it travelled, or flicked: the grid goes that way) or a tap (anywhere).
  const press = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!globe)
        .minDistance(0)
        .onBegin(() => {
          'worklet'
          fabPress.set(withTiming(1, PRESS_IN))
        })
        .onUpdate((e) => {
          'worklet'
          fabDX.set(lean(e.translationX))
          fabDY.set(lean(e.translationY))
        })
        .onEnd((e, success) => {
          'worklet'
          if (!success) return
          const fast = Math.hypot(e.velocityX, e.velocityY) > FLICK
          const far = Math.hypot(e.translationX, e.translationY) > FAB.swipeMin
          if (!fast && !far) scheduleOnRN(onShuffle, null, null)
          else {
            const way = fast ? { x: e.velocityX, y: e.velocityY } : { x: e.translationX, y: e.translationY }
            scheduleOnRN(onShuffle, way, fast ? { x: e.velocityX, y: e.velocityY } : null)
          }
        })
        .onFinalize(() => {
          'worklet'
          fabPress.set(withTiming(0, PRESS_OUT))
          fabDX.set(withSpring(0, UPRIGHT))
          fabDY.set(withSpring(0, UPRIGHT))
        }),
    [globe, onShuffle],
  )

  return (
    <GestureDetector gesture={press}>
      <Animated.View
        style={[styles.pill, { left: rect.x, top: rect.y, width: rect.width, height: rect.height }, away]}
        pointerEvents={interactive ? 'auto' : 'none'}
        accessible={!globe}
        accessibilityRole="button"
        accessibilityLabel={label.subtitle ? `${label.title}. ${label.subtitle}` : label.title}
        accessibilityHint="Shuffles to somewhere else on the map; swipe it to go that way"
      >
        {slots.map((s, k) => (
          <LabelSlot key={k} {...s} travel={travel} />
        ))}
        <View style={StyleSheet.absoluteFill} pointerEvents={globe ? 'auto' : 'none'}>
          <RegionDial
            region={region}
            onPick={onPick}
            width={rect.width}
            active={globe}
            pos={dialPos}
            lean={dialLean}
            touch={dialTouch}
            tuning={tuning}
          />
        </View>
      </Animated.View>
    </GestureDetector>
  )
}

const LEGIBLE = { textShadowColor: 'rgba(0, 0, 0, 0.45)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 }

const styles = StyleSheet.create({
  // clipped to the pill, so a line sliding in or out never shows past the glass
  pill: { position: 'absolute', borderRadius: FAB.height / 2, overflow: 'hidden' },
  slot: { ...StyleSheet.absoluteFill, justifyContent: 'center', paddingHorizontal: FAB.paddingX },
  genre: { color: '#fff', fontSize: 15, fontWeight: '600', textAlign: 'center', ...LEGIBLE },
  track: { color: 'rgba(235,235,245,0.68)', fontSize: 13, marginTop: 2, textAlign: 'center', ...LEGIBLE },
})
