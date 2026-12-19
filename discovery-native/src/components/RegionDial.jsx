import { useEffect, useMemo } from 'react'
import { StyleSheet, View } from 'react-native'
import * as Haptics from 'expo-haptics'
import {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { DIAL, REGIONS } from '../data/regions.generated.js'
import { nameAt, nearestPos, stripX } from '../lib/dial.js'
import { DIAL_LAYOUT as LAYOUT, DIAL_PLACE as PLACE } from './dialFace.js'
import { FAB } from '../config.js'

// The FAB on the globe: a dial of the map's regions, like the Camera app's mode dial. The
// explore grid draws it (drawDial and the focus glass): the region in front of you on the FAB's
// own glass, shrunk to one fixed size, and its neighbours on the map either side on the bare
// surface (DIAL runs once round the globe, west to east). This is its touch surface, over the
// FAB's place, and it moves `pos` (the dial's position, in names). The one in the glass is
// always the one you're on: swipe, or press and hold (a tap of haptics) and scrub, and the dial
// steps a name at a time as the finger travels, each sliding into the glass as the globe turns
// to it. Tap a name either side to go to it. When the globe turns under you instead (a spin),
// the dial turns with it, the short way round.
//
// The swipe hint (the FAB tab's toggle, tuning.dialHint) shows it can be swiped without an icon:
// a finger on it brightens the neighbours (`touch`), the names follow the finger a few points
// between steps, with resistance (`lean`), and arriving on the globe they nudge once toward the
// next one and back.
const SEEN = 3 // names either side of the middle one that a tap can reach
const STEP = { duration: 260, dampingRatio: 1, reduceMotion: ReduceMotion.Never } // a name sliding into the glass
const DETENT = 34 // pt of finger travel per name
const FLICK = 300 // pt/s: a quick swipe moves on a name however short
const HOLD_MS = 220 // press this long to scrub
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)
const LEAN = 6 // pt: the most the names follow the finger between steps
const NUDGE = 12 // pt: how far they nudge on arriving at the globe...
const NUDGE_AFTER = 450 // ms: ...once the FAB has mostly shrunk into the dial
const UPRIGHT = { duration: 320, dampingRatio: 0.7, reduceMotion: ReduceMotion.Never }
const LIGHT_UP = { duration: 120, easing: EASE_OUT, reduceMotion: ReduceMotion.Never }
const LIGHT_DOWN = { duration: 360, easing: EASE_OUT, reduceMotion: ReduceMotion.Never }
const held = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)

// `region` is the one in front of you (an index into REGIONS); `onPick(region)` turns the globe
// to another. `active` is whether the dial is showing (on the globe) and so takes touches.
export default function RegionDial({ region, onPick, width, active, pos, lean, touch, tuning }) {
  const reduce = useReducedMotion()
  const half = width / 2
  const start = PLACE[region] ?? 0
  const goal = useSharedValue(start) // the name in the glass (where it's settling)
  const fromK = useSharedValue(start) // the name in the glass when a drag began...
  const moved = useSharedValue(0) // ...and how many names it has stepped since
  const dragging = useSharedValue(false)

  // The globe turned to another region (a spin, or this dial's own pick): bring it into the
  // glass, the short way round. Never under a finger on the dial.
  useEffect(() => {
    const j = PLACE[region]
    if (j === undefined || dragging.get()) return
    const k = nearestPos(LAYOUT, goal.get(), j)
    if (k === goal.get()) return
    goal.set(k)
    pos.set(active ? withSpring(k, STEP) : k)
  }, [region, active])

  // the hint's nudge: each time the dial arrives, the names lean toward the next one and spring
  // back, the neighbours lighting up as they do
  useEffect(() => {
    if (!active || reduce || !(tuning.get().dialHint > 0)) return
    lean.set(withDelay(NUDGE_AFTER, withSequence(withTiming(-NUDGE, { duration: 240, easing: EASE_OUT }), withSpring(0, UPRIGHT))))
    touch.set(withDelay(NUDGE_AFTER, withSequence(withTiming(1, LIGHT_UP), withTiming(0, LIGHT_DOWN))))
  }, [active])

  const gesture = useMemo(() => {
    const stepTo = (k) => {
      'worklet'
      if (k === goal.get()) return
      goal.set(k)
      pos.set(withSpring(k, STEP))
      scheduleOnRN(onPick, DIAL[nameAt(LAYOUT, k)])
    }
    const hint = () => {
      'worklet'
      return tuning.get().dialHint > 0
    }
    const begin = () => {
      'worklet'
      dragging.set(true)
      fromK.set(goal.get())
      moved.set(0)
      cancelAnimation(lean)
    }
    // a name per DETENT of travel, either way, the finger moving the dial the way it goes; with
    // the hint on, the names follow the finger between steps, giving less the further it goes
    const follow = (e) => {
      'worklet'
      const d = -e.translationX
      const n = Math.trunc(d / DETENT)
      if (hint()) lean.set(-LEAN * Math.tanh((d - n * DETENT) / (LEAN * 3)))
      if (n === moved.get()) return
      moved.set(n)
      stepTo(fromK.get() + n)
    }
    const end = (e) => {
      'worklet'
      if (moved.get() === 0 && Math.abs(e.velocityX) > FLICK) stepTo(fromK.get() + (e.velocityX < 0 ? 1 : -1))
      dragging.set(false)
      lean.set(withSpring(0, UPRIGHT))
    }
    // with the hint on, the neighbours light up while a finger is on the dial (alongside the
    // gestures below, never instead of them)
    const finger = Gesture.Manual()
      .enabled(active)
      .onTouchesDown(() => {
        'worklet'
        if (hint()) touch.set(withTiming(1, LIGHT_UP))
      })
      .onFinalize(() => {
        'worklet'
        touch.set(withTiming(0, LIGHT_DOWN))
      })
    const swipe = Gesture.Pan().enabled(active).activeOffsetX([-8, 8]).failOffsetY([-16, 16]).onStart(begin).onUpdate(follow).onEnd(end)
    // press and hold, then scrub through the names
    const scrub = Gesture.Pan()
      .enabled(active)
      .activateAfterLongPress(HOLD_MS)
      .onStart(() => {
        'worklet'
        begin()
        scheduleOnRN(held)
      })
      .onUpdate(follow)
      .onEnd(end)
    // a tap on a name either side goes to it
    const tap = Gesture.Tap()
      .enabled(active)
      .onEnd((e, success) => {
        'worklet'
        if (!success) return
        const x = e.x - half
        const here = stripX(LAYOUT, pos.get())
        const mid = goal.get()
        for (let k = mid - SEEN; k <= mid + SEEN; k++) {
          if (k === mid) continue
          if (Math.abs(x - (stripX(LAYOUT, k) - here)) <= LAYOUT.widths[nameAt(LAYOUT, k)] / 2 + FAB.dialGap / 2) {
            stepTo(k)
            return
          }
        }
      })
    return Gesture.Simultaneous(finger, Gesture.Race(scrub, swipe, tap))
  }, [active, half, onPick])

  // VoiceOver: an adjustable control, a region at a time
  const step = (dir) => {
    const k = goal.get() + dir
    goal.set(k)
    pos.set(withSpring(k, STEP))
    onPick(DIAL[nameAt(LAYOUT, k)])
  }

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={StyleSheet.absoluteFill}
        accessible={active}
        accessibilityRole="adjustable"
        accessibilityLabel="Region"
        accessibilityValue={{ text: REGIONS[region]?.name ?? '' }}
        accessibilityHint="Turns the globe to the next region"
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      />
    </GestureDetector>
  )
}
