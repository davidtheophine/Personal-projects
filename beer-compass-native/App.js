// Beer Compass — the bottle points at the nearest bar; press it to pick a different one.
//
// The 3D scene lives in src/scene/ and is shared verbatim with the web lab next door
// (../beer-compass). See AGENTS.md before changing versions or reaching for drei.
import { useCallback, useMemo, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import {
  SafeAreaProvider,
  initialWindowMetrics,
  useSafeAreaInsets,
} from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import * as Haptics from 'expo-haptics'
import { Canvas } from '@react-three/fiber/native'

import Needle from './src/scene/Needle.jsx'
import Submerged from './src/scene/Submerged.jsx'
import { CAMERA } from './src/scene/config.js'
import { bearing } from './src/lib/geo.js'
import { useHeading } from './src/hooks/useHeading.js'
import { useDeviceUp } from './src/hooks/useDeviceUp.js'
import { useNearbyBars } from './src/hooks/useNearbyBars.js'
import { useBottleTextures } from './src/assets.js'
import CompassHUD from './src/components/CompassHUD.jsx'
import BarCarousel from './src/components/BarCarousel.jsx'

// Flip to true to skip GPS and the network and run off the bundled Toronto list — which is
// what you want on a simulator, or demoing somewhere with no signal.
const DEMO_MODE = false

// Apple's `.snappy`: a hair of overshoot on the way in, none on the way out. A dive into a
// bottle that bounces at the bottom feels like a bug.
const OPEN_SPRING = { duration: 520, dampingRatio: 0.86 }
const CLOSE_SPRING = { duration: 460, dampingRatio: 1.0 }

function Stage() {
  const insets = useSafeAreaInsets()
  const reduceMotion = useReducedMotion()

  const { headingRef, status: headingStatus, accuracy } = useHeading()
  const upRef = useDeviceUp()
  const { originRef, bars } = useNearbyBars(DEMO_MODE)
  const textures = useBottleTextures()

  const [targetId, setTargetId] = useState(null)
  const [open, setOpen] = useState(false)
  const [gl2, setGl2] = useState(null)

  const target = useMemo(
    () => bars.find((b) => b.id === targetId) ?? bars[0] ?? null,
    [bars, targetId],
  )

  // The render loop runs on the JS thread and must not depend on React's render timing, so
  // it reads the current target through a ref.
  const targetRef = useRef(null)
  targetRef.current = target

  const zoom = useSharedValue(0)

  // DIAGNOSTIC (remove once the needle is confirmed turning): log roughly once a second so
  // the Metro console shows whether headings are actually arriving.
  const lastLog = useRef(0)

  const getTargetAngle = useCallback(() => {
    const origin = originRef.current
    const bar = targetRef.current
    if (!origin || !bar) return NaN
    const brg = bearing(origin, bar)
    const heading = headingRef.current

    const now = Date.now()
    if (now - lastLog.current > 1000) {
      lastLog.current = now
      console.log(
        `[compass] heading=${heading === null ? 'NULL' : heading.toFixed(1)} bearing=${brg.toFixed(1)} -> needle=${(brg - (heading ?? 0)).toFixed(1)}`,
      )
    }

    // Screen-up is whichever way the phone is facing, so subtract the heading: the bottle
    // stays pointing at the bar while the world turns underneath it.
    return brg - (heading ?? 0)
  }, [originRef, headingRef])

  const getUp = useCallback(() => upRef.current, [upRef])
  const getZoom = useCallback(() => zoom.value, [zoom])

  const setOpenState = useCallback(
    (next) => {
      setOpen(next)
      if (reduceMotion) {
        zoom.value = withTiming(next ? 1 : 0, { duration: 180 })
      } else {
        zoom.value = withSpring(next ? 1 : 0, next ? OPEN_SPRING : CLOSE_SPRING)
      }
    },
    [reduceMotion, zoom],
  )

  const pick = useCallback(
    (bar) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
      setTargetId(bar.id)
      setOpenState(false)
    },
    [setOpenState],
  )

  const hudStyle = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, zoom.value * 2.2) }))
  const cardsStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, (zoom.value - 0.55) / 0.45),
  }))

  return (
    <View style={styles.stage}>
      <Canvas
        style={styles.canvas}
        camera={{ fov: CAMERA.fov, position: [0, 0, 8] }}
        onCreated={({ gl }) => {
          // plain black behind the bottle, by request
          gl.setClearColor('#000000')
          // Do NOT call gl.setPixelRatio here. expo-gl hands three a drawing buffer that
          // already exists at the device's scale and can't be resized; changing the pixel
          // ratio afterwards only rescales three's viewport, so it renders into a fraction
          // of the buffer (2/3 of each axis on a 3x screen) and the scene ends up in a box
          // in the corner. If the liquid shader ever needs to cost less, cut the raymarch
          // steps in config.js instead.
          const ctx = gl.getContext()
          setGl2(ctx ? Boolean(ctx.supportsWebGL2) : null)
        }}
      >
        <ambientLight intensity={0.5} />
        <directionalLight position={[-3, 5, 3]} intensity={2.3} />
        <directionalLight position={[4, 1, -2]} intensity={0.65} color="#ffd9a0" />
        <Needle
          getTargetAngle={getTargetAngle}
          getUp={getUp}
          getZoom={getZoom}
          bar={target}
          textures={textures}
        />
        <Submerged progress={getZoom} />
      </Canvas>

      {/* Behind the cards: tap anywhere to dive in, or to come back out. */}
      <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpenState(!open)} />

      <Animated.View style={[StyleSheet.absoluteFill, hudStyle]} pointerEvents="none">
        <CompassHUD
          target={target}
          headingStatus={headingStatus}
          accuracy={accuracy}
          topInset={insets.top}
        />
      </Animated.View>

      {open && bars.length > 0 ? (
        <Animated.View style={[styles.cards, cardsStyle]}>
          <BarCarousel
            bars={bars}
            targetId={target?.id}
            onPick={pick}
            bottomInset={insets.bottom}
          />
        </Animated.View>
      ) : null}

      {gl2 === false ? (
        <Text style={[styles.gl, { top: insets.top + 4 }]}>WebGL1 fallback</Text>
      ) : null}
    </View>
  )
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <StatusBar style="light" />
        <Stage />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  stage: { flex: 1, backgroundColor: '#000' },
  canvas: { flex: 1 },
  cards: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  gl: { position: 'absolute', right: 10, color: 'rgba(255,180,120,0.5)', fontSize: 10 },
})
