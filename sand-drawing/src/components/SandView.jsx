import { useCallback, useEffect, useRef } from 'react'
import { PixelRatio, Platform, StyleSheet, View } from 'react-native'
import { GLView } from 'expo-gl'
import { GestureDetector, useManualGesture } from 'react-native-gesture-handler'
import { SandEngine } from '../engine/SandEngine'
import { createGestureRouter } from '../lib/gestures'
import { attachWebInput } from '../lib/webInput'
import { createDrawHaptics } from '../lib/drawHaptics'
import { createWaterHaptics } from '../lib/waterHaptics'
import { createFizz } from '../lib/fizz'
import { hapticPlayer } from '../lib/haptics'
import { GESTURE, SEA } from '../config'

// Stable object: expo-gl's web GLView recreates the context whenever this prop changes identity.
const WEB_CONTEXT = {
  alpha: false,
  antialias: false,
  depth: false,
  stencil: false,
  premultipliedAlpha: false,
  powerPreference: 'high-performance',
}

const now = () => performance.now() / 1000

// The sand: one GL view, one manual gesture. Touches go through the gesture router (draw / pull
// the sea / two-finger wash / the stick); the engine renders on the JS thread with
// requestAnimationFrame, and after each frame the haptics read where the water is.
export default function SandView({ params, engineRef, insetTop, onStats, onTouch, onReady, onStick }) {
  const routerRef = useRef(null)
  if (!routerRef.current) {
    routerRef.current = createGestureRouter({
      bandTop: insetTop,
      bandBottom: insetTop + SEA.bandHeight,
      holdMs: GESTURE.holdMs,
      twoFingerDistance: GESTURE.twoFingerDistance,
      hitStick: (x, y) => !!engineRef.current && engineRef.current.stickHit(x, y),
    })
  }
  const rafRef = useRef(0)
  const hapticsRef = useRef(null)
  if (!hapticsRef.current) {
    hapticsRef.current = {
      draw: createDrawHaptics(hapticPlayer),
      water: createWaterHaptics(hapticPlayer),
      slide: createFizz(hapticPlayer), // the stick sliding over the sand
      lastDrag: null,
      held: false,
    }
  }
  const cbRef = useRef({ onStats, onTouch, onReady, onStick })
  cbRef.current = { onStats, onTouch, onReady, onStick }

  useEffect(() => {
    routerRef.current.configure({ bandTop: insetTop, bandBottom: insetTop + SEA.bandHeight })
    if (engineRef.current) engineRef.current.setLayout({ insetTop })
  }, [insetTop, engineRef])

  const pump = useCallback(() => {
    const e = engineRef.current
    const actions = routerRef.current.drain()
    if (!e) return
    const h = hapticsRef.current
    const feel = params.values.drawHaptics > 0
    for (const a of actions) {
      if (a.type === 'touchDown') e.touchDown(a.x, a.y)
      else if (a.type === 'touchRelease') e.touchRelease()
      else if (a.type === 'strokeBegin') {
        e.strokeBegin(a.x, a.y, a.t)
        h.draw.begin(a.x, a.y, a.t, feel, e.stickStroke)
      } else if (a.type === 'strokeMove') {
        e.strokeMove(a.x, a.y, a.t)
        h.draw.move(a.x, a.y, a.t, feel)
      } else if (a.type === 'strokeEnd') {
        e.strokeEnd(a.t)
        h.draw.end()
      }
      else if (a.type === 'pullStart') e.pullStart(a.x, a.y)
      else if (a.type === 'pullMove') e.pullMove(a.x, a.y)
      else if (a.type === 'pullEnd') e.pullEnd(a.vy)
      else if (a.type === 'wave') e.triggerWave()
      else if (a.type === 'stickTap') e.stickPickUp()
      else if (a.type === 'stickDragStart') {
        if (e.stickDragStart(a.x, a.y) && feel) hapticPlayer.impact('soft')
        h.lastDrag = [a.x, a.y]
      } else if (a.type === 'stickDragMove') {
        e.stickDragMove(a.x, a.y)
        // wood scraping over sand: a sparser fizz than drawing
        if (h.lastDrag && feel) h.slide.maybe(a.t, Math.hypot(a.x - h.lastDrag[0], a.y - h.lastDrag[1]) / 11)
        h.lastDrag = [a.x, a.y]
      } else if (a.type === 'stickDragEnd') {
        e.stickDragEnd()
        h.lastDrag = null
      }
    }
    // a resting finger that keeps sinking pulses now and then
    const s = e.strokes.active
    if (s && e.time - s.stillSince > 0.12) h.draw.sink(s.pressDepth, feel)
  }, [engineRef, params])

  // after each frame: the stick's pick-up and landing, and the water, felt
  const afterFrame = useCallback(
    (e) => {
      const h = hapticsRef.current
      const p = params.values
      for (const ev of e.drainStickEvents()) {
        if (p.drawHaptics <= 0) continue
        if (ev === 'lifted') hapticPlayer.impact('light')
        else if (ev === 'landed') {
          // a light piece of wood hitting sand: a soft knock and a little clatter
          hapticPlayer.impact('soft')
          setTimeout(() => hapticPlayer.tick(), 75)
        }
      }
      const dp = e.drawPoint
      h.water.update(now(), e.wave, dp ? dp.y : null, p.waterHaptics > 0)
      if (e.stickHeld !== h.held) {
        h.held = e.stickHeld
        if (cbRef.current.onStick) cbRef.current.onStick(h.held)
      }
    },
    [params],
  )

  const onContextCreate = useCallback(
    (gl) => {
      if (engineRef.current) engineRef.current.dispose()
      const engine = new SandEngine(gl, {
        pixelRatio: PixelRatio.get(),
        native: Platform.OS !== 'web',
        params,
        onStats: (s) => cbRef.current.onStats && cbRef.current.onStats(s),
      })
      engine.setLayout({ insetTop })
      engineRef.current = engine
      if (cbRef.current.onReady) cbRef.current.onReady(engine)
      const loop = () => {
        if (engine.disposed) return
        try {
          routerRef.current.tick(now())
          pump()
          engine.frame(performance.now())
          afterFrame(engine)
        } catch (err) {
          // surface it on screen (Diagnostics) and in Metro instead of silently stopping
          const msg = `frame threw: ${err && err.message ? err.message : err}`
          if (!engine.errors.includes(msg)) {
            engine.errors.push(msg)
            console.error('[sand] ' + msg + (err && err.stack ? '\n' + err.stack : ''))
          }
          engine.reportStats(1 / 60, Date.now())
        }
        rafRef.current = requestAnimationFrame(loop)
      }
      cancelAnimationFrame(rafRef.current)
      rafRef.current = requestAnimationFrame(loop)
    },
    // the engine reads params/insets live; recreating it would lose the drawing
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  // web: trackpad swipe and keyboard shortcuts; native: no-op
  useEffect(() => attachWebInput(() => engineRef.current), [engineRef])

  // stop the loop on unmount (and on Fast Refresh, which remounts)
  useEffect(
    () => () => {
      cancelAnimationFrame(rafRef.current)
      if (engineRef.current) engineRef.current.dispose()
      engineRef.current = null
    },
    [engineRef],
  )

  const gesture = useManualGesture({
    runOnJS: true,
    disableReanimated: true,
    onTouchesDown: (e) => {
      const t = now()
      for (const c of e.changedTouches) routerRef.current.down(c.id, c.x, c.y, t)
      if (cbRef.current.onTouch) cbRef.current.onTouch()
    },
    onTouchesMove: (e) => {
      const t = now()
      for (const c of e.changedTouches) routerRef.current.move(c.id, c.x, c.y, t)
    },
    onTouchesUp: (e) => {
      const t = now()
      for (const c of e.changedTouches) routerRef.current.up(c.id, t)
    },
    onTouchesCancel: (e) => {
      const t = now()
      for (const c of e.changedTouches) routerRef.current.cancel(c.id, t)
    },
  })

  return (
    <GestureDetector gesture={gesture}>
      <View style={StyleSheet.absoluteFill} collapsable={false}>
        <GLView
          style={StyleSheet.absoluteFill}
          msaaSamples={0}
          webglContextAttributes={WEB_CONTEXT}
          onContextCreate={onContextCreate}
        />
      </View>
    </GestureDetector>
  )
}
