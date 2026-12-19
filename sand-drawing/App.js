import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider, initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context'
import SandView from './src/components/SandView'
import TuningPanel from './src/components/TuningPanel'
import Diagnostics from './src/components/Diagnostics'
import BeachButtons from './src/components/BeachButtons'
import { DEV, PARAMS, PRESETS } from './src/config'
import { createParams } from './src/lib/params'
import { readDevLinks } from './src/lib/devlinks'
import { sendFrame } from './src/lib/sendFrame'
import { savePhoto } from './src/lib/savePhoto'
import { useTilt } from './src/hooks/useTilt'
import { DEMO_BRUSH, sunDrawing } from './src/demo'

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <Beach />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

function Beach() {
  const params = useMemo(() => createParams(PARAMS), [])
  const engineRef = useRef(null)
  const insets = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const [stats, setStats] = useState(null)
  const [links, setLinks] = useState(null)
  const [engineReady, setEngineReady] = useState(false)
  const [stickHeld, setStickHeld] = useState(false)

  useTilt(engineRef)
  useEffect(() => {
    readDevLinks().then(setLinks)
  }, [])

  const drawDemo = useCallback(() => {
    if (engineRef.current) engineRef.current.drawStrokes(sunDrawing(width, height), DEMO_BRUSH)
  }, [width, height])

  // dev links apply once, when both the engine and the launch URL are known
  const applied = useRef(false)
  useEffect(() => {
    if (!engineReady || !links || applied.current) return
    applied.current = true
    const preset = links.preset && PRESETS.find((p) => p.id === links.preset)
    if (preset) params.apply(preset.values)
    if (links.p && typeof links.p === 'object') for (const [k, v] of Object.entries(links.p)) params.set(k, v)
    if (links.stats) params.set('stats', 1)
    if (links.demo) drawDemo()
    if (links.wave !== undefined) engineRef.current.freezeWave(Number(links.wave) || 0)
    if (links.slowmo) engineRef.current.slowmo = Math.min(1, Math.max(0.02, Number(links.slowmo) || 1))
    if (links.stick === 'held') engineRef.current.stickPickUp()
    if (links.save) {
      const engine = engineRef.current
      const when = setInterval(() => {
        if (engine.frameCount < 3) return
        clearInterval(when)
        savePhoto(engine)
          .then((r) => console.log('[sand] saved photo ' + JSON.stringify(r)))
          .catch((e) => console.log('[sand] save failed: ' + (e && e.message ? e.message : e)))
      }, 500)
    }
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.__sand = { engine: engineRef.current, params }
  }, [engineReady, links, params, drawDemo])

  const onSendFrame = useCallback(async () => {
    const engine = engineRef.current
    if (!engine) throw new Error('engine not ready')
    const capture = await engine.capture()
    return sendFrame(capture, `frame-${Date.now()}`)
  }, [])

  return (
    <View style={[styles.root, { backgroundColor: DEV.backdrop }]}>
      <StatusBar style="light" />
      <SandView
        params={params}
        engineRef={engineRef}
        insetTop={insets.top}
        onStats={setStats}
        onReady={() => setEngineReady(true)}
        onStick={setStickHeld}
      />
      <BeachButtons engineRef={engineRef} stickHeld={stickHeld} />
      <Diagnostics stats={stats} params={params} />
      <TuningPanel
        params={params}
        engineRef={engineRef}
        initialOpen={!!(links && links.panel)}
        initialTab={(links && links.tab) || 'Sand'}
        onDemo={drawDemo}
        onSendFrame={DEV.sendFrame ? onSendFrame : null}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
})
