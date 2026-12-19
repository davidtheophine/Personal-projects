import { Animated, Pressable, StyleSheet, View } from 'react-native'
import { useMemo, useRef } from 'react'

import { Glass } from './Glass'

const SIZE = 74
const BAR = 74

/**
 * Tap to take a photo, hold to record a clip.
 *
 * One control rather than two. Holding the shutter is how the stock camera
 * records, and a separate record button was competing with the camera-roll
 * button for the same strip of screen. The two gestures cannot collide:
 * React Native suppresses `onPress` once `onLongPress` has fired, so a tap and
 * a hold are cleanly exclusive.
 *
 * `progress` is an `Animated.Value` written straight from the render loop. A
 * `setState` per captured frame would re-render the dock twelve times a second.
 */
export default function ShutterButton({
  onPress,
  onLongPress,
  onPressOut,
  busy,
  recording,
  progress,
}) {
  const press = useRef(new Animated.Value(0)).current
  // Built once: an `interpolate()` made during render is a new native node on
  // every render, re-attached each time.
  const scale = useMemo(
    () => press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.86] }),
    [press],
  )
  // Left-anchored growth: scaleX alone grows from the centre, so the translate
  // moves the bar's midpoint to match its width.
  const barX = useMemo(
    () => progress.interpolate({ inputRange: [0, 1], outputRange: [-BAR / 2, 0], extrapolate: 'clamp' }),
    [progress],
  )
  const barScale = useMemo(
    () => progress.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }),
    [progress],
  )
  const to = (v) =>
    Animated.spring(press, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 6 }).start()

  return (
    <View style={styles.wrap}>
      <Pressable
        onPressIn={() => to(1)}
        onPressOut={() => {
          to(0)
          onPressOut?.()
        }}
        onPress={onPress}
        onLongPress={onLongPress}
        delayLongPress={280}
        disabled={busy}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityState={{ selected: recording }}
        accessibilityLabel="Take a pointillist photo, or hold to record a clip"
      >
        <Glass radius={SIZE / 2} style={styles.ring}>
          <Animated.View
            style={[
              recording ? styles.coreRecording : styles.core,
              {
                opacity: busy ? 0.4 : 1,
                transform: [{ scale }],
              },
            ]}
          />
        </Glass>
      </Pressable>

      {/* The space is reserved whether or not a clip is running, so starting
          one never nudges the shutter. */}
      <View style={[styles.track, !recording && styles.trackIdle]}>
        <Animated.View
          style={[
            styles.fill,
            {
              transform: [{ translateX: barX }, { scaleX: barScale }],
            },
          ]}
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 8 },
  ring: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  core: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#fff' },
  coreRecording: { width: 32, height: 32, borderRadius: 9, backgroundColor: '#ff453a' },
  track: {
    width: BAR,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.18)',
    overflow: 'hidden',
  },
  trackIdle: { opacity: 0 },
  fill: { width: BAR, height: 3, borderRadius: 2, backgroundColor: '#ff453a' },
})
