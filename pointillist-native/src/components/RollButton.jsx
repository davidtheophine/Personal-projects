import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native'

import { Glass } from './Glass'

const SIZE = 52

/**
 * Opens the camera roll, and shows whatever was last brought in from it — the
 * same shape and position the stock camera uses, so it reads as "your photos"
 * without a label.
 *
 * `active` means the shader is currently running on that still rather than on
 * the live camera; the ring marks it so the viewfinder being frozen never
 * looks like a stall. `loading` covers the second or so a large original takes
 * to decode and straighten, so a slow pick never looks like a missed tap.
 */
export default function RollButton({ onPress, uri, active, busy, loading }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy || loading}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityState={{ busy: Boolean(loading) }}
      accessibilityLabel={
        active ? 'Pick a different photo from the camera roll' : 'Apply the effect to a photo from the camera roll'
      }
      testID="roll-button"
    >
      <Glass radius={SIZE / 2} style={[styles.ring, active && styles.ringActive]}>
        {uri ? (
          <Image source={{ uri }} style={[styles.thumb, loading && styles.dimmed]} resizeMode="cover" />
        ) : (
          <Text style={[styles.glyph, loading && styles.dimmed]}>❏</Text>
        )}
        {loading ? (
          <View style={styles.spinner} pointerEvents="none">
            <ActivityIndicator color="#fff" />
          </View>
        ) : null}
      </Glass>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  ring: {
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.95,
  },
  ringActive: { borderWidth: 2, borderColor: '#fff' },
  thumb: { width: SIZE - 8, height: SIZE - 8, borderRadius: (SIZE - 8) / 2 },
  glyph: { color: '#fff', fontSize: 19, lineHeight: 23, opacity: 0.85 },
  dimmed: { opacity: 0.35 },
  spinner: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
})
