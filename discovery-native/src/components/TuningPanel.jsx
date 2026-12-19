import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native'
import Animated, { FadeInDown, FadeOutDown, ReduceMotion, useAnimatedStyle } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import Glass from './Glass.jsx'
import TuningSlider, { TuningChoice, TuningToggle, LABEL_W, VALUE_W, LABEL_GAP } from './TuningSlider.jsx'
import { FAB, TUNING, TUNING_CONTROLS } from '../config.js'

// The control panel: live sliders for the grid's look and for the grow into the player.
// The top-left button opens it at the bottom of the screen (so the cover in focus stays in
// view). Values apply instantly; Reset restores the defaults. Closing the panel logs the
// current values to the Metro terminal, ready to paste back as the new defaults. On the FAB
// tab the panel sits above the pill, which stays up so you can see what you're tuning.
export const SECTIONS = [...new Set(TUNING_CONTROLS.map((c) => c.section))]
const RADIUS = 26
const enter = FadeInDown.duration(220).reduceMotion(ReduceMotion.Never)
const exit = FadeOutDown.duration(160).reduceMotion(ReduceMotion.Never)

export default function TuningPanel({ tuning, open, shown, onToggle, section, onSection }) {
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const lift = section === 'FAB' ? FAB.bottomGap + FAB.height : 0
  const panelW = Math.min(width - 24, 400)
  const sliderW = panelW - 40 - LABEL_W - VALUE_W - 2 * LABEL_GAP
  // out of the way while the player is up
  const away = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, Math.max(0, open.get() * 2)) }))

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
        style={({ pressed }) => [styles.button, { top: insets.top + 4 }, pressed && styles.pressed]}
      >
        <Glass radius={22} />
        <Ionicons name={shown ? 'close' : 'options-outline'} size={20} color="#fff" />
      </Pressable>

      {shown && (
        <Animated.View entering={enter} exiting={exit} style={[styles.panel, { width: panelW, bottom: insets.bottom + 10 + lift }]}>
          <Glass radius={RADIUS} />
          <View style={styles.top}>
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
            <Pressable onPress={() => tuning.set({ ...TUNING })} hitSlop={8} accessibilityRole="button">
              <Text style={styles.reset}>Reset</Text>
            </Pressable>
          </View>
          {TUNING_CONTROLS.filter((c) => c.section === section).map((c) =>
            c.type === 'toggle' ? (
              <TuningToggle key={c.key} tuning={tuning} control={c} />
            ) : c.type === 'choice' ? (
              <TuningChoice key={c.key} tuning={tuning} control={c} />
            ) : (
              <TuningSlider key={c.key} tuning={tuning} control={c} width={sliderW} />
            ),
          )}
        </Animated.View>
      )}
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  layer: { pointerEvents: 'box-none' },
  button: {
    position: 'absolute',
    left: 14,
    width: 44,
    height: 44,
    borderRadius: 22,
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
