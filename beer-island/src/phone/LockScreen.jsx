import { memo, useEffect, useState } from 'react'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import * as Haptics from 'expo-haptics'
import Glass from './Glass'
import Glyph from './Glyph'
import BeerGlyph from './BeerGlyph'
import { clamp } from './motion'
import { LOCK, STAGE } from './islandGeometry'
import { BEER_TAP, LOCK_PRESS } from './config'

// David's lock screen, on iOS 26's own wallpaper (the image behind this, in Phone):
// the date and the big clock up top, the two quick buttons at the foot. The beer sits where his
// flashlight is, the same control as in Control Center: glass, white when it's on. Pressing it
// starts the beer and the island opens. The clock and the date step back while the island is
// open (`open`, its morph progress), since the island hangs over them.

const B = LOCK.button
const ON_GLYPH = '#111113'

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let id = 0
    const tick = () => {
      setNow(new Date())
      id = setTimeout(tick, 60000 - (Date.now() % 60000) + 20)
    }
    id = setTimeout(tick, 60000 - (Date.now() % 60000) + 20)
    return () => clearTimeout(id)
  }, [])
  return now
}

function timeText(d) {
  const h = d.getHours() % 12 || 12
  return `${h}:${String(d.getMinutes()).padStart(2, '0')}`
}

function dateText(d) {
  try {
    return d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
  } catch {
    return ''
  }
}

// A quick button: it swells under the finger like iOS's (a spring, on press-in), and acts on a
// tap or on a hold (with a firm tap, the way the lock screen's own buttons do).
function LockButton({ left, on, label, onPress, children, reduced }) {
  const k = useSharedValue(0)
  const lift = useAnimatedStyle(() => ({ transform: [{ scale: reduced ? 1 : 1 + (LOCK_PRESS.scale - 1) * k.get() }] }))
  const down = () => k.set(reduced ? withTiming(1, { duration: 90 }) : withSpring(1, LOCK_PRESS.in))
  const up = () => k.set(reduced ? withTiming(0, { duration: 140 }) : withSpring(0, LOCK_PRESS.out))
  const fade = { transitionProperty: 'opacity', transitionDuration: BEER_TAP.fillMs, transitionTimingFunction: 'ease-out' }
  const hold = () => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
    onPress && onPress()
  }
  return (
    <Pressable
      onPress={onPress}
      onLongPress={hold}
      delayLongPress={LOCK_PRESS.holdMs}
      onPressIn={down}
      onPressOut={up}
      pressRetentionOffset={20}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!on }}
      style={[styles.button, { left: left - B.d / 2 }]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, styles.center, lift]}>
        <Glass width={B.d} height={B.d} radius={B.d / 2} live dark />
        <Animated.View style={[StyleSheet.absoluteFill, styles.onFill, fade, { opacity: on ? 1 : 0 }]} />
        {/* in a view of its own: on the web a bare SVG paints under the glass's blur */}
        <View style={styles.center} pointerEvents="none">
          {children(on)}
        </View>
      </Animated.View>
    </Pressable>
  )
}

// `ink`: the clock's and the date's colour, tinted from the wallpaper (it's pale up there).
function LockScreen({ beerOn, onBeer, open, reduced, ink = 'rgba(255,255,255,0.92)' }) {
  const now = useClock()
  // the clock and the date give way to the open island
  const away = useAnimatedStyle(() => {
    const k = clamp((open.get() - 0.04) / 0.4, 0, 1)
    return { opacity: 1 - k, transform: [{ scale: 1 - 0.04 * k }] }
  })
  return (
    <>
      <Animated.View style={[styles.top, away]} pointerEvents="none">
        <Text style={[styles.date, { color: ink }]} numberOfLines={1} allowFontScaling={false}>
          {dateText(now)}
        </Text>
        <Text style={[styles.clock, { color: ink }]} numberOfLines={1} allowFontScaling={false}>
          {timeText(now)}
        </Text>
      </Animated.View>
      <LockButton left={B.inset} on={beerOn} label={beerOn ? 'Beer Island, on' : 'Beer Island'} onPress={onBeer} reduced={reduced}>
        {(on) => <BeerGlyph size={B.glyph} color={on ? ON_GLYPH : '#fff'} />}
      </LockButton>
      <LockButton left={STAGE.width - B.inset} on={false} label="Camera" reduced={reduced}>
        {() => <Glyph name="camera" size={B.glyph - 1} color="#fff" />}
      </LockButton>
    </>
  )
}

export default memo(LockScreen)

// The prototype's controls (CLAUDE.md: switch versions in the prototype itself), in plain words
// in one quiet capsule above the quick buttons: which island the beer opens, and an eye that
// hides every control (this capsule and the web's Tilt and Turn) for a clean phone. Hidden, the
// capsule's spot still answers a tap, which brings them back (on the web, so does H).
export function ShapeSwitch({ shape, onShape, hidden, controlsHidden, onToggleControls }) {
  const fade = { transitionProperty: 'opacity', transitionDuration: 220, transitionTimingFunction: 'ease-out' }
  const seg = (key, word, on, onPress) => (
    <Pressable key={key} onPress={onPress} hitSlop={6} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.seg, on && styles.segOn]}>
      <Text style={[styles.segText, on && styles.segTextOn]} allowFontScaling={false}>
        {word}
      </Text>
    </Pressable>
  )
  return (
    <View style={[styles.switch, hidden && styles.gone]} pointerEvents={hidden ? 'none' : 'box-none'}>
      <View>
        <View style={[styles.capsule, fade, { opacity: controlsHidden ? 0 : 1 }]} pointerEvents={controlsHidden ? 'none' : 'auto'}>
          {seg('circle', 'Circle', shape === 'circle', () => onShape('circle'))}
          {seg('card', 'Card', shape === 'card', () => onShape('card'))}
          <View style={styles.rule} />
          <Pressable onPress={onToggleControls} hitSlop={6} accessibilityRole="button" accessibilityLabel="Hide the controls" style={styles.eye}>
            <Glyph name="eyeSlash" size={15} color="rgba(255,255,255,0.78)" />
          </Pressable>
        </View>
        {controlsHidden && (
          <Pressable style={StyleSheet.absoluteFill} onPress={onToggleControls} accessibilityRole="button" accessibilityLabel="Show the controls" />
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  top: { position: 'absolute', left: 0, top: 0, width: STAGE.width, alignItems: 'center' },
  date: {
    position: 'absolute',
    top: LOCK.date.cy - LOCK.date.size * 0.62,
    width: STAGE.width,
    textAlign: 'center',
    color: 'rgba(255,255,255,0.9)',
    fontSize: LOCK.date.size,
    lineHeight: Math.round(LOCK.date.size * 1.24),
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  clock: {
    position: 'absolute',
    top: LOCK.clock.top,
    width: STAGE.width,
    textAlign: 'center',
    color: 'rgba(255,255,255,0.92)',
    fontSize: LOCK.clock.size,
    lineHeight: LOCK.clock.size * 1.08,
    fontWeight: '600',
    letterSpacing: -2.5,
  },
  button: { position: 'absolute', top: B.cy - B.d / 2, width: B.d, height: B.d },
  onFill: { backgroundColor: '#fff', borderRadius: B.d / 2 },
  switch: { position: 'absolute', left: 0, width: STAGE.width, top: B.cy - B.d / 2 - 16 - 28, height: 28, alignItems: 'center' },
  rule: { width: StyleSheet.hairlineWidth, marginVertical: 6, marginHorizontal: 3, backgroundColor: 'rgba(255,255,255,0.18)' },
  gone: { opacity: 0 },
  eye: { height: 24 - StyleSheet.hairlineWidth * 2, paddingLeft: 7, paddingRight: 9, justifyContent: 'center' },
  capsule: { flexDirection: 'row', height: 28, padding: 2, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.22)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.16)' },
  seg: { height: 24 - StyleSheet.hairlineWidth * 2, paddingHorizontal: 11, borderRadius: 12, justifyContent: 'center' },
  segOn: { backgroundColor: 'rgba(255,255,255,0.88)' },
  segText: { color: 'rgba(255,255,255,0.72)', fontSize: 12, fontWeight: '600', letterSpacing: -0.1 },
  segTextOn: { color: '#111113' },
})
