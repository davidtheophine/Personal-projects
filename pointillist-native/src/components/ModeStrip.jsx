import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  ReduceMotion,
  cancelAnimation,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import * as Haptics from 'expo-haptics'

import { STRIP } from '../config'
import { Glass } from './Glass'
import { YELLOW, clamp, project, rubberband } from './motion'

const HEIGHT = 44
const INSET = 4 // between the track's edge and the first slot
const CAPSULE_H = 34
/** Exported so the dock can work out how far the shutter must lift. */
export const STRIP_HEIGHT = HEIGHT

const SNAP = { duration: 400, dampingRatio: 0.8, reduceMotion: ReduceMotion.System }

const tick = () => {
  Haptics.selectionAsync().catch(() => {})
}

// Which slot the window starts at for selection position `s`: centred on the
// selection, but never past either end, so the window is always full. Declared
// before every worklet that calls it (see motion.js for why order matters).
function windowStart(s, count, visible) {
  'worklet'
  return clamp(s - (visible - 1) / 2, 0, Math.max(0, count - visible))
}

/**
 * One label in its slot: white, with a yellow copy over it whose opacity
 * follows how close the selection is — opacity runs on Reanimated's fast path,
 * animated text colour does not.
 */
const Label = memo(function Label({ label, index, s, slot, onWidth }) {
  const onLayout = useCallback((e) => onWidth(index, e.nativeEvent.layout.width), [index, onWidth])
  const yellow = useAnimatedStyle(() => ({
    opacity: clamp(1 - Math.abs(index - s.get()) * 2.5, 0, 1),
  }))
  const white = useAnimatedStyle(() => ({
    opacity: 1 - clamp(1 - Math.abs(index - s.get()) * 2.5, 0, 1),
  }))
  // Natural width until every label has been measured — a zero-width slot
  // would squeeze its label and the measurement would never come back.
  return (
    <View style={[styles.slot, slot ? { width: slot } : null]}>
      <View onLayout={onLayout}>
        <Animated.Text numberOfLines={1} style={[styles.text, white]}>
          {label}
        </Animated.Text>
        <Animated.Text numberOfLines={1} style={[styles.text, styles.textOn, yellow]}>
          {label}
        </Animated.Text>
      </View>
    </View>
  )
})

/**
 * The parameter selector: a fixed track of equal slots showing three modes at
 * a time, after the stock camera's mode switcher.
 *
 * The track is one size and always full. In the middle of the list the labels
 * slide under a capsule that stays put; at either end the row stops and the
 * capsule moves into the end slot instead, so there is never an empty slot
 * beside the first or last mode. That is all one continuous value, `s` — where
 * the selection is, in slots — so a drag runs smoothly from scrolling into the
 * capsule moving and back.
 *
 * Gestures run on the UI thread (Gesture Handler + Reanimated); React hears
 * about a committed choice and nothing per frame. Swipe sideways to change
 * mode, one per swipe; swipe up, or tap the selected mode, to open its sheet;
 * tap another mode to go to it.
 */
function ModeStrip({ modes, index, onChange, onOpen }) {
  const count = modes.length
  const visible = Math.min(STRIP.visible, count)

  const [widths, setWidths] = useState(() => modes.map(() => 0))
  const measured = widths.every((w) => w > 0)
  // Every slot as wide as the longest label needs, so the slots — and the
  // track built from them — never change size as the selection moves.
  const slot = measured ? Math.ceil(Math.max(...widths)) + STRIP.slotPadding * 2 : 0
  const trackWidth = slot * visible + INSET * 2

  const s = useSharedValue(index)
  const start = useSharedValue(0)
  const slotSV = useSharedValue(0)
  // The mode the strip has committed to — the UI thread's copy of `index`.
  // Gestures measure from this, never from `s`, which is often mid-spring.
  const committed = useSharedValue(index)

  const onChangeRef = useRef(onChange)
  const onOpenRef = useRef(onOpen)
  useEffect(() => {
    onChangeRef.current = onChange
    onOpenRef.current = onOpen
  }, [onChange, onOpen])

  // A change that came from the strip is already being animated there; the
  // prop arriving back must not start a second animation that fights it.
  const fromStrip = useRef(false)
  const placed = useRef(false)
  const indexRef = useRef(index)
  useEffect(() => {
    indexRef.current = index
  }, [index])

  const commit = useCallback((i) => {
    // Already in force: React would skip the update, the effect below would
    // never run to disarm `fromStrip`, and the next outside change would be lost.
    if (i === indexRef.current) return
    fromStrip.current = true
    onChangeRef.current(i)
  }, [])
  const open = useCallback(() => onOpenRef.current(), [])

  useEffect(() => {
    if (!measured) return
    slotSV.set(slot)
    if (!placed.current) {
      placed.current = true
      committed.set(index)
      s.set(index)
      return
    }
    if (fromStrip.current) {
      fromStrip.current = false
      return
    }
    committed.set(index)
    s.set(withSpring(index, SNAP))
  }, [committed, index, measured, s, slot, slotSV])

  const onWidth = useCallback((i, w) => {
    setWidths((prev) => (prev[i] === w ? prev : prev.map((old, j) => (j === i ? w : old))))
  }, [])

  // A tick as the selection crosses into each mode, decided on the UI thread.
  useAnimatedReaction(
    () => Math.round(s.get()),
    (current, previous) => {
      if (previous !== null && current !== previous) scheduleOnRN(tick)
    },
  )

  const gesture = useMemo(() => {
    const last = count - 1
    const pan = Gesture.Pan()
      .activeOffsetX([-8, 8])
      .failOffsetY([-12, 12])
      .onStart(() => {
        cancelAnimation(s)
        start.set(s.get())
      })
      .onUpdate((e) => {
        const w = slotSV.get()
        if (!w) return
        const raw = start.get() - e.translationX / w
        if (raw < 0) s.set(-rubberband(-raw * w, w * visible) / w)
        else if (raw > last) s.set(last + rubberband((raw - last) * w, w * visible) / w)
        else s.set(raw)
      })
      .onEnd((e) => {
        const w = slotSV.get()
        if (!w) return
        const from = committed.get()
        const projected = Math.round(s.get() + project(-e.velocityX) / w)
        const target = clamp(projected, Math.max(0, from - 1), Math.min(last, from + 1))
        s.set(withSpring(target, { ...SNAP, velocity: -e.velocityX / w }))
        if (target !== from) {
          committed.set(target)
          scheduleOnRN(commit, target)
        }
      })

    const up = Gesture.Pan()
      .activeOffsetY([-14, 10000])
      .failOffsetX([-14, 14])
      .onStart(() => {
        scheduleOnRN(open)
      })

    // maxDistance: without it a short flick that fails both pans would still
    // count as a tap.
    const tap = Gesture.Tap()
      .maxDuration(300)
      .maxDistance(10)
      .onEnd((e, success) => {
        if (!success) return
        const w = slotSV.get()
        if (!w) return
        // Which slot was tapped, judged by what is on screen right now.
        const first = windowStart(s.get(), count, visible)
        const tapped = clamp(Math.floor((e.x - INSET) / w + first), 0, last)
        if (tapped === committed.get()) {
          scheduleOnRN(open)
        } else {
          committed.set(tapped)
          s.set(withSpring(tapped, SNAP))
          scheduleOnRN(commit, tapped)
        }
      })

    return Gesture.Race(pan, up, tap)
  }, [commit, committed, count, open, s, slotSV, start, visible])

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: INSET - windowStart(s.get(), count, visible) * slotSV.get() }],
  }))
  const capsuleStyle = useAnimatedStyle(() => {
    const at = clamp(s.get(), 0, count - 1) - windowStart(s.get(), count, visible)
    return { transform: [{ translateX: INSET + at * slotSV.get() }] }
  })

  const last = count - 1
  return (
    <GestureDetector gesture={gesture}>
      <View
        style={[styles.wrap, { width: measured ? trackWidth : 1 }]}
        collapsable={false}
        testID="mode-strip"
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Setting"
        accessibilityHint="Swipe up or down to change. Double-tap to adjust it."
        accessibilityValue={{ text: modes[index]?.label }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, { name: 'activate' }]}
        onAccessibilityAction={(e) => {
          const name = e.nativeEvent.actionName
          if (name === 'activate') onOpen()
          else if (name === 'increment' && index < last) onChange(index + 1)
          else if (name === 'decrement' && index > 0) onChange(index - 1)
        }}
      >
        <Glass radius={HEIGHT / 2} style={[styles.track, !measured && styles.hidden]}>
          {/* Before the labels in document order, so the text sits on top of
              it: stacking by order, never zIndex. */}
          <Animated.View
            pointerEvents="none"
            style={[styles.capsule, { width: Math.max(0, slot - 4) }, capsuleStyle]}
          />
          <Animated.View style={[styles.row, rowStyle]}>
            {modes.map((mode, i) => (
              <Label
                key={mode.id}
                label={mode.label.toUpperCase()}
                index={i}
                s={s}
                slot={slot}
                onWidth={onWidth}
              />
            ))}
          </Animated.View>
        </Glass>
      </View>
    </GestureDetector>
  )
}

export default memo(ModeStrip)

const styles = StyleSheet.create({
  wrap: { height: HEIGHT, alignSelf: 'center' },
  track: { height: HEIGHT, overflow: 'hidden', justifyContent: 'center' },
  hidden: { opacity: 0 },
  capsule: {
    position: 'absolute',
    left: 2,
    top: (HEIGHT - CAPSULE_H) / 2,
    height: CAPSULE_H,
    borderRadius: CAPSULE_H / 2,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  // Wider than any mode list will need, so Yoga never squeezes the slots.
  row: { position: 'absolute', left: 0, width: 2000, flexDirection: 'row', alignItems: 'center' },
  slot: { alignItems: 'center', justifyContent: 'center', height: HEIGHT },
  text: { color: '#fff', fontSize: 13, fontWeight: '600', letterSpacing: 1.4 },
  textOn: { position: 'absolute', left: 0, top: 0, color: YELLOW },
})
