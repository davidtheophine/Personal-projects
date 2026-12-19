import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

// What the GPU said at startup and how fast frames are going. Shader or framebuffer errors always
// show here (instead of a silent black canvas); the rest only with the Stats toggle on.
export default function Diagnostics({ stats, params }) {
  const insets = useSafeAreaInsets()
  const [show, setShow] = useState(params.values.stats > 0)
  useEffect(() => params.subscribe(() => setShow(params.values.stats > 0)), [params])
  if (!stats) return null
  const errors = stats.errors || []
  if (!show && errors.length === 0) return null
  const p = stats.probe || {}
  return (
    <View pointerEvents={errors.length ? 'auto' : 'none'} style={[styles.box, { top: insets.top + 6 }, errors.length && styles.errorBox]}>
      {show && (
        <Text style={styles.line}>
          {`${stats.fps.toFixed(0)} fps · js ${stats.cpuMs} ms · ${stats.rt ? stats.rt.join('×') : '-'}\n`}
          {`${p.renderer || '?'}\n16F ${p.f16 ? 'ok' : 'NO'} · blend ${p.blendOk ? 'ok' : JSON.stringify(p.blend)} · highp ${p.highp} / mediump ${p.mediump}`}
        </Text>
      )}
      {errors.length > 0 && (
        <ScrollView style={{ maxHeight: 320 }}>
          {errors.map((e, i) => (
            <Text key={i} style={styles.error}>
              {e}
            </Text>
          ))}
        </ScrollView>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  box: {
    position: 'absolute',
    right: 10,
    left: 110,
    padding: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  errorBox: { left: 10, backgroundColor: 'rgba(60,0,0,0.85)' },
  line: { color: '#fff', fontSize: 10, fontFamily: 'Courier', lineHeight: 13 },
  error: { color: '#ffb4a8', fontSize: 10, fontFamily: 'Courier', marginTop: 4 },
})
