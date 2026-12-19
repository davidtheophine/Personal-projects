import { useCallback, useEffect, useImperativeHandle, useMemo, useState } from 'react'
import { View, Text, StyleSheet, Pressable, useWindowDimensions } from 'react-native'
import {
  BlurMask,
  Canvas,
  FilterMode,
  Group,
  Image as SkiaImage,
  ImageShader,
  MipmapMode,
  Rect,
  RoundedRect,
  Shader,
  Skia,
  loadData,
  rect,
  rrect,
} from '@shopify/react-native-skia'
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { coverImage } from './useCoverPaints.js'
import { glassBallEffect } from '../shader/glassBall.js'
import { glassBallUniformsByName } from '../shader/glassBall.sksl.js'
import { COVERS } from '../data/covers.generated.js'
import { COVER_COLORS } from '../data/coverColors.generated.js'
import { GENRE_POINTS } from '../data/genres.js'
import { formatTime, stepAlong } from '../lib/tracks.js'
import { coverMorph, glassAmount, glassGoneAt } from '../lib/morph.js'
import { coverShape } from '../lib/coverShape.js'
import { zoomShape } from '../lib/globe.js'
import { GLASS, PLAYER } from '../config.js'

// Where the grow starts: the grid's cover in focus at its zoom, in the Shape it has there (a ball,
// a square tile a little smaller than the ball, or with 'By zoom' a step between; coverShape).
function startShape(tn, zoom) {
  'worklet'
  const cs = coverShape(tn.shape, zoomShape(zoom, tn).g)
  return { size: tn.focus * zoom * cs.fit, round: cs.corner }
}

// Spotify-style Now Playing. Its cover is the grid's centre cover, grown: at open = 0 it sits
// exactly over that cover (round, at the screen centre, at the grid's zoom, and the same glass
// ball, drawn from the same image through the same shader), at open = 1 it's the big square
// art. On the way the corners square off and the glass thins, together and gradually, the glass
// always in the cover's current shape; closing, the art rounds and swells back into the ball it
// lands as, so neither end shows a seam. Pinch the art to fold it back into the grid (let go
// and the fold carries on at the pinch's speed). Playback is simulated; there's no audio yet.
//
// Next and previous slide the art along a strip: the cover leaves to the left and the next one
// comes in from the right (the other way for previous). The title doesn't move: it switches to
// the new song the moment you skip. Swipe the art to do the same by hand: it follows the
// finger, and a flick or a drag past a quarter of the way goes to the next song; anything less
// springs back.
const M = PLAYER.margin
const UNIT = { x: -1, y: -1, width: 2, height: 2 } // the cover in the ball's own units
const SAMPLING = { filter: FilterMode.Linear, mipmap: MipmapMode.Linear }
const GAP = M + 8 // pt between covers on the strip: wider than the side margin, so at rest the neighbours sit fully off screen
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)
// a cover sliding across to the next song: no overshoot, so the one beyond never peeks in
const SWAP = { duration: 420, dampingRatio: 1, overshootClamping: true, reduceMotion: ReduceMotion.Never }
// a swipe let go short springs back, carrying the finger's speed
const BACK = { duration: 400, dampingRatio: 0.8, reduceMotion: ReduceMotion.Never }
const BG = { duration: 320, easing: EASE_OUT, reduceMotion: ReduceMotion.Never }
const FLICK = 400 // pt/s: a swipe this fast goes to the next song however short
const PAD = 64 // pt of canvas round each cover, for its shadow to spread into
const SHADOW_Y = 18 // pt the shadow drops below the cover

function clamp01(t) {
  'worklet'
  return Math.min(1, Math.max(0, t))
}

// Scale a '#rrggbb' colour's brightness (f < 1 darker, f > 1 lighter).
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16)
  const ch = (v) => Math.min(255, Math.round(v * f)).toString(16).padStart(2, '0')
  return `#${ch((n >> 16) & 255)}${ch((n >> 8) & 255)}${ch(n & 255)}`
}

function IconButton({ name, size, color = '#fff', onPress, label, style }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.icon, style, pressed && styles.pressed]}
    >
      <Ionicons name={name} size={size} color={color} />
    </Pressable>
  )
}

// The full-size art as Skia images, each loaded once (the grid only has the small ones), for
// the player's cover once the glass has gone. The player asks for its song and both
// neighbours, so a skip lands on art that's already here.
const sharpArt = new Map() // album → SkImage, or null while it loads (or if it failed)
function useSharpArt(albums) {
  const [, loaded] = useState(0)
  const key = albums.join()
  useEffect(() => {
    let live = true
    for (const album of albums) {
      if (sharpArt.has(album)) continue
      sharpArt.set(album, null)
      const c = COVERS[album]
      if (!c) continue
      loadData(typeof c === 'number' ? c : c.uri, (data) => Skia.Image.MakeImageFromEncoded(data), () => {}).then((image) => {
        sharpArt.set(album, image)
        if (live && image) loaded((n) => n + 1)
      })
    }
    return () => {
      live = false
    }
  }, [key])
}

// One cover on the strip, at `slot` (the current song's is `pos`), all of it drawn in its own
// Skia canvas: the glass, the full-size art over it once the glass has gone, the clip to the
// cover's shape and the shadow under it, from the same values in the same frame, so the shape
// can never fall behind the glass (an animated borderRadius updates on a slower path than the
// transform, and lagged it by most of the grow). The current one is the grid's cover grown:
// its corners, glass and shadow follow the grow (see above). The neighbours sit still as the
// square art and only show once the player is fully open. Every slot keeps its canvas when it
// becomes the current one, so a skip never waits on a new canvas.
function ArtSlot({ slot, album, current, pos, slide, S, C, open, reduce, tuning, zoom }) {
  const place = useAnimatedStyle(() => ({
    opacity: current ? 1 : clamp01((open.get() - 0.9) / 0.1),
    transform: [{ translateX: (slot - pos.get()) * S + slide.get() }],
  }))
  const look = useDerivedValue(() => {
    const tn = tuning.get()
    const t = current && !reduce ? open.get() : 1
    const s = startShape(tn, zoom.get())
    const m = coverMorph(t, s.size, C, PLAYER.corner, tn.squaring, s.round)
    return { t, radius: m.radius, round: m.round, amount: glassAmount(t, tn.squaring), gone: glassGoneAt(tn.squaring) }
  })
  const shape = useDerivedValue(() => rrect(rect(PAD, PAD, C, C), look.get().radius, look.get().radius))
  const under = useDerivedValue(() => rrect(rect(PAD, PAD + SHADOW_Y, C, C), look.get().radius, look.get().radius))
  const shadow = useDerivedValue(() => 0.55 * Math.sin(Math.PI * clamp01(look.get().t)))
  const glass = useDerivedValue(() => glassBallUniformsByName(tuning.get(), look.get().amount, look.get().round))
  // The cover through the glass: the full ball at the grid's end of the grow, a glass tile as
  // it squares off, plain art past glassGoneAt. The full-size art fades in over it once the
  // glass is gone (same picture, just crisper), and out again before the glass comes back.
  const ball = coverImage(album)
  const hasBall = ball !== null && glassBallEffect !== null
  const sharp = sharpArt.get(album) ?? null
  const crisp = useDerivedValue(() => (hasBall ? clamp01((look.get().t - look.get().gone) / 0.15) : 1))
  return (
    <Animated.View style={[styles.slot, { width: C, height: C }, place]}>
      {/* past the cover only for the shadow, so it takes no touches: the controls round the art stay tappable */}
      <Canvas pointerEvents="none" style={{ position: 'absolute', left: -PAD, top: -PAD, width: C + 2 * PAD, height: C + 2 * PAD }}>
        {current ? (
          <RoundedRect rect={under} color="black" opacity={shadow}>
            <BlurMask blur={15} style="normal" />
          </RoundedRect>
        ) : null}
        <Group clip={shape}>
          <Rect x={PAD} y={PAD} width={C} height={C} color={GLASS.loading} />
          {hasBall ? (
            <Group transform={[{ translateX: PAD + C / 2 }, { translateY: PAD + C / 2 }, { scale: C / 2 }]}>
              <Rect x={-1} y={-1} width={2} height={2}>
                <Shader source={glassBallEffect} uniforms={glass}>
                  <ImageShader image={ball} fit="cover" rect={UNIT} sampling={SAMPLING} />
                </Shader>
              </Rect>
            </Group>
          ) : null}
          {sharp ? <SkiaImage image={sharp} x={PAD} y={PAD} width={C} height={C} fit="cover" sampling={SAMPLING} opacity={crisp} /> : null}
        </Group>
      </Canvas>
    </Animated.View>
  )
}

const gradientOf = (color) => `linear-gradient(180deg, ${color} 0%, ${shade(color, 0.55)} 52%, #121212 100%)`

export default function Player(props) {
  const { ref, album, open, elapsed, duration, scrubbing, playing, liked, reduce, tuning, zoom, openSpring } = props
  const { onClose, onTogglePlay, onStep, onRestart, onToggleLike } = props
  const { width: W, height: H } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const C = W - 2 * M // cover size
  const coverTop = insets.top + 96
  // the song whose names show: the next one the moment a skip is asked for, not once its art
  // has slid in (the app moves to it then)
  const [shown, setShown] = useState(album)
  useEffect(() => setShown(album), [album])
  const showStep = useCallback((dir) => setShown(stepAlong(album, dir)), [album])
  const g = GENRE_POINTS[shown]
  const color = COVER_COLORS[album]
  useSharpArt([album, stepAlong(album, 1), stepAlong(album, -1)])
  const [sec, setSec] = useState(0)
  const [shuffle, setShuffle] = useState(false)
  const [repeat, setRepeat] = useState(false)
  const pinchFrom = useSharedValue(1) // where `open` was when the pinch began
  const S = C + GAP // one step along the strip
  const [at, setAt] = useState(0) // the strip position of the song playing
  const pos = useSharedValue(0) // the same, on the UI thread
  const slide = useSharedValue(0) // pt: how far the strip is dragged or sliding
  const slideFrom = useSharedValue(0)
  const swiping = useSharedValue(false) // the current pan is a swipe on the open art

  // the time labels change once a second, not every frame
  useAnimatedReaction(
    () => Math.floor(elapsed.get()),
    (s, prev) => {
      if (s !== prev) scheduleOnRN(setSec, s)
    },
  )

  const sheet = useAnimatedStyle(() => ({ opacity: clamp01(open.get()) }))
  const controls = useAnimatedStyle(() => {
    const t = clamp01((open.get() - 0.45) / 0.55)
    return { opacity: t, transform: [{ translateY: (1 - t) * 18 }] }
  })
  // Reduce Motion: the art appears in place and fades with the sheet instead of flying.
  // The grow: the size eases straight from the grid's cover to the art while the corners square
  // off across the whole grow (coverMorph); the cover's canvas draws the shape and a soft shadow
  // that lifts it off the grid mid-flight (ArtSlot).
  const cover = useAnimatedStyle(() => {
    const tn = tuning.get()
    const t = reduce ? 1 : open.get()
    const s = startShape(tn, zoom.get())
    const m = coverMorph(t, s.size, C, PLAYER.corner, tn.squaring, s.round)
    return {
      opacity: reduce ? clamp01(open.get()) : 1,
      transform: [{ translateY: (H / 2 - (coverTop + C / 2)) * (1 - t) }, { scale: m.scale }],
    }
  })

  // A step along the strip. Once a cover has slid fully across, the strip re-centres on the
  // new song in that same frame (so nothing jumps) and the app moves to it.
  const landed = useCallback(
    (dir) => {
      setAt((a) => a + dir)
      onStep(dir)
    },
    [onStep],
  )
  const settle = (dir) => {
    'worklet'
    pos.set(pos.get() + dir)
    slide.set(0)
    scheduleOnRN(landed, dir)
  }
  // With Reduce Motion the step is instant.
  const slideTo = (dir, velocity) => {
    'worklet'
    const done = (finished) => {
      'worklet'
      if (finished) settle(dir)
    }
    const to = -dir * S
    slide.set(reduce ? withTiming(to, { duration: 0, reduceMotion: ReduceMotion.Never }, done) : withSpring(to, { ...SWAP, velocity }, done))
  }
  const next = useCallback(() => {
    showStep(1)
    slideTo(1, 0)
  }, [reduce, S, landed, showStep])
  const prev = useCallback(() => {
    if (elapsed.get() > 3) return onRestart() // like Spotify: a few seconds in, back restarts the song
    showStep(-1)
    slideTo(-1, 0)
  }, [reduce, S, landed, onRestart, showStep])
  useImperativeHandle(ref, () => ({ next }), [next])

  // The background moves to the new song's colour by fading the new one in over the old (which
  // stays put until it's covered), so it never dips mid-change.
  const [under, setUnder] = useState(color)
  const over = useSharedValue(1)
  useEffect(() => {
    if (color === under) return
    over.set(0)
    over.set(
      withTiming(1, BG, (finished) => {
        'worklet'
        if (finished) scheduleOnRN(setUnder, color)
      }),
    )
  }, [color])
  const over$ = useAnimatedStyle(() => ({ opacity: over.get() }))
  const fill = useAnimatedStyle(() => ({ width: C * clamp01(elapsed.get() / duration) }))
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: C * clamp01(elapsed.get() / duration) - 6 }] }))

  const gestures = useMemo(() => {
    // Pinch the art: the player follows the fingers back toward the grid. Let go far enough
    // (or pinch in quickly) and it folds away; otherwise it springs back open.
    const pinch = Gesture.Pinch()
      .onStart(() => {
        'worklet'
        pinchFrom.set(open.get())
      })
      .onUpdate((e) => {
        'worklet'
        open.set(Math.min(1.04, Math.max(0, pinchFrom.get() - (1 - e.scale) * PLAYER.pinchGain)))
      })
      .onEnd((e) => {
        'worklet'
        const v = e.velocity * PLAYER.pinchGain // how fast the fold was going when let go, in `open` per second
        if (e.scale < PLAYER.pinchCommit || e.velocity < -0.6) scheduleOnRN(onClose, v)
        else open.set(withSpring(1, { ...openSpring(), velocity: v }))
      })
    // Swipe the art sideways to the next or previous song (one finger, only once it's open).
    const swipe = Gesture.Pan()
      .activeOffsetX([-12, 12])
      .failOffsetY([-14, 14])
      .maxPointers(1)
      .onStart(() => {
        'worklet'
        swiping.set(open.get() > 0.95)
        if (!swiping.get()) return
        cancelAnimation(slide)
        slideFrom.set(slide.get())
      })
      .onUpdate((e) => {
        'worklet'
        if (swiping.get()) slide.set(slideFrom.get() + e.translationX)
      })
      .onEnd((e) => {
        'worklet'
        if (!swiping.get()) return
        const dx = slide.get()
        const v = e.velocityX
        const dir = v < -FLICK ? 1 : v > FLICK ? -1 : dx < -C * 0.25 ? 1 : dx > C * 0.25 ? -1 : 0
        if (dir === 0) return slide.set(withSpring(0, { ...BACK, velocity: v }))
        scheduleOnRN(showStep, dir)
        slideTo(dir, v)
      })
    const art = Gesture.Race(pinch, swipe)
    // Touch or drag anywhere on the bar to seek; playback holds still while you scrub.
    const seekTo = (x) => {
      'worklet'
      elapsed.set(clamp01(x / C) * duration)
    }
    const seek = Gesture.Pan()
      .minDistance(0)
      .onBegin((e) => {
        'worklet'
        scrubbing.set(true)
        seekTo(e.x)
      })
      .onUpdate((e) => {
        'worklet'
        seekTo(e.x)
      })
      .onFinalize(() => {
        'worklet'
        scrubbing.set(false)
      })
    return { art, seek }
  }, [C, duration, onClose, reduce, landed, showStep])

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, sheet]}>
        <View style={[StyleSheet.absoluteFill, { backgroundImage: gradientOf(under) }]} />
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundImage: gradientOf(color) }, over$]} />
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, controls]}>
        <View style={[styles.header, { top: insets.top + 6 }]}>
          <IconButton name="chevron-down" size={28} onPress={() => onClose(0)} label="Back to the grid" />
          <Text style={styles.context} numberOfLines={1}>
            {g.name}
          </Text>
          <IconButton name="ellipsis-horizontal" size={24} label="More" />
        </View>

        <View style={[styles.body, { top: coverTop + C + 34 }]}>
          <View style={styles.info}>
            <View style={styles.infoText}>
              <Text style={styles.title} numberOfLines={1}>
                {g.song}
              </Text>
              <Text style={styles.artist} numberOfLines={1}>
                {g.artist}
              </Text>
            </View>
            <IconButton
              name={liked ? 'checkmark-circle' : 'add-circle-outline'}
              size={30}
              color={liked ? PLAYER.green : 'rgba(255,255,255,0.75)'}
              onPress={onToggleLike}
              label={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
            />
          </View>

          <GestureDetector gesture={gestures.seek}>
            <View style={styles.scrubArea} accessibilityLabel="Seek">
              <View style={styles.track}>
                <Animated.View style={[styles.fill, fill]} />
              </View>
              <Animated.View style={[styles.thumb, thumb]} />
            </View>
          </GestureDetector>
          <View style={styles.times}>
            <Text style={styles.time}>{formatTime(sec)}</Text>
            <Text style={styles.time}>-{formatTime(duration - sec)}</Text>
          </View>

          <View style={styles.transport}>
            <IconButton name="shuffle" size={26} color={shuffle ? PLAYER.green : '#fff'} onPress={() => setShuffle((v) => !v)} label="Shuffle" />
            <IconButton name="play-skip-back" size={36} onPress={prev} label="Previous" />
            <Pressable
              onPress={onTogglePlay}
              accessibilityRole="button"
              accessibilityLabel={playing ? 'Pause' : 'Play'}
              style={({ pressed }) => [styles.play, pressed && styles.pressed]}
            >
              <Ionicons name={playing ? 'pause' : 'play'} size={30} color="#000" style={playing ? null : styles.playNudge} />
            </Pressable>
            <IconButton name="play-skip-forward" size={36} onPress={next} label="Next" />
            <IconButton name="repeat" size={26} color={repeat ? PLAYER.green : '#fff'} onPress={() => setRepeat((v) => !v)} label="Repeat" />
          </View>

          <View style={styles.deviceRow}>
            <View style={styles.device}>
              <Ionicons name="phone-portrait-outline" size={16} color={PLAYER.green} />
              <Text style={styles.deviceName}>This iPhone</Text>
            </View>
            <View style={styles.deviceIcons}>
              <IconButton name="share-outline" size={22} label="Share" />
              <IconButton name="list" size={24} label="Queue" />
            </View>
          </View>

          <View style={[styles.lyrics, { backgroundColor: shade(color, 1.35) }]}>
            <Text style={styles.lyricsTitle}>Lyrics</Text>
          </View>
        </View>
      </Animated.View>

      <GestureDetector gesture={gestures.art}>
        <Animated.View style={[styles.cover, { left: M, top: coverTop, width: C, height: C }, cover]}>
          {[-1, 0, 1].map((k) => (
            <ArtSlot
              key={at + k}
              slot={at + k}
              album={k === 0 ? album : stepAlong(album, k)}
              current={k === 0}
              pos={pos}
              slide={slide}
              S={S}
              C={C}
              open={open}
              reduce={reduce}
              tuning={tuning}
              zoom={zoom}
            />
          ))}
        </Animated.View>
      </GestureDetector>
    </View>
  )
}

const styles = StyleSheet.create({
  header: { position: 'absolute', left: M - 8, right: M - 8, height: 44, flexDirection: 'row', alignItems: 'center' },
  context: { flex: 1, color: '#fff', fontSize: 13, fontWeight: '700', textAlign: 'center' },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.55, transform: [{ scale: 0.94 }] },
  // the art's place: it grows from the grid's cover to here; the strip's covers sit inside it
  cover: { position: 'absolute' },
  // one cover on the strip; its canvas spreads past it for the shadow
  slot: { position: 'absolute', left: 0, top: 0 },
  body: { position: 'absolute', left: M, right: M },
  info: { flexDirection: 'row', alignItems: 'center' },
  infoText: { flex: 1, paddingRight: 8 },
  title: { color: '#fff', fontSize: 24, fontWeight: '700' },
  artist: { color: 'rgba(255,255,255,0.7)', fontSize: 17, marginTop: 4 },
  scrubArea: { height: 28, marginTop: 22, justifyContent: 'center' },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#fff' },
  thumb: { position: 'absolute', left: 0, width: 12, height: 12, borderRadius: 6, backgroundColor: '#fff' },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  time: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontVariant: ['tabular-nums'] },
  transport: { marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  play: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  playNudge: { marginLeft: 3 }, // the play triangle looks centred a little right of true centre
  deviceRow: { marginTop: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  device: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  deviceName: { color: PLAYER.green, fontSize: 13, fontWeight: '600' },
  deviceIcons: { flexDirection: 'row', alignItems: 'center', marginRight: -10 },
  lyrics: { marginTop: 18, height: 220, borderRadius: 12, padding: 16 },
  lyricsTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
})
