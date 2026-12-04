import { useEffect, useState } from 'react'
import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native'
import Animated, { FadeInDown, FadeOutDown, ReduceMotion, useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import Glass from './Glass.jsx'
import TuningSlider, { TuningChoice, TuningToggle, LABEL_W, VALUE_W, LABEL_GAP } from './TuningSlider.jsx'
import { TUNING, TUNING_CONTROLS } from '../config.js'

// The control panel: live sliders for the shelf, the paper and the motion. The top-right
// button opens it at the bottom of the screen, so the card in focus stays in view. Values
// apply instantly; Reset restores the defaults. Closing the panel logs the current values to
// the Metro terminal, ready to paste back as the new defaults. (From discovery-native.)
export const SECTIONS = [...new Set(TUNING_CONTROLS.map((c) => c.section))]
const RADIUS = 26
const enter = FadeInDown.duration(220).reduceMotion(ReduceMotion.Never)
const exit = FadeOutDown.duration(160).reduceMotion(ReduceMotion.Never)

export default function TuningPanel({ tuning, open, shown, onToggle, section, onSection, theme, onTheme, devPeek }) {
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const lift = 0
  const panelW = Math.min(width - 24, 400)
  const sliderW = panelW - 40 - LABEL_W - VALUE_W - 2 * LABEL_GAP
  // the button steps out of the way while a letter is open
  const away = useAnimatedStyle(() => ({ opacity: shown ? 1 : 1 - Math.min(1, Math.max(0, open.get() * 2)) }))
  // while a slider's held, the panel fades but for that row: the whole screen shows what it does
  const peek = useSharedValue(0)
  const activeKey = useSharedValue('')
  const [peeking, setPeeking] = useState(false)
  const faded = useAnimatedStyle(() => ({ opacity: 1 - peek.get() }))
  // (dev: ?panel&peek holds the panel as it is with Each side held)
  useEffect(() => {
    if (!devPeek || !shown) return
    activeKey.set('visible')
    peek.set(1)
    setPeeking(true)
  }, [devPeek, shown, activeKey, peek])

  const toggle = () => {
    if (shown) console.log('[tuning]', JSON.stringify(tuning.get()))
    onToggle()
  }

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.layer, away]}>
      <Pressable
        onPress={toggle}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={shown ? 'Close the control panel' : 'Open the control panel'}
        style={({ pressed }) => [styles.button, { top: insets.top - 4 }, pressed && styles.pressed]}
      >
        <Glass radius={18} />
        <Ionicons name={shown ? 'close' : 'options-outline'} size={17} color="#fff" />
      </Pressable>

      {shown && (
        // a tap anywhere outside the panel closes it
        <Pressable style={StyleSheet.absoluteFill} onPress={toggle} accessibilityLabel="Close the control panel" />
      )}
      {shown && (
        <Animated.View entering={enter} exiting={exit} style={[styles.panel, { width: panelW, bottom: insets.bottom + 10 + lift }]}>
          <Glass radius={RADIUS} hidden={peeking} />
          <Animated.View style={[styles.top, faded]}>
            <View style={styles.tabs}>
              {SECTIONS.map((s) => (
                <Pressable
                  key={s}
                  onPress={() => onSection(s)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: s === section }}
                  style={[styles.tab, s === section && styles.tabOn]}
                >
                  <Text style={[styles.tabText, s === section && styles.tabTextOn]}>{s}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.actions}>
              {onTheme && (
                <Pressable onPress={onTheme} hitSlop={8} accessibilityRole="button" accessibilityLabel={theme === 'light' ? 'Dark ground' : 'Light ground'} style={styles.themeButton}>
                  <Ionicons name={theme === 'light' ? 'moon-outline' : 'sunny-outline'} size={16} color="rgba(255,255,255,0.8)" />
                  <Text style={styles.reset}>{theme === 'light' ? 'Dark' : 'Light'}</Text>
                </Pressable>
              )}
              <Pressable onPress={() => tuning.set({ ...TUNING })} hitSlop={8} accessibilityRole="button">
                <Text style={styles.reset}>Reset</Text>
              </Pressable>
              <Pressable onPress={toggle} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close the control panel" style={styles.close}>
                <Ionicons name="close" size={18} color="rgba(255,255,255,0.9)" />
              </Pressable>
            </View>
          </Animated.View>
          {TUNING_CONTROLS.filter((c) => c.section === section).map((c) =>
            c.type === 'toggle' ? (
              <TuningToggle key={c.key} tuning={tuning} control={c} />
            ) : c.type === 'choice' ? (
              <TuningChoice key={c.key} tuning={tuning} control={c} />
            ) : (
              <TuningSlider key={c.key} tuning={tuning} control={c} width={sliderW} peek={peek} activeKey={activeKey} onPeek={setPeeking} />
            ),
          )}
        </Animated.View>
      )}
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  close: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.14)' },
  themeButton: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  layer: { pointerEvents: 'box-none' },
  button: {
    position: 'absolute',
    right: 12, // (the category dial has the foot of the screen)
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6, transform: [{ scale: 0.94 }] },
  panel: { position: 'absolute', alignSelf: 'center', borderRadius: RADIUS, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 12 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  tabs: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 16, padding: 3 },
  tab: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 13 },
  tabOn: { backgroundColor: 'rgba(255,255,255,0.18)' },
  tabText: { color: 'rgba(235,235,245,0.6)', fontSize: 13, fontWeight: '600' },
  tabTextOn: { color: '#fff' },
  reset: { color: 'rgba(235,235,245,0.6)', fontSize: 13, fontWeight: '600' },
})
