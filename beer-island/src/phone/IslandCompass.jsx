// @refresh reset
// (Fast Refresh remounts this component on an edit, so the GLView makes a new context and a new
// engine; without it an edit left a disposed engine on a live GLView.)
import { memo, useCallback, useEffect, useRef } from 'react'
import { AppState, PixelRatio, Platform, StyleSheet } from 'react-native'
import { GLView } from 'expo-gl'
import * as Haptics from 'expo-haptics'
import { glRect } from './islandGeometry'
import { FRAME_MIN_MS, FRAME_CALM_MS, PAGER, TICK_MIN_MS } from './config'

// The bottle's GL view: ONE GLView, mounted once at glRect() and never moved, resized or
// unmounted (expo-gl destroys its context if iOS reorders it, so there is no zIndex anywhere
// around it). The island's animated clip reveals it. A requestAnimationFrame loop on the JS
// thread steps and draws the engine; it pauses whenever the island isn't open and whenever the
// app isn't active.
//
// The engine (src/engine/BottleEngine.js) is someone else's module: it is required in a try so
// that a missing or broken engine leaves a quiet black square instead of a crash. Metro treats a
// require inside try/catch as optional (Expo enables allowOptionalDependencies).
let BottleEngine = null
try {
  BottleEngine = require('../engine/BottleEngine').BottleEngine
} catch (e) {
  BottleEngine = null
  if (__DEV__) console.warn('[beer] engine unavailable, showing a black placeholder:', e && e.message)
}

// Stable object: expo-gl's web GLView recreates the context whenever this prop changes identity.
const WEB_CONTEXT = { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance' }
const RECT = glRect()
const NATIVE = Platform.OS !== 'web'
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())
// Warming the other pages' bottles (engine.prepare: a fill table, meshes, two shader programs,
// a few hundred ms each on a phone) starts this long after the engine is up, one bottle per
// step, and only while the island is closed or the bottle is calm: never during the spin.
const WARM_AFTER_MS = 1800
const WARM_EVERY_MS = 350

const haptic = {
  last: 0,
  tick() {
    if (!NATIVE) return
    const t = now()
    if (t - this.last < TICK_MIN_MS) return
    this.last = t
    Haptics.selectionAsync().catch(() => {})
  },
  soft() {
    if (NATIVE) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => {})
  },
  success() {
    if (NATIVE) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
  },
  pop() {
    if (NATIVE) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid).catch(() => {})
  },
}
const report = (what, err) => {
  if (__DEV__) console.warn(`[beer] ${what}: ${err && err.message ? err.message : err}`)
}

function clearBlack(gl) {
  try {
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    if (gl.endFrameEXP) gl.endFrameEXP()
  } catch {}
}

// `control` is a ref the parent uses to reach the engine ({ trigger(name), setTextBand(px, k),
// setRenderScale(s), swap(look, dir) }); calls that arrive before the context exists are queued. `nav` is read every frame:
// nav.frame() -> { target: radians clockwise from screen-up, carry: radians the phone turned under the
// bottle since the last frame }, and nav.arrived. `pose` too: { gravity, userAccel,
// rotationRate } in the device frame, or null to leave the engine's last pose. `prepare`: looks
// the parent may swap to later (the pages' bottles), warmed in the background.
// The GL view fills its parent's box at (0, 0): the island puts it in a box at glRect(), which
// can scale as the bottle appears. `onEvent(name)`: the engine's 'filled' and 'land', for the
// intro's choreography.
function IslandCompass({ running, control, nav, pose, look, renderScale, prepare, canWarm = true, onEvent }) {
  const engineRef = useRef(null)
  const sizeRef = useRef(null)
  const rafRef = useRef(0)
  const lastRef = useRef(0)
  const runningRef = useRef(running)
  const activeRef = useRef(AppState.currentState !== 'background' && AppState.currentState !== 'inactive')
  const pendingRef = useRef([])
  const errorRef = useRef(false)
  const scaleRef = useRef(renderScale ?? 1)
  const bandRef = useRef(null) // [px, strength], for an engine made later
  const frameRef = useRef(null) // { span, pivot }: how the bottle sits in the view (the island's shape)
  const lookRef = useRef(null) // the last swapped-in look, for an engine made later
  const prepareRef = useRef(prepare)
  prepareRef.current = prepare
  const warmRef = useRef(0)
  // warming is held while the parent says no (the Control Center is up: the beer tap must answer
  // at once), and skipped on a software GL (the Simulator compiles each bottle on the CPU, ~30 s)
  const canWarmRef = useRef(canWarm)
  canWarmRef.current = canWarm
  const onEventRef = useRef(onEvent)
  onEventRef.current = onEvent
  const softwareRef = useRef(false)

  // the parent's handle: trigger now, or as soon as the engine exists
  if (control) {
    control.current = {
      trigger(name, opts) {
        if (__DEV__) console.log('[beer] engine', name)
        const e = engineRef.current
        if (!e) {
          pendingRef.current.push([name, opts])
          return
        }
        e.trigger(name, opts)
        // the bottle is emptied out of sight: draw it now, so it can't appear full a frame later
        if (name === 'pour') {
          try {
            e.frame(0)
          } catch {}
        }
      },
      setTextBand(px, strength) {
        bandRef.current = [px, strength]
        const e = engineRef.current
        if (e && e.setTextBand) e.setTextBand(px, strength)
      },
      // the island's shape frames the bottle: the card's square, or the circle's (smaller, on
      // its optical centre)
      setFrame(f) {
        frameRef.current = f
        const e = engineRef.current
        if (e && e.setFrame) {
          e.setFrame(f)
          try {
            e.frame(0)
          } catch {}
        }
      },
      setRenderScale(scale) {
        scaleRef.current = scale
        const e = engineRef.current
        if (e) e.setSize(e.width, e.height, scale)
      },
      // A new page's bottle, while its page is out of sight: swap the design (instant once
      // warmed), keep the needle where it is (it then swings to the new bar), give the beer a
      // shove the way the page is moving so it surges as the bottle stops, and draw it now so
      // the page comes in with it. dir: +1 the page came from the right, -1 from the left.
      swap(nextLook, dir = 0) {
        lookRef.current = nextLook
        const e = engineRef.current
        if (!e) return
        try {
          const t0 = now()
          e.setLook(nextLook)
          // a page turn draws the new bottle at once; a reset (dir 0) waits for the next frame
          if (dir) {
            e.nudge([dir * PAGER.push, 0, 0], PAGER.pushS)
            e.frame(0)
          }
          if (__DEV__) console.log(`[beer] swap to ${nextLook.kind} in ${Math.round(now() - t0)} ms`)
        } catch (err) {
          report('swap failed', err)
        }
      },
      get ready() {
        return !!engineRef.current
      },
    }
  }

  // Pacing: Expo Go sets CADisableMinimumFrameDurationOnPhone, so requestAnimationFrame can fire
  // at 120 Hz. The bottle draws at most at 60 fps, and at 30 once it's calm (landed, beer still);
  // the ticks in between are skipped. frame() gets the real time since the last drawn frame.
  const loop = useCallback(() => {
    rafRef.current = 0
    const engine = engineRef.current
    if (!engine || !runningRef.current || !activeRef.current) return
    const t = now()
    const since = t - lastRef.current
    let calm = false
    try {
      calm = !!(engine.isCalm && engine.isCalm())
    } catch {}
    if (since < (calm ? FRAME_CALM_MS : FRAME_MIN_MS)) {
      rafRef.current = requestAnimationFrame(loop)
      return
    }
    lastRef.current = t
    const dt = Math.max(0, since / 1000)
    try {
      const n = nav.current
      if (n) {
        // every frame, so the compass card keeps turning and the gyro turn stays current...
        const f = n.frame ? n.frame() : { target: n.target, carry: 0 }
        // ...but after arrival the engine points the neck straight up itself
        if (!n.arrived && Number.isFinite(f.target)) engine.setTarget(f.target, f.carry)
      }
      const p = pose.current
      if (p) engine.setPose(p)
      engine.frame(dt)
    } catch (err) {
      if (!errorRef.current) {
        errorRef.current = true
        report('frame threw', err)
      }
    }
    rafRef.current = requestAnimationFrame(loop)
  }, [nav, pose])

  // one bottle per step, while nothing is moving; reschedules itself until all are warm
  const warm = useCallback(() => {
    clearTimeout(warmRef.current)
    warmRef.current = 0
    const e = engineRef.current
    const list = prepareRef.current
    if (!e || !list || !list.length || softwareRef.current) return
    if (!canWarmRef.current) {
      warmRef.current = setTimeout(warm, WARM_EVERY_MS)
      return
    }
    let calm = true
    try {
      calm = !runningRef.current || !!(e.isCalm && e.isCalm())
    } catch {}
    if (calm) {
      for (const L of list) {
        let did = false
        const t0 = now()
        try {
          did = e.prepare(L)
        } catch (err) {
          report('prepare failed', err)
        }
        if (did) {
          if (__DEV__) console.log(`[beer] warmed ${L.kind} in ${Math.round(now() - t0)} ms`)
          warmRef.current = setTimeout(warm, WARM_EVERY_MS)
          return
        }
      }
      return // all warm
    }
    warmRef.current = setTimeout(warm, WARM_EVERY_MS)
  }, [])
  useEffect(() => () => clearTimeout(warmRef.current), [])

  const start = useCallback(() => {
    if (rafRef.current || !engineRef.current || !runningRef.current || !activeRef.current) return
    lastRef.current = now() - FRAME_MIN_MS // the first tick draws
    if (nav.current && nav.current.restart) nav.current.restart() // no carry across the pause
    rafRef.current = requestAnimationFrame(loop)
  }, [loop, nav])

  const stop = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = 0
  }, [])

  useEffect(() => {
    runningRef.current = running
    if (running) start()
    else stop()
  }, [running, start, stop])

  // expo-gl skips its flush while the app is inactive, so a blocking flush would hold JS: pause
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      activeRef.current = s === 'active'
      if (activeRef.current) start()
      else stop()
    })
    return () => sub.remove()
  }, [start, stop])

  // drawingBufferWidth is set once at context creation and can stay 0: size from layout
  const onLayout = useCallback((e) => {
    const { width, height } = e.nativeEvent.layout
    const px = { w: PixelRatio.getPixelSizeForLayoutSize(width), h: PixelRatio.getPixelSizeForLayoutSize(height) }
    sizeRef.current = px
    if (engineRef.current && px.w > 0 && px.h > 0) engineRef.current.setSize(px.w, px.h)
  }, [])

  const onContextCreate = useCallback(
    (gl) => {
      if (engineRef.current) {
        try {
          engineRef.current.dispose()
        } catch {}
        engineRef.current = null
      }
      if (!BottleEngine) {
        clearBlack(gl)
        return
      }
      const px = sizeRef.current ?? {
        w: PixelRatio.getPixelSizeForLayoutSize(RECT.width),
        h: PixelRatio.getPixelSizeForLayoutSize(RECT.height),
      }
      try {
        const engine = new BottleEngine({
          gl,
          canvas: Platform.OS === 'web' ? gl.canvas : undefined,
          width: px.w,
          height: px.h,
          look: look ?? undefined,
          native: NATIVE,
          renderScale: scaleRef.current,
        })
        let renderer = ''
        try {
          renderer = String(gl.getParameter(gl.RENDERER) || '')
        } catch {}
        softwareRef.current = /software|swiftshader|llvmpipe/i.test(renderer)
        if (__DEV__) console.log(`[beer] engine up: ${px.w}×${px.h} px at render scale ${scaleRef.current} on ${renderer || 'an unnamed GPU'}${softwareRef.current ? ' (software: no warm-up)' : ''}`)
        engine.on('tick', () => haptic.tick())
        engine.on('land', () => {
          haptic.soft()
          onEventRef.current && onEventRef.current('land')
        })
        engine.on('filled', () => onEventRef.current && onEventRef.current('filled'))
        engine.on('facing', () => haptic.soft())
        engine.on('arrived', () => haptic.success())
        engine.on('pop', () => haptic.pop())
        engine.on('quality', (q) => {
          if (__DEV__) console.log('[beer] engine quality', q)
        })
        // a shader that fails on the phone shows up in Metro
        engine.on('error', (err) => report('engine error', err))
        engineRef.current = engine
        if (lookRef.current) engine.setLook(lookRef.current)
        const n = nav.current
        if (n && Number.isFinite(n.target)) engine.snapNeedle(n.target)
        if (bandRef.current && engine.setTextBand) engine.setTextBand(...bandRef.current)
        if (frameRef.current && engine.setFrame) engine.setFrame(frameRef.current)
        for (const [name, opts] of pendingRef.current.splice(0)) engine.trigger(name, opts)
        engine.frame(0)
        start()
        clearTimeout(warmRef.current)
        warmRef.current = setTimeout(warm, WARM_AFTER_MS)
      } catch (err) {
        report('engine failed to start', err)
        engineRef.current = null
        clearBlack(gl)
      }
    },
    // the engine reads nav/pose through refs; rebuilding it would lose the beer's motion
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  useEffect(
    () => () => {
      stop()
      if (engineRef.current) {
        try {
          engineRef.current.dispose()
        } catch {}
      }
      engineRef.current = null
    },
    [stop],
  )

  return (
    <GLView
      style={styles.gl}
      onLayout={onLayout}
      onContextCreate={onContextCreate}
      msaaSamples={NATIVE ? 4 : 0}
      webglContextAttributes={WEB_CONTEXT}
      pointerEvents="none"
    />
  )
}

export default memo(IslandCompass)

const styles = StyleSheet.create({
  gl: { position: 'absolute', left: 0, top: 0, width: RECT.width, height: RECT.height, backgroundColor: '#000' },
})
