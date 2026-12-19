import { Pressable, StyleSheet, Text } from 'react-native'

import { Glass } from './Glass'

const SIZE = 52

/**
 * Opposite the camera-roll button, where the stock camera keeps its flip
 * control. On the live camera it flips between the back and front cameras; on a
 * still from the roll it takes you back to the live camera, because flipping a
 * still means nothing. A long press opens the dev panel.
 */
export default function FlipButton({ live, onPress, onLongPress }) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={600}
      hitSlop={12}
      style={({ pressed }) => pressed && styles.pressed}
      accessibilityRole="button"
      accessibilityLabel={live ? 'Back to the live camera' : 'Switch camera'}
      accessibilityHint="Long-press for the developer panel."
      testID="flip-button"
    >
      <Glass radius={SIZE / 2} style={styles.ring}>
        {live ? <Text style={styles.live}>LIVE</Text> : <Text style={styles.glyph}>⟳</Text>}
      </Glass>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  ring: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  glyph: { color: '#fff', fontSize: 24, lineHeight: 28, marginTop: -1 },
  live: { color: '#fff', fontSize: 11, fontWeight: '600', letterSpacing: 1.2 },
  pressed: { opacity: 0.6, transform: [{ scale: 0.97 }] },
})
