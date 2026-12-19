import { memo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import Svg, { Line } from 'react-native-svg'
import { clamp } from './motion'
import { BEZEL, CIRCLE } from './islandGeometry'

// The compass printed on the circle island's black: faint ticks round the rim and the four
// cardinal letters on the ring, after the minimal bezel David sent (minus the raised ring and
// the green: the bottle is the needle). It's a compass card fixed to the earth: `rose` (radians,
// clockwise) turns it so N points north as the phone turns, while the bottle points at the bar.
// The ticks turn as one; each letter orbits on its own and stays upright, never upside down.
// `open` fades it in as the circle grows. Stage coordinates: it sits at the circle's place.

const D = CIRCLE.d
const C = D / 2
const rad = (deg) => (deg * Math.PI) / 180

const TICKS = (() => {
  const out = []
  for (let a = 0; a < 360; a += BEZEL.every) {
    const near = Math.min(a % 90, 90 - (a % 90))
    if (near < BEZEL.clearDeg) continue // the letters sit here
    const major = a % BEZEL.majorEvery === 0
    const r1 = BEZEL.outer
    const r0 = r1 - (major ? BEZEL.majorLen : BEZEL.minorLen)
    const s = Math.sin(rad(a))
    const c = Math.cos(rad(a))
    out.push({ key: a, x1: C + r0 * s, y1: C - r0 * c, x2: C + r1 * s, y2: C - r1 * c, major })
  }
  return out
})()

const Ticks = memo(function Ticks() {
  return (
    <Svg width={D} height={D} pointerEvents="none">
      {TICKS.map((t) => (
        <Line
          key={t.key}
          x1={t.x1}
          y1={t.y1}
          x2={t.x2}
          y2={t.y2}
          stroke={t.major ? BEZEL.majorInk : BEZEL.minorInk}
          strokeWidth={t.major ? BEZEL.majorWidth : BEZEL.minorWidth}
          strokeLinecap="round"
        />
      ))}
    </Svg>
  )
})

const BOX = 20 // each letter's box, centred on its point of the ring
const LETTERS = [
  { ch: 'N', deg: 0, ink: BEZEL.letterInk },
  { ch: 'E', deg: 90, ink: BEZEL.letterInk },
  { ch: 'S', deg: 180, ink: BEZEL.letterInk },
  { ch: 'W', deg: 270, ink: BEZEL.letterInk },
]

function Letter({ ch, deg, ink, rose }) {
  const base = rad(deg)
  const style = useAnimatedStyle(() => {
    const a = base + rose.get()
    return { transform: [{ translateX: BEZEL.letterR * Math.sin(a) }, { translateY: -BEZEL.letterR * Math.cos(a) }] }
  })
  return (
    <Animated.View style={[styles.letterBox, style]} pointerEvents="none">
      <Text style={[styles.letter, { color: ink }]} allowFontScaling={false}>
        {ch}
      </Text>
    </Animated.View>
  )
}

function CompassRose({ rose, open }) {
  const card = useAnimatedStyle(() => ({ transform: [{ rotate: `${rose.get()}rad` }] }))
  const fade = useAnimatedStyle(() => ({ opacity: clamp((open.get() - 0.5) / 0.42, 0, 1) }))
  return (
    <Animated.View style={[styles.rose, fade]} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, card]}>
        <Ticks />
      </Animated.View>
      {LETTERS.map((l) => (
        <Letter key={l.ch} {...l} rose={rose} />
      ))}
    </Animated.View>
  )
}

export default memo(CompassRose)

const styles = StyleSheet.create({
  rose: { position: 'absolute', left: CIRCLE.cx - C, top: CIRCLE.top, width: D, height: D },
  letterBox: { position: 'absolute', left: C - BOX / 2, top: C - BOX / 2, width: BOX, height: BOX, alignItems: 'center', justifyContent: 'center' },
  letter: { fontSize: BEZEL.letterSize, lineHeight: BOX, fontWeight: BEZEL.letterWeight, letterSpacing: 0.3, textAlign: 'center', includeFontPadding: false },
})
