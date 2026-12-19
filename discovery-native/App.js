import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Linking, StyleSheet } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import * as Haptics from 'expo-haptics'
import { useAnimatedReaction, useFrameCallback, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import ExploreGrid from './src/components/ExploreGrid.jsx'
import FocusLabel from './src/components/FocusLabel.jsx'
import Player from './src/components/Player.jsx'
import TuningPanel, { SECTIONS } from './src/components/TuningPanel.jsx'
import { GENRE_POINTS, INITIAL_ALBUM } from './src/data/genres.js'
import { DIAL, REGIONS } from './src/data/regions.generated.js'
import { regionIndex } from './src/lib/regions.js'
import { DIAL_PLACE } from './src/components/dialFace.js'
import { trailingThrottle } from './src/lib/throttle.js'
import { durationFor, stepAlong } from './src/lib/tracks.js'
import { EXPLORE, GRID, HAPTICS, FAB, PLAYER, TUNING, ZOOM } from './src/config.js'

const tap = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
const REGION_OF = regionIndex(REGIONS) // the map region of every cover

// The grow into the player and the shrink back, from the live Speed and Bounce settings.
// The shrink never overshoots, so the art lands cleanly back in its cover.
function openSpring(t) {
  'worklet'
  return { duration: t.morphMs, dampingRatio: t.bounce }
}
function closeSpring(t) {
  'worklet'
  return { duration: t.morphMs * 0.85, dampingRatio: 1 }
}

export default function App() {
  const reduce = useReducedMotion()
  const [label, setLabel] = useState({ album: INITIAL_ALBUM, dir: 1 }) // the FAB's label, and which way it comes in
  const [nowPlaying, setNowPlaying] = useState(INITIAL_ALBUM)
  const [playerShown, setPlayerShown] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [liked, setLiked] = useState(() => new Set())
  const [panelShown, setPanelShown] = useState(false)
  const [panelSection, setPanelSection] = useState(SECTIONS[0]) // the control panel's open tab
  const focusRef = useRef(INITIAL_ALBUM)
  const nowPlayingRef = useRef(INITIAL_ALBUM)
  const playerShownRef = useRef(false)
  const panelShownRef = useRef(false)
  const lastTick = useRef(0)
  const grid = useRef(null)
  const player = useRef(null)

  const open = useSharedValue(0) // 0 = the grid, 1 = the player; drives the whole transition
  const elapsed = useSharedValue(0) // simulated playback position, in seconds
  const duration = useSharedValue(durationFor(INITIAL_ALBUM))
  const playingSV = useSharedValue(false)
  const scrubbing = useSharedValue(false)
  const tuning = useSharedValue({ ...TUNING }) // live look, from the control panel
  const zoom = useSharedValue(1) // the grid's pinch zoom: 1 = the tuned look, ZOOM.min = the globe
  const [globe, setGlobe] = useState(false) // zoomed out far enough that the FAB is the region dial
  const globeRef = useRef(false)
  const [steer, setSteer] = useState(null) // the region the dial is turning the globe to, until it's there
  const fabAway = useSharedValue(0) // 1 while the FAB is out of the way (the panel is open, off its FAB tab)
  const fabPress = useSharedValue(0) // 1 while a finger is on the FAB, close up
  const fabDX = useSharedValue(0) // pt the FAB leans the way it's swiped
  const fabDY = useSharedValue(0)
  const fabDial = useSharedValue(0) // 1 while the FAB is the region dial, its glass round the name in focus
  const dialPos = useSharedValue(DIAL_PLACE[REGION_OF[INITIAL_ALBUM]]) // the dial's position, in names
  const dialLean = useSharedValue(0) // pt the dial's names follow the finger (the swipe hint)
  const dialTouch = useSharedValue(0) // 1 while the swipe hint lights up the dial's neighbours

  // The label changes at most once per FAB.labelMs and always ends on the settled album, so a
  // fast swipe rolls through labels without queueing them.
  const showLabel = useMemo(() => trailingThrottle(setLabel, FAB.labelMs), [])

  // A new cover under the centre: one selection tick (at most one per minGapMs, so a fast
  // flick can't queue ticks that land after the visual) and a label update. No tick when the
  // player moved the grid on a skip, or on the globe, which ticks per region instead.
  const onFocus = useCallback(
    (album, dir) => {
      focusRef.current = album
      showLabel({ album, dir })
      if (playerShownRef.current || globeRef.current) return
      const now = Date.now()
      if (now - lastTick.current >= HAPTICS.minGapMs) {
        lastTick.current = now
        Haptics.selectionAsync()
      }
    },
    [showLabel],
  )

  const setPlay = useCallback((on) => {
    playingSV.set(on)
    setPlaying(on)
  }, [])
  const startTrack = useCallback((album) => {
    nowPlayingRef.current = album
    setNowPlaying(album)
    duration.set(durationFor(album))
    elapsed.set(0)
  }, [])

  // Tapping the centre cover: it grows into the player and starts playing. Opening the song
  // that's already playing carries on where it was.
  const openPlayer = useCallback(() => {
    if (focusRef.current !== nowPlayingRef.current) startTrack(focusRef.current)
    setPlay(true)
    playerShownRef.current = true
    setPlayerShown(true)
    open.set(reduce ? withTiming(1, { duration: PLAYER.reducedMs }) : withSpring(1, openSpring(tuning.get())))
    tap()
  }, [reduce])

  const onClosed = useCallback(() => {
    playerShownRef.current = false
    setPlayerShown(false)
  }, [])
  // Back to the grid (pinch or chevron): the art shrinks into the centre cover, carrying on at
  // the speed a pinch let go at. The song keeps playing, as in Spotify.
  const closePlayer = useCallback(
    (velocity) => {
      const done = (finished) => {
        'worklet'
        if (finished) scheduleOnRN(onClosed)
      }
      open.set(
        reduce
          ? withTiming(0, { duration: PLAYER.reducedMs }, done)
          : withSpring(0, { ...closeSpring(tuning.get()), velocity: Math.min(0, velocity || 0) }, done),
      )
    },
    [reduce, onClosed],
  )

  // Skip and back go to the neighbouring genre along the board row. While the player is up,
  // the grid jumps to the new album behind it, so the art folds back into the right cover. A song that ends while
  // you're browsing moves on without moving the grid under your finger.
  const skip = useCallback((dir) => {
    const next = stepAlong(nowPlayingRef.current, dir)
    startTrack(next)
    setPlay(true)
    if (playerShownRef.current) {
      grid.current?.centreOn(next)
      tap()
    }
  }, [])
  // A song that ends moves on to the next: with the player up, its art slides across as if you'd
  // pressed next; otherwise straight away. The player itself decides when back restarts a song.
  const onNext = useCallback(() => {
    if (playerShownRef.current && player.current) player.current.next()
    else skip(1)
  }, [skip])
  const restart = useCallback(() => {
    elapsed.set(0)
    tap()
  }, [])
  const onTogglePlay = useCallback(() => {
    setPlay(!playingSV.get())
    tap()
  }, [])
  const onToggleLike = useCallback(() => {
    setLiked((prev) => {
      const next = new Set(prev)
      if (next.has(nowPlayingRef.current)) next.delete(nowPlayingRef.current)
      else next.add(nowPlayingRef.current)
      return next
    })
    tap()
  }, [])

  // The region in front of you: the one at the centre of the grid, or, while the dial is
  // turning the globe to one, that one (so the FAB doesn't flick through the regions on the
  // way). On the globe each new one gets a tick.
  const region = steer ?? REGION_OF[label.album]
  const regionRef = useRef(region)
  useEffect(() => {
    if (region === regionRef.current) return
    regionRef.current = region
    if (globeRef.current && !playerShownRef.current) Haptics.selectionAsync()
  }, [region])

  // The FAB says where you are, at the zoom you're at: the genre in focus close up, and on the
  // globe the region dial. Zooming out drops the dial in from above as the genre drops away,
  // zooming back in brings the genre up from below.
  const showGlobe = useCallback((on) => {
    globeRef.current = on
    setGlobe(on)
    fabDial.set(withSpring(on ? 1 : 0, FAB.dialSpring))
  }, [])
  useAnimatedReaction(
    () => zoom.get(),
    (z) => {
      if (z < EXPLORE.globeIn) scheduleOnRN(showGlobe, true)
      else if (z > EXPLORE.globeOut) scheduleOnRN(showGlobe, false)
    },
  )
  const lastGlobe = useRef(globe)
  const fab = useMemo(() => {
    const switched = lastGlobe.current !== globe
    lastGlobe.current = globe
    if (globe) return { key: 'globe', title: '', subtitle: '', dir: -1 }
    const g = GENRE_POINTS[label.album]
    return { key: `album:${label.album}`, title: g.name, subtitle: `${g.song} · ${g.artist}`, dir: switched ? 1 : label.dir }
  }, [globe, label])
  // The dial picked a region: the globe turns to it, and the FAB and the light hold on it until
  // it's there (or a finger on the globe stops it).
  const onPick = useCallback((i) => {
    setSteer(i)
    grid.current?.spinTo(REGIONS[i].home, () => setSteer((s) => (s === i ? null : s)))
  }, [])
  // Close up, the FAB sends the grid off somewhere else on the board: the way it was swiped (as
  // if you'd flicked the grid), or anywhere for a tap.
  const onShuffle = useCallback((swipe, velocity) => {
    grid.current?.shuffle(swipe, velocity)
    tap()
  }, [])

  // Simulated playback: the position runs while playing (and not scrubbing); at the end
  // of a song, the next one in the genre.
  useFrameCallback((f) => {
    if (!playingSV.get() || scrubbing.get()) return
    const t = elapsed.get() + Math.min(0.1, (f.timeSincePreviousFrame ?? 16) / 1000)
    if (t < duration.get()) {
      elapsed.set(t)
      return
    }
    elapsed.set(duration.get())
    playingSV.set(false)
    scheduleOnRN(onNext)
  })

  const togglePanel = useCallback(() => {
    const next = !panelShownRef.current
    panelShownRef.current = next
    setPanelShown(next)
  }, [])
  // the FAB steps aside for the control panel, except on the panel's FAB tab, which tunes it
  useEffect(() => {
    fabAway.set(withTiming(panelShown && panelSection !== 'FAB' ? 1 : 0, { duration: 180 }))
  }, [panelShown, panelSection])
  // the player pinch springs back open with the same live spring as the tap
  const reopenSpring = useCallback(() => {
    'worklet'
    return openSpring(tuning.get())
  }, [])

  // Dev only, for screenshots: exp://…/--/?panel opens the control panel (?panel=FAB on that
  // tab), ?zoom=0.2 starts at that zoom, ?player opens the player at launch, ?player=0.4 holds
  // the transition at that point, ?labeldemo changes the FAB label every 700ms (two rising, then
  // two dropping), ?focus=bebop starts over that genre, ?player&skipdemo presses next every 1.6s,
  // ?morphdemo opens and closes the player every 1.6s, ?dialdemo turns the region dial on a
  // region every 1.6s, ?shuffledemo swipes the FAB up, right, down and left and then taps it, one
  // every 1.6s, ?zoomdemo zooms out to the globe and back every 2.4s, ?tiles (or ?shape=square,
  // ?shape=zoom) starts with square tiles (or balls that turn into tiles as you zoom out), and ?laps=-1 starts the same view a whole lap of the board away (the pan the
  // grid has after spinning the globe round once).
  useEffect(() => {
    if (!__DEV__) return
    Linking.getInitialURL().then((url) => {
      const shape = url && url.match(/[?&]shape=(circle|square|zoom)/)
      if (shape) tuning.set({ ...tuning.get(), shape: shape[1] })
      else if (url && /[?&]tiles/.test(url)) tuning.set({ ...tuning.get(), shape: 'square' })
      const laps = url && url.match(/[?&]laps=(-?\d+)/)
      if (laps) grid.current?.shiftLaps(Number(laps[1]))
      if (url && /[?&]skipdemo/.test(url)) setInterval(() => player.current?.next(), 1600)
      if (url && /[?&]dialdemo/.test(url)) setInterval(() => onPick(DIAL[(DIAL.indexOf(regionRef.current) + 1) % DIAL.length]), 1600)
      if (url && /[?&]shuffledemo/.test(url)) {
        // up, right, down, left, then a tap
        const ways = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, null]
        let n = 0
        setInterval(() => onShuffle(ways[n++ % ways.length], null), 1600)
      }
      if (url && /[?&]zoomdemo/.test(url)) {
        let out = false
        setInterval(() => {
          out = !out
          zoom.set(withSpring(out ? ZOOM.min : 1, ZOOM.spring))
        }, 2400)
      }
      if (url && /[?&]morphdemo/.test(url)) setInterval(() => (playerShownRef.current ? closePlayer(0) : openPlayer()), 1600)
      const at = url && url.match(/[?&]focus=([^&]+)/)
      if (at) {
        const name = decodeURIComponent(at[1]).toLowerCase()
        const album = GENRE_POINTS.findIndex((g) => g.name.toLowerCase() === name)
        if (album >= 0) {
          // the grid's focus tracking may not have taken its first reading yet, so say it here too
          grid.current?.centreOn(album)
          focusRef.current = album
          showLabel({ album, dir: 1 })
        }
      }
      if (url && /[?&]labeldemo/.test(url)) {
        let a = INITIAL_ALBUM
        let n = 0
        setInterval(() => {
          const dir = n++ % 4 < 2 ? 1 : -1
          a = stepAlong(a, dir)
          showLabel({ album: a, dir })
        }, 700)
      }
      const tab = url && url.match(/[?&]panel=(\w+)/)
      if (tab && SECTIONS.includes(tab[1])) setPanelSection(tab[1])
      if (url && /[?&]panel/.test(url)) togglePanel()
      const z = url && url.match(/[?&]zoom=([\d.]+)/)
      if (z) zoom.set(Number(z[1]))
      const m = url && url.match(/[?&]player(?:=([\d.]+))?/)
      if (!m) return
      if (m[1] === undefined) return openPlayer()
      setPlay(true)
      playerShownRef.current = true
      setPlayerShown(true)
      open.set(Number(m[1]))
    })
  }, [])

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <StatusBar style="light" />
        <ExploreGrid
          ref={grid}
          initialAlbum={INITIAL_ALBUM}
          onFocus={onFocus}
          onOpen={openPlayer}
          open={open}
          fabAway={fabAway}
          fabPress={fabPress}
          fabDX={fabDX}
          fabDY={fabDY}
          fabDial={fabDial}
          dialPos={dialPos}
          dialLean={dialLean}
          dialTouch={dialTouch}
          tuning={tuning}
          zoom={zoom}
          enabled={!playerShown}
        />
        <FocusLabel
          label={fab}
          globe={globe}
          region={region}
          onPick={onPick}
          onShuffle={onShuffle}
          open={open}
          fabAway={fabAway}
          fabPress={fabPress}
          fabDX={fabDX}
          fabDY={fabDY}
          dialPos={dialPos}
          dialLean={dialLean}
          dialTouch={dialTouch}
          tuning={tuning}
          interactive={!playerShown}
        />
        <TuningPanel tuning={tuning} open={open} shown={panelShown} onToggle={togglePanel} section={panelSection} onSection={setPanelSection} />
        {playerShown && (
          <Player
            album={nowPlaying}
            open={open}
            elapsed={elapsed}
            duration={durationFor(nowPlaying)}
            scrubbing={scrubbing}
            playing={playing}
            liked={liked.has(nowPlaying)}
            reduce={reduce}
            tuning={tuning}
            zoom={zoom}
            openSpring={reopenSpring}
            onClose={closePlayer}
            onTogglePlay={onTogglePlay}
            ref={player}
            onStep={skip}
            onRestart={restart}
            onToggleLike={onToggleLike}
          />
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: GRID.background },
})
