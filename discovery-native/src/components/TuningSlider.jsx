import { useState } from 'react'
import { View, Text, StyleSheet, Switch, Pressable } from 'react-native'
import Animated, { useAnimatedReaction, useAnimatedStyle } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'

// One live setting from TUNING_CONTROLS. Touch or drag the track to set tuning[key] on the
// UI thread, so the grid follows the finger; the readout updates once per step.
const KNOB = 20
export const LABEL_W = 74
export const VALUE_W = 70
export const LABEL_GAP = 10

function format(v, { unit }) {
  if (unit === '%') return `${Math.round(v * 100)}%`
  if (unit === 'pt') return `${Math.round(v)} pt`
  if (unit === 'ms') return `${Math.round(v)} ms`
  if (unit === 'tiles') return `${v.toFixed(2)} tiles`
  return v.toFixed(2)
}

export default function TuningSlider({ tuning, control, width }) {
  const { key, label, min, max, step } = control
  const [val, setVal] = useState(() => tuning.get()[key])

  useAnimatedReaction(
    () => tuning.get()[key],
    (v, prev) => {
      if (v !== prev) scheduleOnRN(setVal, v)
    },
  )

  const frac = (v) => {
    'worklet'
    return (Math.min(max, Math.max(min, v)) - min) / (max - min)
  }
  const fill = useAnimatedStyle(() => ({ width: frac(tuning.get()[key]) * width }))
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: frac(tuning.get()[key]) * width - KNOB / 2 }] }))

  const set = (x) => {
    'worklet'
    const raw = min + Math.min(1, Math.max(0, x / width)) * (max - min)
    const v = Math.round(raw / step) * step
    const cur = tuning.get()
    if (cur[key] !== v) tuning.set({ ...cur, [key]: v })
  }
  const gesture = Gesture.Pan()
    .minDistance(0)
    .onBegin((e) => {
      'worklet'
      set(e.x)
    })
    .onUpdate((e) => {
      'worklet'
      set(e.x)
    })

  return (
    <View style={styles.row}>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      <GestureDetector gesture={gesture}>
        <View style={[styles.hit, { width }]} accessibilityLabel={`${label}, ${format(val, control)}`} accessibilityRole="adjustable">
          <View style={styles.track}>
            <Animated.View style={[styles.fill, fill]} />
          </View>
          <Animated.View style={[styles.knob, knob]} />
        </View>
      </GestureDetector>
      <Text style={styles.value} numberOfLines={1}>
        {format(val, control)}
      </Text>
    </View>
  )
}

// A setting that's on or off (`type: 'toggle'` in TUNING_CONTROLS), kept as 1 or 0 in tuning[key].
export function TuningToggle({ tuning, control }) {
  const { key, label } = control
  const [on, setOn] = useState(() => tuning.get()[key] > 0)
  useAnimatedReaction(
    () => tuning.get()[key] > 0,
    (v, prev) => {
      if (v !== prev) scheduleOnRN(setOn, v)
    },
  )
  return (
    <View style={[styles.row, styles.toggleRow]}>
      <Text style={[styles.label, styles.toggleLabel]} numberOfLines={1}>
        {label}
      </Text>
      <Switch value={on} onValueChange={(v) => tuning.set({ ...tuning.get(), [key]: v ? 1 : 0 })} accessibilityLabel={label} />
    </View>
  )
}

// A setting with a few named values (`type: 'choice'`, `options: [[value, label], ...]` in
// TUNING_CONTROLS), picked from a row of segments like the panel's tabs.
export function TuningChoice({ tuning, control }) {
  const { key, label, options } = control
  const [value, setValue] = useState(() => tuning.get()[key])
  useAnimatedReaction(
    () => tuning.get()[key],
    (v, prev) => {
      if (v !== prev) scheduleOnRN(setValue, v)
    },
  )
  return (
    <View style={[styles.row, styles.toggleRow]}>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      <View style={styles.segments} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map(([v, text]) => (
          <Pressable
            key={v}
            onPress={() => tuning.set({ ...tuning.get(), [key]: v })}
            hitSlop={4}
            accessibilityRole="radio"
            accessibilityState={{ selected: v === value }}
            style={[styles.segment, v === value && styles.segmentOn]}
          >
            <Text style={[styles.segmentText, v === value && styles.segmentTextOn]}>{text}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  // label | track | value on one line, so the panel stays short and the cover in focus
  // stays in view above it
  row: { flexDirection: 'row', alignItems: 'center', gap: LABEL_GAP, marginTop: 6 },
  toggleRow: { justifyContent: 'space-between', height: 34 },
  toggleLabel: { width: 'auto', flex: 1 },
  segments: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, padding: 3 },
  segment: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 11 },
  segmentOn: { backgroundColor: 'rgba(255,255,255,0.18)' },
  segmentText: { color: 'rgba(235,235,245,0.6)', fontSize: 12, fontWeight: '600' },
  segmentTextOn: { color: '#fff' },
  label: { width: LABEL_W, color: '#fff', fontSize: 13, fontWeight: '600' },
  value: { width: VALUE_W, color: 'rgba(235,235,245,0.6)', fontSize: 12, textAlign: 'right', fontVariant: ['tabular-nums'] },
  hit: { height: 34, justifyContent: 'center' },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#fff' },
  knob: {
    position: 'absolute',
    left: 0,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
})
