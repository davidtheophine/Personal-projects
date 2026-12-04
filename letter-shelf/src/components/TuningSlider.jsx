import { useState } from 'react'
import { View, Text, StyleSheet, Switch, Pressable } from 'react-native'
import Animated, { useAnimatedReaction, useAnimatedStyle, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'

// One live setting from TUNING_CONTROLS. Touch or drag the track to set tuning[key] on the
// UI thread, so the shelf follows the finger; the readout updates once per step. While it's held,
// the rest of the panel fades away (`peek`, `activeKey`), so the whole screen shows what it does.
const KNOB = 20
export const LABEL_W = 74
export const VALUE_W = 70
export const LABEL_GAP = 10

function format(v, { unit, step }) {
  if (unit === '%') return `${Math.round(v * 100)}%`
  if (unit === 'pt') return `${step < 1 ? v.toFixed(1) : Math.round(v)} pt`
  if (unit === 'ms') return `${Math.round(v)} ms`
  if (unit === '°') return `${step < 1 ? v.toFixed(1) : Math.round(v)}°`
  if (step >= 1) return `${Math.round(v)}`
  return v.toFixed(2)
}

export default function TuningSlider({ tuning, control, width, peek, activeKey, onPeek }) {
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
      if (activeKey && peek) {
        activeKey.set(key)
        peek.set(withTiming(1, { duration: 140 }))
        if (onPeek) scheduleOnRN(onPeek, true)
      }
      set(e.x)
    })
    .onUpdate((e) => {
      'worklet'
      set(e.x)
    })
    .onFinalize(() => {
      'worklet'
      if (peek) peek.set(withTiming(0, { duration: 220 }))
      if (onPeek) scheduleOnRN(onPeek, false)
    })
  // the rest of the panel fades while another row is held; this one, held, gets a backing of
  // its own so it reads over whatever's behind it
  const rowStyle = useAnimatedStyle(() => ({ opacity: !peek || !activeKey || activeKey.get() === key ? 1 : 1 - peek.get() }))
  const backing = useAnimatedStyle(() => ({ opacity: peek && activeKey && activeKey.get() === key ? peek.get() : 0 }))

  return (
    <Animated.View style={[styles.row, rowStyle]}>
      <Animated.View style={[styles.backing, backing]} />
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
    </Animated.View>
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

// A colour dot for a choice; for one with several (By category), a dot of each; for one without a
// colour of its own (Mixed), a few of the others'.
function Swatch({ color, mix }) {
  if (Array.isArray(color)) mix = color
  else if (color) return <View style={[styles.swatch, { backgroundColor: color }]} />
  return (
    <View style={[styles.mix, { width: 12 + Math.max(0, mix.length - 1) * 5 }]}>
      {mix.map((c, i) => (
        <View key={c} style={[styles.swatch, styles.mixDot, { backgroundColor: c, left: i * 5, zIndex: mix.length - i }]} />
      ))}
    </View>
  )
}

// A setting with a few named values (`type: 'choice'`, `options: [[value, label, swatch?], ...]` in
// TUNING_CONTROLS), picked from a row of segments like the panel's tabs — or, with `layout:
// 'grid'`, from a grid of chips under its label (the first full width, the rest in pairs), each
// with its colour.
export function TuningChoice({ tuning, control }) {
  const { key, label, options, layout } = control
  const [value, setValue] = useState(() => tuning.get()[key])
  useAnimatedReaction(
    () => tuning.get()[key],
    (v, prev) => {
      if (v !== prev) scheduleOnRN(setValue, v)
    },
  )
  if (layout === 'grid') {
    const mix = options.map((o) => o[2]).filter((c) => typeof c === 'string').slice(0, 3)
    return (
      <View style={styles.gridBlock}>
        <Text style={[styles.label, styles.gridLabel]} numberOfLines={1}>
          {label}
        </Text>
        <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel={label}>
          {options.map(([v, text, swatch], i) => {
            const on = v === value
            return (
              <Pressable
                key={v}
                onPress={() => tuning.set({ ...tuning.get(), [key]: v })}
                hitSlop={2}
                accessibilityRole="radio"
                accessibilityLabel={text}
                accessibilityState={{ selected: on }}
                style={({ pressed }) => [styles.chip, i === 0 ? styles.chipWide : styles.chipHalf, on && styles.chipOn, pressed && !on && styles.chipPressed]}
              >
                <Swatch color={swatch} mix={mix} />
                <Text style={[styles.segmentText, on && styles.segmentTextOn]} numberOfLines={1}>
                  {text}
                </Text>
              </Pressable>
            )
          })}
        </View>
      </View>
    )
  }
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
  gridBlock: { marginTop: 8 },
  gridLabel: { width: 'auto', marginBottom: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 32, paddingHorizontal: 10, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.06)' },
  chipWide: { flexBasis: '100%' },
  chipHalf: { flexBasis: '45%', flexGrow: 1 },
  chipOn: { backgroundColor: 'rgba(255,255,255,0.2)' },
  chipPressed: { backgroundColor: 'rgba(255,255,255,0.12)' },
  swatch: { width: 12, height: 12, borderRadius: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.4)' },
  mix: { width: 22, height: 12 },
  mixDot: { position: 'absolute', top: 0 },
  label: { width: LABEL_W, color: '#fff', fontSize: 13, fontWeight: '600' },
  value: { width: VALUE_W, color: 'rgba(235,235,245,0.6)', fontSize: 12, textAlign: 'right', fontVariant: ['tabular-nums'] },
  hit: { height: 34, justifyContent: 'center' },
  backing: { position: 'absolute', left: -12, right: -12, top: -2, bottom: -2, borderRadius: 14, backgroundColor: 'rgba(28,28,30,0.82)' },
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
