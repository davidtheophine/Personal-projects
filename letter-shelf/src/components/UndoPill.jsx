import { useEffect } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import Glass from './Glass.jsx'

// "Deleted · Undo", at the bottom, after a letter is thrown away. Enters and leaves with
// transform and opacity only.
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)

export default function UndoPill({ shown, label, onUndo, bottom }) {
  const t = useSharedValue(0)
  useEffect(() => {
    t.set(withTiming(shown ? 1 : 0, { duration: shown ? 260 : 180, easing: EASE_OUT }))
  }, [shown, t])
  const style = useAnimatedStyle(() => ({
    opacity: t.get(),
    transform: [{ translateY: (1 - t.get()) * 14 }, { scale: 0.96 + 0.04 * t.get() }],
  }))
  return (
    <Animated.View pointerEvents={shown ? 'box-none' : 'none'} style={[styles.wrap, { bottom }, style]}>
      <View style={styles.pill}>
        <Glass radius={22} />
        <Text style={styles.text} numberOfLines={1}>
          {label}
        </Text>
        <Pressable onPress={onUndo} hitSlop={10} accessibilityRole="button" style={({ pressed }) => [styles.undo, pressed && styles.pressed]}>
          <Text style={styles.undoText}>Undo</Text>
        </Pressable>
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pill: { height: 44, borderRadius: 22, flexDirection: 'row', alignItems: 'center', paddingLeft: 18, paddingRight: 6, overflow: 'hidden', maxWidth: 340 },
  text: { color: 'rgba(255,255,255,0.86)', fontSize: 15, marginRight: 10, flexShrink: 1 },
  undo: { height: 32, paddingHorizontal: 14, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.16)', justifyContent: 'center' },
  undoText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  pressed: { opacity: 0.6, transform: [{ scale: 0.97 }] },
})
