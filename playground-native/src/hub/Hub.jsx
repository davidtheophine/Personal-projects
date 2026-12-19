import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Appearance, BackHandler, LogBox, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import * as Haptics from 'expo-haptics'
import { useFonts } from 'expo-font'
import { Geist_400Regular } from '@expo-google-fonts/geist'
import { FacultyGlyphic_400Regular } from '@expo-google-fonts/faculty-glyphic'
import {
  Easing,
  cancelAnimation,
  useAnimatedReaction,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'

import { Crumb, EdgeStrip } from './Back'
import { Carousel } from './Carousel'
import { COLORS, EDGE, FONTS, MENU, MOTION, TYPE } from './config'
import { useHubLinks } from './devLinks'
import { FULL_POSE, dragPose, menuLayout, mixPose, poseFor, shouldCommit } from './layout'
import { PROTOTYPES, loadPrototype, prototypeById } from './registry'
import { Stage } from './Stage'

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)
const light = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)

// The home menu and the one prototype that can be open over it.
//
// A session goes opening → open → closing:
// - opening: the stage starts exactly over the tapped card, showing that
//   card's cover, and springs to full screen on the UI thread. The prototype
//   mounts a frame later, under the cover, so a heavy first render (Letter
//   Shelf bakes its envelopes during render) can't hold up the zoom. Once the
//   zoom has landed and the prototype has had `revealMs` plus two frames, the
//   cover fades and the live prototype is underneath.
// - open: the crumb and the edge strip are live.
// - closing: the live prototype shrinks back into its card, the cover fades
//   back in over it, and it unmounts; the card underneath shows the same image.
export default function Hub() {
  const insets = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const layout = useMemo(() => menuLayout({ width, height, insets }), [width, height, insets])
  const W = layout.W
  const H = layout.H
  const reduced = useReducedMotion()
  const links = useHubLinks()
  const [fontsLoaded] = useFonts({ Geist_400Regular, FacultyGlyphic_400Regular })

  // Stage pose (scale, then centre offset), stage opacity, cover opacity,
  // crumb opacity, and the card the session came from.
  const pose = { s: useSharedValue(1), x: useSharedValue(0), y: useSharedValue(0) }
  const alpha = useSharedValue(1)
  const cover = useSharedValue(1)
  const crumb = useSharedValue(0)
  const rect = useSharedValue({ x: 0, y: 0, w: W, h: H })
  const dragging = useSharedValue(false)
  const armed = useSharedValue(false)

  const sessionRef = useRef(null)
  const [session, setSessionState] = useState(null)
  const setSession = useCallback((next) => {
    const value = typeof next === 'function' ? next(sessionRef.current) : next
    sessionRef.current = value
    setSessionState(value)
  }, [])
  const keyRef = useRef(0)
  const [focus, setFocus] = useState(0)
  const [dragState, setDragState] = useState(false)

  const setPose = useCallback(
    (p) => {
      pose.s.set(p.s)
      pose.x.set(p.x)
      pose.y.set(p.y)
    },
    [pose.s, pose.x, pose.y],
  )

  useEffect(() => {
    Appearance.setColorScheme('light')
  }, [])

  // ---- closing ------------------------------------------------------------

  const finishClose = useCallback(
    (key) => {
      if (sessionRef.current?.key !== key) return
      setSession(null)
      setDragState(false)
      Appearance.setColorScheme('light')
    },
    [setSession],
  )

  const close = useCallback(() => {
    const s = sessionRef.current
    if (!s || s.phase === 'closing') return
    light()
    const key = s.key
    setSession({ ...s, phase: 'closing' })
    crumb.set(withTiming(0, { duration: 100 }))
    if (reduced) {
      cancelAnimation(cover)
      alpha.set(withTiming(0, { duration: MOTION.reducedFadeMs }, (f) => f && scheduleOnRN(finishClose, key)))
      return
    }
    const to = poseFor(s.rect, W, H)
    pose.x.set(withSpring(to.x, MOTION.close))
    pose.y.set(withSpring(to.y, MOTION.close))
    pose.s.set(
      withSpring(to.s, MOTION.close, (f) => {
        if (!f) return
        cover.set(withTiming(1, { duration: MOTION.coverInMs }, (g) => g && scheduleOnRN(finishClose, key)))
      }),
    )
  }, [W, H, alpha, cover, crumb, finishClose, pose.s, pose.x, pose.y, reduced, setSession])

  // ---- opening ------------------------------------------------------------

  const open = useCallback(
    (index, from, options = {}) => {
      if (sessionRef.current) return
      const proto = PROTOTYPES[index]
      const Component = loadPrototype(proto)
      Appearance.setColorScheme(proto.scheme)
      if (!options.silent) light()
      rect.set(from)
      const key = ++keyRef.current
      const base = { id: proto.id, index, key, rect: from, Component }
      // A prototype that knows when its first screen is really there (Genre
      // Explorer, once its radial intro has played) says so through this.
      globalThis.__playgroundReady = (id) => {
        if (id === proto.id) setSession((x) => (x && x.key === key && !x.ready ? { ...x, ready: true } : x))
      }
      if (options.at === 'full') {
        // Straight to full screen (dev links): no zoom, no cover.
        setPose(FULL_POSE)
        alpha.set(1)
        cover.set(0)
        crumb.set(options.chrome === false ? 0 : 1)
        setSession({ ...base, phase: 'open', mounted: true, landed: true, chrome: options.chrome !== false })
        return
      }
      setPose(reduced ? FULL_POSE : poseFor(from, W, H, MENU.pressScale))
      alpha.set(reduced ? 0 : 1)
      cover.set(1)
      crumb.set(0)
      setSession({ ...base, phase: 'opening', mounted: false, landed: false, chrome: true })
    },
    [W, H, alpha, cover, crumb, rect, reduced, setPose, setSession],
  )

  const landed = useCallback(
    (key) => setSession((s) => (s && s.key === key ? { ...s, landed: true } : s)),
    [setSession],
  )

  const revealed = useCallback(
    (key) => {
      setSession((s) => (s && s.key === key && s.phase === 'opening' ? { ...s, phase: 'open' } : s))
      crumb.set(withTiming(1, { duration: MOTION.crumbMs }))
    },
    [crumb, setSession],
  )

  // Start the zoom once the stage is on screen, and mount the prototype a
  // frame later.
  const openingKey = session?.phase === 'opening' ? session.key : null
  useEffect(() => {
    if (openingKey == null) return
    const key = openingKey
    if (reduced) {
      alpha.set(withTiming(1, { duration: MOTION.reducedFadeMs }, (f) => f && scheduleOnRN(landed, key)))
    } else {
      pose.x.set(withSpring(0, MOTION.open))
      pose.y.set(withSpring(0, MOTION.open))
      pose.s.set(withSpring(1, MOTION.open, (f) => f && scheduleOnRN(landed, key)))
    }
    const raf = requestAnimationFrame(() =>
      setSession((s) => (s && s.key === key ? { ...s, mounted: true, mountedAt: Date.now() } : s)),
    )
    // If a prototype that should say it's ready never does, reveal anyway.
    const proto = prototypeById(sessionRef.current.id)
    const fallback = proto.readyMaxMs
      ? setTimeout(() => setSession((s) => (s && s.key === key ? { ...s, ready: true } : s)), proto.readyMaxMs)
      : 0
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(fallback)
    }
  }, [openingKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // Reveal: after the zoom lands and the prototype has had its time (or has
  // said it's ready, for those that do).
  const waitsForReady = session ? !!prototypeById(session.id).readyMaxMs : false
  const readyKey =
    session?.phase === 'opening' &&
    session.mounted &&
    session.landed &&
    !session.frozen &&
    (!waitsForReady || session.ready)
      ? session.key
      : null
  useEffect(() => {
    if (readyKey == null) return
    const s = sessionRef.current
    const proto = prototypeById(s.id)
    const wait = proto.readyMaxMs ? 0 : Math.max(0, proto.revealMs - (Date.now() - (s.mountedAt ?? Date.now())))
    let raf1 = 0
    let raf2 = 0
    const t = setTimeout(() => {
      raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          cover.set(
            withTiming(0, { duration: MOTION.revealFadeMs, easing: EASE_OUT }, (f) => {
              if (f) scheduleOnRN(revealed, readyKey)
            }),
          )
        })
      })
    }, wait)
    return () => {
      clearTimeout(t)
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [readyKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- the edge pan -------------------------------------------------------

  const dragBegan = useCallback(() => setDragState(true), [])
  const dragCancelled = useCallback(() => setDragState(false), [])
  const flingCommitted = useCallback(() => {
    const s = sessionRef.current
    if (!s) return
    setSession({ ...s, phase: 'closing' })
    crumb.set(withTiming(0, { duration: 100 }))
  }, [crumb, setSession])

  const sessionKey = session?.key ?? 0
  const edge = useMemo(() => {
    const onStart = () => {
      'worklet'
      dragging.set(true)
      armed.set(false)
      scheduleOnRN(dragBegan)
    }
    const onUpdate = (e) => {
      'worklet'
      const p = dragPose(e.translationX, e.translationY, W)
      pose.s.set(reduced ? 1 : p.s)
      pose.x.set(p.x)
      pose.y.set(reduced ? 0 : p.y)
    }
    const onEnd = (e) => {
      'worklet'
      dragging.set(false)
      if (!shouldCommit(e.translationX, e.velocityX, W)) {
        // Back home; the corner clip stays on until it's there.
        pose.s.set(withSpring(1, MOTION.home, (f) => f && scheduleOnRN(dragCancelled)))
        pose.x.set(withSpring(0, { ...MOTION.home, velocity: e.velocityX }))
        pose.y.set(withSpring(0, MOTION.home))
        return
      }
      // A flick commits without crossing the line: tick at the release.
      if (!armed.get()) scheduleOnRN(light)
      scheduleOnRN(flingCommitted)
      const key = sessionKey
      if (reduced) {
        alpha.set(withTiming(0, { duration: MOTION.reducedFadeMs }, (f) => f && scheduleOnRN(finishClose, key)))
        return
      }
      const to = poseFor(rect.get(), W, H)
      pose.x.set(withSpring(to.x, { ...MOTION.fling, velocity: e.velocityX }))
      pose.y.set(withSpring(to.y, { ...MOTION.fling, velocity: e.velocityY }))
      pose.s.set(
        withSpring(to.s, MOTION.fling, (f) => {
          if (!f) return
          cover.set(withTiming(1, { duration: MOTION.coverInMs }, (g) => g && scheduleOnRN(finishClose, key)))
        }),
      )
    }
    return { onStart, onUpdate, onEnd }
  }, [W, H, alpha, armed, cover, dragBegan, dragCancelled, dragging, finishClose, flingCommitted, pose.s, pose.x, pose.y, rect, reduced, sessionKey])

  // A light tick when the drag crosses the commit line, once.
  useAnimatedReaction(
    () => dragging.get() && pose.x.get() > W * EDGE.commitShare * EDGE.follow,
    (now, before) => {
      if (now && !before && !armed.get()) {
        armed.set(true)
        scheduleOnRN(light)
      }
    },
  )

  // ---- Android back, prewarm, dev links -----------------------------------

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!sessionRef.current) return false
      close()
      return true
    })
    return () => sub.remove()
  }, [close])

  // Evaluate the focused prototype's modules once it has been in focus a
  // moment, so opening it doesn't pay for its shader compiles and fonts.
  useEffect(() => {
    if (session) return
    const t = setTimeout(() => loadPrototype(PROTOTYPES[focus]), MENU.prewarmMs)
    return () => clearTimeout(t)
  }, [focus, session])

  const cardRect = useCallback(
    () => ({ x: layout.cardLeft, y: layout.cardTop, w: layout.cardW, h: layout.cardH }),
    [layout],
  )

  // The card in focus at launch: the one a dev link opens, or ?hubAt / ?hubPlay.
  const initialIndex = useMemo(() => {
    const byId = PROTOTYPES.findIndex((p) => p.id === links?.hub)
    if (byId >= 0) return byId
    const n = Number(links?.hubAt ?? links?.hubPlay)
    return Number.isInteger(n) && n >= 0 && n < PROTOTYPES.length ? n : 0
  }, [links])

  const linked = useRef(false)
  useEffect(() => {
    if (!links || linked.current || !fontsLoaded) return
    linked.current = true
    // Cover shots: no dev warning toasts over the screenshot.
    if (links.hubCover !== undefined) LogBox.ignoreAllLogs(true)
    const index = PROTOTYPES.findIndex((p) => p.id === links.hub)
    if (index < 0) {
      setFocus(initialIndex)
      if (links.hubTour !== undefined)
        runTour({ rounds: Number(links.hubTour) || 2, skip: (links.hubSkip ?? '').split(','), open, close, sessionRef, cardRect })
      else if (links.hubPlay !== undefined) runPlay({ index: initialIndex, open, close, sessionRef, cardRect })
      return
    }
    setFocus(index)
    const chrome = links.hubCover === undefined
    if (links.hubFreeze) {
      const [kind, raw] = links.hubFreeze.split(':')
      const t = Math.min(1, Math.max(0, Number(raw) || 0))
      open(index, cardRect(), { at: 'full', chrome: false, silent: true })
      const card = poseFor(cardRect(), W, H)
      setPose(kind === 'close' ? mixPose(FULL_POSE, card, t) : mixPose(card, FULL_POSE, t))
      cover.set(kind === 'close' ? 0 : 1)
      setSession((s) => s && { ...s, phase: 'closing', frozen: true })
      return
    }
    open(index, cardRect(), { at: 'full', chrome, silent: true })
    const drag = Number(links.hubDrag)
    if (drag > 0) {
      setPose(dragPose(drag, 0, W))
      setDragState(true)
    }
  }, [links, fontsLoaded]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!fontsLoaded || !links) return <View style={styles.ground} />

  const proto = session ? prototypeById(session.id) : null
  const live = session?.phase === 'open'
  return (
    <View style={styles.ground}>
      <Text style={[styles.display, { top: layout.headerTop, left: layout.cardLeft }]}>{MENU.title}</Text>
      <Carousel
        layout={layout}
        initialIndex={initialIndex}
        reduced={reduced}
        disabled={!!session}
        onOpen={open}
        onFocus={setFocus}
      />
      {session ? (
        <Stage
          key={session.key}
          proto={proto}
          Component={session.Component}
          mounted={session.mounted}
          clip={!live || dragState}
          interactive={live && !dragState}
          layout={layout}
          pose={pose}
          cover={cover}
          alpha={alpha}
        />
      ) : null}
      {session && session.chrome ? (
        <>
          <Crumb proto={proto} insets={insets} opacity={crumb} onPress={close} />
          {live ? <EdgeStrip top={insets.top} {...edge} /> : null}
        </>
      ) : null}
      <StatusBar style="dark" hidden={!!session} animated />
    </View>
  )
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
async function until(test, ms) {
  const end = Date.now() + ms
  while (!test() && Date.now() < end) await wait(100)
  return test()
}

// ?hubPlay=<n>: open card n the way a tap does, then close it, for bursts of
// the real transitions.
async function runPlay({ index, open, close, sessionRef, cardRect }) {
  await wait(2000)
  console.log(`[hub-play] opening ${PROTOTYPES[index].id}`)
  open(index, cardRect())
  const opened = await until(() => sessionRef.current?.phase === 'open', 15000)
  console.log(`[hub-play] ${PROTOTYPES[index].id} ${opened ? 'open' : 'did not open'}`)
  await wait(3000)
  console.log(`[hub-play] closing ${PROTOTYPES[index].id}`)
  close()
}

// ?hubTour: open and close every prototype, for crash and leak checks. It
// drives the same open() and close() a finger would.
async function runTour({ rounds, skip, open, close, sessionRef, cardRect }) {
  await wait(1500)
  for (let round = 1; round <= rounds; round++) {
    for (let i = 0; i < PROTOTYPES.length; i++) {
      const id = PROTOTYPES[i].id
      if (skip.includes(id)) continue
      open(i, cardRect(), { silent: true })
      const opened = await until(() => sessionRef.current?.phase === 'open', 15000)
      console.log(`[hub-tour] round ${round} ${id} ${opened ? 'open' : 'did not open'}`)
      await wait(3500)
      close()
      const closed = await until(() => sessionRef.current === null, 8000)
      console.log(`[hub-tour] round ${round} ${id} ${closed ? 'closed' : 'did not close'}`)
      await wait(1200)
    }
  }
  console.log('[hub-tour] done')
}

const styles = StyleSheet.create({
  ground: { flex: 1, backgroundColor: COLORS.ground },
  display: {
    position: 'absolute',
    fontFamily: FONTS.display,
    fontSize: TYPE.display.size,
    lineHeight: TYPE.display.line,
    color: COLORS.ink,
  },
})
