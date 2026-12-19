import { useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'

// One live setting. Drag (or touch) the track; the value lands in the params store, which the
// GL loop reads on its next frame. Plain RN responders, so it behaves the same on web.
const KNOB = 18
export const LABEL_W = 82
export const VALUE_W = 58
export const LABEL_GAP = 10

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

export function formatValue(v, { unit, step }) {
  if (unit === '%') return `${Math.round(v * 100)}%`
  const digits = step >= 1 ? 0 : step >= 0.1 ? 1 : 2
  const n = v.toFixed(digits)
  if (unit === 'pt') return `${n} pt`
  if (unit === 'pt/s') return `${n} pt/s`
  if (unit === 's') return `${n} s`
  if (unit === '°') return `${n}°`
  if (unit === '×') return `${n}×`
  return n
}

function useParam(params, key) {
  const [val, setVal] = useState(() => params.values[key])
  useEffect(
    () =>
      params.subscribe((k) => {
        if (k === key || k === '*') setVal(params.values[key])
      }),
    [params, key],
  )
  return val
}

export default function TuningSlider({ params, control, width }) {
  const { key, label, min, max, step } = control
  const val = useParam(params, key)
  const grab = useRef({ x: 0, pageX: 0 })
  const frac = (clamp(val, min, max) - min) / (max - min)

  const setFromX = (x) => {
    const f = clamp(x / width, 0, 1)
    const raw = min + f * (max - min)
    const v = Number((Math.round(raw / step) * step).toFixed(4))
    params.set(key, clamp(v, min, max))
  }

  return (
    <View style={styles.row}>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      <View
        style={[styles.hit, { width }]}
        accessibilityRole="adjustable"
        accessibilityLabel={`${label}, ${formatValue(val, control)}`}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => {
          grab.current = { x: e.nativeEvent.locationX, pageX: e.nativeEvent.pageX }
          setFromX(grab.current.x)
        }}
        onResponderMove={(e) => setFromX(grab.current.x + (e.nativeEvent.pageX - grab.current.pageX))}
      >
        <View style={styles.track} pointerEvents="none">
          <View style={[styles.fill, { width: frac * width }]} />
        </View>
        <View pointerEvents="none" style={[styles.knob, { transform: [{ translateX: frac * width - KNOB / 2 }] }]} />
      </View>
      <Text style={styles.value} numberOfLines={1}>
        {formatValue(val, control)}
      </Text>
    </View>
  )
}

export function TuningToggle({ params, control }) {
  const val = useParam(params, control.key)
  const on = val > 0
  return (
    <View style={[styles.row, styles.toggleRow]}>
      <Text style={[styles.label, styles.toggleLabel]}>{control.label}</Text>
      <Pressable
        onPress={() => params.set(control.key, on ? 0 : 1)}
        accessibilityRole="switch"
        accessibilityState={{ checked: on }}
        style={[styles.switch, on && styles.switchOn]}
      >
        <View style={[styles.switchKnob, on && styles.switchKnobOn]} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: LABEL_GAP, marginTop: 4 },
  toggleRow: { justifyContent: 'space-between', height: 34 },
  label: { width: LABEL_W, color: '#fff', fontSize: 13, fontWeight: '600' },
  toggleLabel: { flex: 1 },
  value: { width: VALUE_W, color: 'rgba(255,240,225,0.62)', fontSize: 12, textAlign: 'right', fontVariant: ['tabular-nums'] },
  hit: { height: 32, justifyContent: 'center' },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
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
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  switch: { width: 46, height: 28, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)', padding: 3 },
  switchOn: { backgroundColor: '#e9b872' },
  switchKnob: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff' },
  switchKnobOn: { transform: [{ translateX: 18 }] },
})
