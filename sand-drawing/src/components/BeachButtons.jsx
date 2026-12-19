import { useEffect, useRef, useState } from 'react'
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { savePhoto } from '../lib/savePhoto'
import { hapticPlayer } from '../lib/haptics'

// The on-beach buttons. Bottom right: save the beach as it looks right now to Photos (a download
// on the web), with a shutter flash. Bottom centre, only while you hold the stick: put it down.
export default function BeachButtons({ engineRef, stickHeld }) {
  const insets = useSafeAreaInsets()
  const flash = useRef(new Animated.Value(0)).current
  const toast = useRef(new Animated.Value(0)).current
  const pill = useRef(new Animated.Value(0)).current
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    Animated.spring(pill, { toValue: stickHeld ? 1 : 0, useNativeDriver: true, speed: 18, bounciness: 6 }).start()
  }, [stickHeld, pill])

  const say = (msg) => {
    setNote(msg)
    toast.stopAnimation()
    toast.setValue(1)
    Animated.timing(toast, { toValue: 0, duration: 500, delay: 1500, useNativeDriver: true }).start()
  }

  const save = async () => {
    const engine = engineRef.current
    if (busy || !engine) return
    setBusy(true)
    // the shutter: the frame is read from the GL target, so the flash isn't in the photo
    flash.setValue(0.75)
    Animated.timing(flash, { toValue: 0, duration: 420, useNativeDriver: true }).start()
    hapticPlayer.impact('light')
    try {
      await savePhoto(engine)
      hapticPlayer.success()
      say('Saved to Photos')
    } catch (e) {
      say(String(e && e.message ? e.message : e))
    } finally {
      setBusy(false)
    }
  }

  const putDown = () => {
    const engine = engineRef.current
    if (engine) engine.stickPutDown()
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.flash, { opacity: flash }]} />
      <Animated.View
        pointerEvents="none"
        style={[styles.toast, { bottom: insets.bottom + 68, opacity: toast, transform: [{ translateY: toast.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }] }]}
      >
        <Text style={styles.toastText}>{note}</Text>
      </Animated.View>
      <Animated.View
        pointerEvents={stickHeld ? 'auto' : 'none'}
        style={[styles.pillWrap, { bottom: insets.bottom + 14, opacity: pill, transform: [{ scale: pill.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }]}
      >
        <Pressable
          onPress={putDown}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Put the stick down"
          style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
        >
          <Ionicons name="hand-left-outline" size={16} color="#fff" />
          <Text style={styles.pillText}>Put down</Text>
        </Pressable>
      </Animated.View>
      <Pressable
        onPress={save}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Save to Photos"
        style={({ pressed }) => [styles.fab, { bottom: insets.bottom + 14 }, (pressed || busy) && styles.pressed]}
      >
        <Ionicons name="download-outline" size={20} color="#fff" />
      </Pressable>
    </View>
  )
}

const GLASS = 'rgba(28,20,13,0.82)'

const styles = StyleSheet.create({
  flash: { backgroundColor: '#fff' },
  fab: {
    position: 'absolute',
    right: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: GLASS,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6, transform: [{ scale: 0.95 }] },
  pillWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: GLASS,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  pillText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  toast: { position: 'absolute', right: 16, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14, backgroundColor: GLASS },
  toastText: { color: 'rgba(255,248,238,0.95)', fontSize: 13, fontWeight: '600' },
})
