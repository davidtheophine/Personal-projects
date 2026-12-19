import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'

// Web only: the browser has no sensors, so two small sliders stand in for them.
//   Tilt  tips the phone from upright (0) to flat on a table (1): the beer feels it through the
//         simulated gravity. Tap "Tilt" to ease between the two ends.
//   Turn  turns you round (the heading, 0–360°): the bottle swings to keep pointing at the bar.
//         (A drag across the island turns its page: the next bar, the next bottle.)
const TRACK = 64
const KNOB = 10
const H = 17
const EASE_MS = 700

function Slider({ value, onChange }) {
  const drag = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .minDistance(0)
        .onBegin((e) => onChange((e.x - KNOB / 2) / (TRACK - KNOB), true))
        .onUpdate((e) => onChange((e.x - KNOB / 2) / (TRACK - KNOB), false)),
    [onChange],
  )
  return (
    <GestureDetector gesture={drag}>
      <View style={styles.track} collapsable={false}>
        <View style={styles.line} />
        <View style={[styles.knob, { left: Math.min(1, Math.max(0, value)) * (TRACK - KNOB) }]} />
      </View>
    </GestureDetector>
  )
}

export default function WebDevControl({ visible, hidden = false, initial = 0, onTilt, onHeading }) {
  const [tilt, setTilt] = useState(initial)
  const [turn, setTurn] = useState(0) // 0..1 of a full turn
  const tiltRef = useRef(initial)
  const anim = useRef(0)
  const set = (v) => {
    const t = Math.min(1, Math.max(0, v))
    tiltRef.current = t
    setTilt(t)
    onTilt(t)
  }
  useEffect(() => () => cancelAnimationFrame(anim.current), [])

  const easeTo = (to) => {
    cancelAnimationFrame(anim.current)
    const from = tiltRef.current
    const t0 = performance.now()
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / EASE_MS)
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2
      set(from + (to - from) * e)
      if (k < 1) anim.current = requestAnimationFrame(step)
    }
    anim.current = requestAnimationFrame(step)
  }

  const onTiltSlide = useMemo(
    () => (v, first) => {
      if (first) cancelAnimationFrame(anim.current)
      set(v)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  const onTurnSlide = useMemo(
    () => (v) => {
      const t = Math.min(1, Math.max(0, v))
      setTurn(t)
      if (onHeading) onHeading(t * 360)
    },
    [onHeading],
  )

  if (!visible) return null
  const deg = Math.round(turn * 360) % 360
  // tucked under the dock, where the home indicator would be on a phone
  // hidden with the prototype's other controls (the lock screen's eye), kept mounted so the
  // sliders remember where they were
  return (
    <View style={[styles.row, hidden && styles.hidden]} pointerEvents={hidden ? 'none' : 'box-none'}>
      <View style={styles.pill}>
        <Pressable onPress={() => easeTo(tiltRef.current > 0.5 ? 0 : 1)} hitSlop={8}>
          <Text style={styles.label}>Tilt</Text>
        </Pressable>
        <Slider value={tilt} onChange={onTiltSlide} />
        <Text style={styles.value}>{tilt < 0.02 ? 'upright' : tilt > 0.98 ? 'flat' : `${Math.round(tilt * 90)}°`}</Text>
      </View>
      {onHeading && (
        <View style={[styles.pill, styles.gap]}>
          <Text style={styles.label}>Turn</Text>
          <Slider value={turn} onChange={onTurnSlide} />
          <Text style={styles.value}>{`${deg}°`}</Text>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { position: 'absolute', left: 0, right: 0, bottom: 1, flexDirection: 'row', justifyContent: 'center', transitionProperty: 'opacity', transitionDuration: '220ms' },
  hidden: { opacity: 0 },
  pill: {
    height: H,
    paddingHorizontal: 8,
    borderRadius: H / 2,
    backgroundColor: 'rgba(0,0,0,0.42)',
    flexDirection: 'row',
    alignItems: 'center',
  },
  gap: { marginLeft: 6 },
  label: { color: 'rgba(255,255,255,0.9)', fontSize: 10, fontWeight: '600', marginRight: 6 },
  track: { width: TRACK, height: H, justifyContent: 'center', cursor: 'pointer' },
  line: { height: 2, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.35)' },
  knob: { position: 'absolute', top: (H - KNOB) / 2, width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: '#fff' },
  value: { color: 'rgba(255,255,255,0.7)', fontSize: 10, width: 38, marginLeft: 6, fontVariant: ['tabular-nums'] },
})
