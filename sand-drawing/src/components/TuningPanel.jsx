import { useEffect, useState } from 'react'
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import TuningSlider, { TuningToggle, LABEL_W, VALUE_W, LABEL_GAP } from './TuningSlider'
import { CONTROLS, PRESETS, SECTIONS } from '../config'

// The control panel: presets, a tab per part of the look, and a few actions. The bottom-left
// button opens it; closing it logs the values that differ from the defaults to Metro, ready to
// paste into config.js.
export default function TuningPanel({ params, engineRef, initialOpen = false, initialTab = 'Sand', onDemo, onSendFrame }) {
  const insets = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const [open, setOpen] = useState(initialOpen)
  const [section, setSection] = useState(SECTIONS.includes(initialTab) ? initialTab : 'Sand')
  const [preset, setPreset] = useState('yours')
  const [note, setNote] = useState(null)

  useEffect(() => setOpen(initialOpen), [initialOpen])
  useEffect(() => {
    if (SECTIONS.includes(initialTab)) setSection(initialTab)
  }, [initialTab])

  const panelW = Math.min(width - 20, 420)
  const sliderW = panelW - 32 - LABEL_W - VALUE_W - 2 * LABEL_GAP

  const toggle = () => {
    if (open) console.log('[sand-params] ' + JSON.stringify(params.diff()))
    setOpen(!open)
  }
  const choosePreset = (p) => {
    setPreset(p.id)
    params.apply(p.values)
  }
  const flash = (msg) => {
    setNote(msg)
    setTimeout(() => setNote(null), 2200)
  }
  const engine = () => engineRef.current

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Pressable
        onPress={toggle}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={open ? 'Close the controls' : 'Open the controls'}
        style={({ pressed }) => [styles.fab, { bottom: insets.bottom + 14 }, pressed && styles.pressed]}
      >
        <Ionicons name={open ? 'close' : 'options-outline'} size={20} color="#fff" />
      </Pressable>

      {open && (
        <View
          style={[styles.panel, { width: panelW, bottom: insets.bottom + 66, maxHeight: height * 0.55 }]}
          {...(Platform.OS === 'web' ? { dataSet: { panel: 'true' } } : null)}
        >
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {PRESETS.map((p) => (
              <Pressable key={p.id} onPress={() => choosePreset(p)} style={[styles.chip, preset === p.id && styles.chipOn]}>
                <Text style={[styles.chipText, preset === p.id && styles.chipTextOn]}>{p.label}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
            {SECTIONS.map((s) => (
              <Pressable
                key={s}
                onPress={() => setSection(s)}
                accessibilityRole="tab"
                accessibilityState={{ selected: s === section }}
                style={[styles.tab, s === section && styles.tabOn]}
              >
                <Text style={[styles.tabText, s === section && styles.tabTextOn]}>{s}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 4 }}>
            {CONTROLS.filter((c) => c.section === section).map((c) =>
              c.type === 'toggle' ? (
                <TuningToggle key={c.key} params={params} control={c} />
              ) : (
                <TuningSlider key={c.key} params={params} control={c} width={sliderW} />
              ),
            )}
          </ScrollView>

          <View style={styles.actions}>
            <Action icon="water-outline" label="Wave" onPress={() => engine() && engine().triggerWave(0)} />
            <Action icon="brush-outline" label="Demo" onPress={() => onDemo && onDemo()} />
            <Action icon="refresh-outline" label="Clear" onPress={() => engine() && engine().clear()} />
            <Action
              icon="arrow-undo-outline"
              label="Reset"
              onPress={() => {
                setPreset('yours')
                params.reset()
              }}
            />
            {onSendFrame && (
              <Action
                icon="camera-outline"
                label="Send"
                onPress={async () => {
                  try {
                    const url = await onSendFrame()
                    flash(`Sent to ${url}`)
                  } catch (e) {
                    flash(String(e.message || e))
                  }
                }}
              />
            )}
          </View>
          {note && <Text style={styles.note}>{note}</Text>}
        </View>
      )}
    </View>
  )
}

function Action({ icon, label, onPress }) {
  return (
    <Pressable onPress={onPress} hitSlop={6} style={({ pressed }) => [styles.action, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={icon} size={18} color="#fff" />
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  )
}

const GLASS = 'rgba(28,20,13,0.82)'

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    left: 16,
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
  panel: {
    position: 'absolute',
    alignSelf: 'center',
    borderRadius: 24,
    backgroundColor: GLASS,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  chips: { gap: 6, paddingBottom: 8 },
  chip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.08)' },
  chipOn: { backgroundColor: '#e9b872' },
  chipText: { color: 'rgba(255,240,225,0.75)', fontSize: 12, fontWeight: '600' },
  chipTextOn: { color: '#2a1a0c' },
  tabs: { gap: 2, padding: 3, backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 14 },
  tab: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 11 },
  tabOn: { backgroundColor: 'rgba(255,255,255,0.18)' },
  tabText: { color: 'rgba(255,240,225,0.6)', fontSize: 13, fontWeight: '600' },
  tabTextOn: { color: '#fff' },
  body: { marginTop: 6 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.15)' },
  action: { alignItems: 'center', gap: 2, paddingHorizontal: 6 },
  actionText: { color: 'rgba(255,240,225,0.8)', fontSize: 11, fontWeight: '600' },
  note: { color: 'rgba(255,240,225,0.7)', fontSize: 11, marginTop: 6, textAlign: 'center' },
})
