import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  ReduceMotion,
  cancelAnimation,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated'
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets'
import * as Haptics from 'expo-haptics'

import { PICKER } from '../config'
import { Glass } from './Glass'
import { YELLOW, clamp, project, rubberband } from './motion'

const SPACING = PICKER.tickSpacing
const HALF = (PICKER.slots - 1) / 2
const OFFSETS = Array.from({ length: PICKER.slots }, (_, k) => k - HALF)
const RULER_W = PICKER.slots * SPACING
const RULER_H = 34
// The dial area: padding 6 + readout line (34pt) + ruler margin 4 + ruler + padding 4.
const DIAL_H = 6 + 41 + 4 + RULER_H + 4
const RUBBER = SPACING * 6
// Detent-stamped readings, `epoch * STAMP + detent`, so a reset to another
// parameter is never mistaken for a detent being crossed.
const STAMP = 1000

// No overshoot past the landing detent, so a fling can never cross back over
// one and tick twice.
const SETTLE = { duration: 550, dampingRatio: 1, overshootClamping: true, reduceMotion: ReduceMotion.System }
const RESETTLE = { duration: 300, dampingRatio: 1, overshootClamping: true, reduceMotion: ReduceMotion.System }

// A mode of named choices (paper, shape) is driven through the same dial state
// as a numeric one — one detent per option — so every hook below runs
// unchanged; only the rendering differs.
const specOf = (mode) =>
  mode.kind === 'options' ? { ...mode, min: 0, max: mode.options.length - 1, step: 1 } : mode

const countOf = (mode) => Math.round((mode.max - mode.min) / mode.step) + 1
const detentOf = (mode, value) => clamp(Math.round((value - mode.min) / mode.step), 0, countOf(mode) - 1)
// toFixed: 0.05 steps would otherwise drift into 0.30000000000000004.
const valueAt = (mode, i) => Number((mode.min + i * mode.step).toFixed(4))

/**
 * One of a fixed set of ticks, recycled as the ruler moves: each slot works out
 * which detent it is showing from the dial position, so the ruler costs the
 * same for 16 detents or 77, and fades out towards its ends.
 */
const Tick = memo(function Tick({ offset, pos, count }) {
  const style = useAnimatedStyle(() => {
    const p = pos.get()
    const detent = Math.round(p) + offset
    const d = detent - p
    const t = Math.abs(d) / (HALF + 0.5)
    const inRange = detent >= 0 && detent <= count.get() - 1
    return {
      opacity: inRange ? clamp(1 - t * t, 0, 1) : 0,
      transform: [{ translateX: d * SPACING }],
    }
  })
  return <Animated.View style={[styles.tick, style]} />
})

/**
 * The parameter sheet, after the stock camera's Exposure control: back
 * chevron, small-caps title, a large readout, and a ruler of detents under a
 * fixed yellow needle.
 *
 * The ruler follows the finger 1:1 and keeps going when flung, landing exactly
 * on a detent: release projects where the flick was heading (the same
 * exponential decay iOS scrolling uses) and hands the finger's velocity to a
 * spring that settles there, so there is no seam between letting go and the
 * coast. Touching the ruler mid-coast catches it. All of that is on the UI
 * thread; JS hears about each detent crossed — at most once a frame, only while
 * it is moving — which updates the readout, moves the print and ticks the
 * Taptic engine.
 *
 * It stays mounted, so opening it is just a fade (see App.js); changing
 * parameter resets the dial to that parameter's value.
 */
function PickerSheet({ mode: shown, value, format, onChange, onClose, visible }) {
  const mode = specOf(shown)
  const choices = shown.kind === 'options' ? shown.options : null
  const pos = useSharedValue(detentOf(mode, value))
  const start = useSharedValue(0)
  const count = useSharedValue(countOf(mode))
  const epoch = useSharedValue(0)
  const [readout, setReadout] = useState(() => format(valueAt(mode, detentOf(mode, value))))
  const [choice, setChoice] = useState(() => detentOf(mode, value))

  const modeRef = useRef(mode)
  const formatRef = useRef(format)
  const onChangeRef = useRef(onChange)
  const onCloseRef = useRef(onClose)
  const detentRef = useRef(detentOf(mode, value))
  const lastTick = useRef(0)
  const quietUntil = useRef(0)
  // JS's copy of the parameter epoch. A detent crossing is stamped with the
  // epoch it happened in; one still in flight when the parameter changes would
  // otherwise land on the new parameter (a size detent read as a palette value
  // out of range).
  const epochRef = useRef(0)
  const dialRef = useRef(null)

  useEffect(() => {
    onChangeRef.current = onChange
    onCloseRef.current = onClose
  }, [onChange, onClose])

  // A different parameter: put the dial on its value. Position and epoch move
  // together in one UI-thread task, so the detent reaction sees both at once.
  useEffect(() => {
    modeRef.current = mode
    formatRef.current = format
    const i = detentOf(mode, value)
    detentRef.current = i
    quietUntil.current = Date.now() + 150
    setReadout(format(valueAt(mode, i)))
    setChoice(i)
    epochRef.current += 1
    scheduleOnUI(
      (detent, total, stamp) => {
        'worklet'
        cancelAnimation(pos)
        epoch.set(stamp)
        count.set(total)
        pos.set(detent)
      },
      i,
      countOf(mode),
      epochRef.current,
    )
    // Only when the parameter changes; `value` is read at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode.id])

  useEffect(() => {
    if (!visible || !dialRef.current) return
    // VoiceOver lands on the dial, the thing the sheet exists for.
    try {
      AccessibilityInfo.sendAccessibilityEvent(dialRef.current, 'focus')
    } catch {
      // Not every platform/version takes a host ref; focus is a nicety.
    }
  }, [visible])

  const onDetent = useCallback((stamped) => {
    if (Math.floor(stamped / STAMP) !== epochRef.current) return
    const i = stamped % STAMP
    const m = modeRef.current
    const v = valueAt(m, i)
    detentRef.current = i
    setReadout(formatRef.current(v))
    onChangeRef.current(m.id, v)
    const now = Date.now()
    // The Taptic engine runs together above ~30 ticks a second during a fast
    // fling; one per 35ms still reads as a tick per detent.
    if (now >= quietUntil.current && now - lastTick.current >= 35) {
      lastTick.current = now
      Haptics.selectionAsync().catch(() => {})
    }
  }, [])

  const onEnd = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid).catch(() => {})
  }, [])

  const close = useCallback(() => onCloseRef.current(), [])

  useAnimatedReaction(
    () => epoch.get() * STAMP + Math.round(clamp(pos.get(), 0, count.get() - 1)),
    (current, previous) => {
      if (previous === null || current === previous) return
      if (Math.floor(current / STAMP) !== Math.floor(previous / STAMP)) return
      scheduleOnRN(onDetent, current)
    },
  )

  // One firmer knock on running into either end.
  useAnimatedReaction(
    () => pos.get() < -0.2 || pos.get() > count.get() - 1 + 0.2,
    (past, wasPast) => {
      if (past && wasPast === false) scheduleOnRN(onEnd)
    },
  )

  const dial = useMemo(
    () =>
      // Horizontal intent within 8pt claims the dial; vertical within 8pt
      // fails it, leaving the swipe down to the sheet. Any looser and a
      // slightly diagonal swipe down over the readout turned the dial instead
      // of closing.
      Gesture.Pan()
        .activeOffsetX([-8, 8])
        .failOffsetY([-8, 8])
        .onBegin(() => {
          // Touching the ruler catches a coast in progress.
          cancelAnimation(pos)
        })
        .onStart(() => {
          start.set(pos.get())
        })
        .onUpdate((e) => {
          const max = count.get() - 1
          const raw = start.get() - e.translationX / SPACING
          if (raw < 0) pos.set(-rubberband(-raw * SPACING, RUBBER) / SPACING)
          else if (raw > max) pos.set(max + rubberband((raw - max) * SPACING, RUBBER) / SPACING)
          else pos.set(raw)
        })
        .onEnd((e) => {
          const max = count.get() - 1
          const target = clamp(Math.round(pos.get() + project(-e.velocityX) / SPACING), 0, max)
          pos.set(withSpring(target, { ...SETTLE, velocity: -e.velocityX / SPACING }))
        })
        .onFinalize((_e, success) => {
          // Caught without being dragged: settle on the nearest detent.
          if (success) return
          const max = count.get() - 1
          pos.set(withSpring(clamp(Math.round(pos.get()), 0, max), RESETTLE))
        }),
    [count, pos, start],
  )

  const swipeDown = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY([-10000, 10])
        .failOffsetX([-14, 14])
        .onEnd((e) => {
          if (e.translationY > 28 || e.velocityY > 400) scheduleOnRN(close)
        }),
    [close],
  )

  // Named choices commit on tap: two or three options want a direct pick,
  // not a dial.
  const choose = (i) => {
    if (i === choice) return
    setChoice(i)
    detentRef.current = i
    onChangeRef.current(mode.id, i)
    Haptics.selectionAsync().catch(() => {})
  }

  const step = (delta) => {
    const max = countOf(modeRef.current) - 1
    const next = clamp(detentRef.current + delta, 0, max)
    pos.set(withSpring(next, RESETTLE))
  }

  return (
    <GestureDetector gesture={swipeDown}>
      <View collapsable={false} onAccessibilityEscape={onClose} testID="picker-sheet">
        <Glass radius={38} style={styles.sheet}>
          <View style={styles.header}>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              style={({ pressed }) => [styles.back, pressed && styles.backPressed]}
              accessibilityRole="button"
              accessibilityLabel="Back"
              testID="picker-back"
            >
              <View style={styles.chevron} />
            </Pressable>
            <Text style={styles.title} maxFontSizeMultiplier={1.3}>
              {shown.label.toUpperCase()}
            </Text>
            {/* Balances the back button so the title sits centred. */}
            <View style={styles.backSpacer} />
          </View>

          {choices ? (
            <View style={styles.options} accessibilityRole="radiogroup" testID="picker-options">
              {choices.map((option, i) => {
                const on = i === choice
                return (
                  <Pressable
                    key={option.label}
                    onPress={() => choose(i)}
                    style={({ pressed }) => [styles.option, on && styles.optionOn, pressed && styles.optionPressed]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={option.label}
                  >
                    {option.swatch ? (
                      <View style={[styles.swatch, { backgroundColor: option.swatch }]} />
                    ) : (
                      <Text style={[styles.optionGlyph, on && styles.optionTextOn]}>{option.glyph}</Text>
                    )}
                    <Text style={[styles.optionText, on && styles.optionTextOn]} maxFontSizeMultiplier={1.3}>
                      {option.label.toUpperCase()}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          ) : (
          <GestureDetector gesture={dial}>
            <View
              ref={dialRef}
              collapsable={false}
              style={styles.dial}
              testID="picker-dial"
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel={mode.label}
              accessibilityValue={{ text: readout }}
              accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
              onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
            >
              <Text style={styles.value} maxFontSizeMultiplier={1.3} testID="picker-value">
                {readout}
              </Text>
              <View style={styles.ruler} pointerEvents="none">
                {OFFSETS.map((offset) => (
                  <Tick key={offset} offset={offset} pos={pos} count={count} />
                ))}
                <View style={styles.needle} />
              </View>
            </View>
          </GestureDetector>
          )}
        </Glass>
      </View>
    </GestureDetector>
  )
}

export default memo(PickerSheet)

const styles = StyleSheet.create({
  sheet: { paddingTop: 16, paddingBottom: 14, paddingHorizontal: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  backPressed: { backgroundColor: 'rgba(255,255,255,0.22)' },
  backSpacer: { width: 36, height: 36 },
  // A chevron from two borders of a rotated square: crisp at any scale, no
  // font glyph to sit off-centre.
  chevron: {
    width: 11,
    height: 11,
    marginLeft: 4,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    borderColor: '#fff',
    transform: [{ rotate: '45deg' }],
  },
  title: { color: '#fff', fontSize: 14, fontWeight: '500', letterSpacing: 2 },
  dial: { paddingTop: 6, paddingBottom: 4 },
  // The same height as the dial area, so the sheet — and how far it lifts the
  // shutter — does not change between modes.
  options: {
    height: DIAL_H,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  option: {
    height: 46,
    paddingHorizontal: 16,
    borderRadius: 23,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
  },
  optionOn: { backgroundColor: 'rgba(255,255,255,0.16)', borderColor: 'rgba(255,255,255,0.3)' },
  optionPressed: { opacity: 0.7 },
  optionText: { color: '#fff', fontSize: 13, fontWeight: '600', letterSpacing: 1.4 },
  optionTextOn: { color: YELLOW },
  optionGlyph: { color: '#fff', fontSize: 15, lineHeight: 18 },
  swatch: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.55)',
  },
  value: {
    color: '#fff',
    fontSize: 34,
    lineHeight: 41,
    fontFamily: 'ui-monospace',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  ruler: { width: RULER_W, height: RULER_H, alignSelf: 'center', marginTop: 4 },
  tick: {
    position: 'absolute',
    left: RULER_W / 2 - 1,
    top: (RULER_H - 12) / 2,
    width: 2,
    height: 12,
    borderRadius: 1,
    backgroundColor: 'rgba(255,255,255,0.8)',
  },
  needle: {
    position: 'absolute',
    left: RULER_W / 2 - 1.5,
    top: (RULER_H - 24) / 2,
    width: 3,
    height: 24,
    borderRadius: 1.5,
    backgroundColor: YELLOW,
  },
})
