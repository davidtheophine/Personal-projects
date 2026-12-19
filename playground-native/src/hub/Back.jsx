import { useMemo } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'

import { EDGE } from './config'
import { CRUMB_LABEL } from './registry'

// The visible way back: iOS's own "return to the app you came from"
// breadcrumb, in the status bar's left ear where the time would be. The
// system status bar is hidden while a prototype is open.
export function Crumb({ proto, insets, opacity, onPress }) {
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }))
  const tone = proto.crumb?.tone === 'dark' ? '#000' : '#fff'
  const label = proto.crumb?.label ?? CRUMB_LABEL
  const notched = insets.top >= 44
  const size = notched ? 15 : 13
  // Centre it where the clock sits: about 53% down a notched status bar.
  const centre = notched ? insets.top * 0.53 : insets.top / 2
  return (
    <Animated.View pointerEvents="box-none" style={[styles.crumb, { top: centre - 11 }, style]}>
      <Pressable
        onPress={onPress}
        hitSlop={{ top: 14, bottom: 8, left: 18, right: 10 }}
        accessibilityRole="button"
        accessibilityLabel={`Back to ${CRUMB_LABEL}`}
      >
        <View style={styles.row}>
          <Ionicons name="caret-back" size={size - 4} color={tone} />
          <Text style={[styles.label, { color: tone, fontSize: size }]}>{label}</Text>
        </View>
      </Pressable>
    </Animated.View>
  )
}

// The gesture way back: a strip down the left edge, above the prototype, so a
// swipe that starts there never reaches it (in Letter Shelf that swipe would
// delete the letter in focus; in Sand Drawing it would draw). The handlers
// are worklets supplied by the hub.
export function EdgeStrip({ top, onStart, onUpdate, onEnd }) {
  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX(EDGE.activateAfter)
        .failOffsetY([-24, 24])
        .onStart(onStart)
        .onUpdate(onUpdate)
        .onEnd(onEnd),
    [onEnd, onStart, onUpdate],
  )
  return (
    <GestureDetector gesture={gesture}>
      <View collapsable={false} style={[styles.edge, { top, width: EDGE.width }]} />
    </GestureDetector>
  )
}

const styles = StyleSheet.create({
  crumb: { position: 'absolute', left: 24, height: 22, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', height: 22 },
  label: { fontWeight: '600', marginLeft: 3, letterSpacing: -0.2 },
  edge: { position: 'absolute', left: 0, bottom: 0 },
})
