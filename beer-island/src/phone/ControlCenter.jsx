import { memo, useMemo } from 'react'
import { Image, Platform, Pressable, StyleSheet, View } from 'react-native'
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { scheduleOnRN } from 'react-native-worklets'
import Glass from './Glass'
import { CircleContent, ConnectivityContent, MessagesContent, PillContent, SideItem, SliderContent, TopStripContent } from './ccTiles'
import { SIDE, STRIP_ROW, TILES, sideRow } from './ccLayout'
import { project } from './motion'
import { pullProgress, releaseOpens, reveal, settle } from './ccMotion'
import { BEER_TAP, CC_PULL, CC_REVEAL, CC_SLIDE, PRESS } from './config'
import { STAGE } from './islandGeometry'

// iOS 26 Control Center over the home screen. Everything is driven by one progress value `p`
// (shared with the home screen's pull-down): the backdrop blurs and dims with it, the tiles fall
// into place in a waterfall, and once it has settled open the tiles' glass switches on.

const HOME_BLUR = { light: 7, heavy: 30 } // points of blur, light then heavy
// RN's iOS blur radius is in image pixels; home.png is 3x the stage, the web's is in CSS px.
const BLUR_UNIT = Platform.OS === 'web' ? 1 : 3

// `lift`: 0 in place .. 1 slid up off the screen (closing); the backdrop clears as it goes.
function Backdrop({ p, lift, home }) {
  const light = useAnimatedStyle(() => ({ opacity: interpolate(p.get(), [0, CC_REVEAL.blurLightUntil], [0, 1], Extrapolation.CLAMP) * (1 - lift.get()) }))
  const heavy = useAnimatedStyle(() => ({ opacity: interpolate(p.get(), [CC_REVEAL.blurHeavyFrom, 1], [0, 1], Extrapolation.CLAMP) * (1 - lift.get()) }))
  const dim = useAnimatedStyle(() => ({ opacity: interpolate(p.get(), [0, CC_REVEAL.dimUntil], [0, CC_REVEAL.dim], Extrapolation.CLAMP) * (1 - lift.get()) }))
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, light]}>
        <Image source={home} style={styles.blurred} blurRadius={HOME_BLUR.light * BLUR_UNIT} resizeMode="cover" draggable={false} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, heavy]}>
        <Image source={home} style={styles.blurred} blurRadius={HOME_BLUR.heavy * BLUR_UNIT} resizeMode="cover" draggable={false} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, styles.dim, dim]} />
    </View>
  )
}

// Press feedback, like Liquid Glass (config PRESS): the tile grows a few points and lights up while
// the finger is on it, then wobbles back. Springs on the UI thread; only the beer does anything.
function Press({ onPress, label, radius, grow, reduced, glass, children, style }) {
  const k = useSharedValue(0)
  const lift = useAnimatedStyle(() => ({ transform: [{ scale: reduced ? 1 : 1 + (grow - 1) * k.get() }] }))
  const glow = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, k.get())) * PRESS.glow }))
  const down = () => k.set(reduced ? withTiming(1, { duration: 90 }) : withSpring(1, PRESS.in))
  const up = () => k.set(reduced ? withTiming(0, { duration: 160 }) : withSpring(0, PRESS.out))
  return (
    <Pressable onPress={onPress} onPressIn={down} onPressOut={up} pressRetentionOffset={16} accessibilityRole="button" accessibilityLabel={label} style={style}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.press, lift]}>
        {glass}
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.onFill, { borderRadius: radius }, glow]} />
        {children}
      </Animated.View>
    </Pressable>
  )
}

// A control's white "on" fill and its glyph, crossfading between the two looks.
function Toggle({ on, radius, white, dark }) {
  const fade = { transitionProperty: 'opacity', transitionDuration: BEER_TAP.fillMs, transitionTimingFunction: 'ease-out' }
  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, styles.onFill, fade, { borderRadius: radius, opacity: on ? 1 : 0 }]} />
      <Animated.View style={[StyleSheet.absoluteFill, styles.center, fade, { opacity: on ? 0 : 1 }]}>{white}</Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, styles.center, fade, { opacity: on ? 1 : 0 }]}>{dark}</Animated.View>
    </>
  )
}

const Tile = memo(function Tile({ tile, p, live, beerOn, onBeer, reduced }) {
  const cy = tile.top + tile.height / 2
  const anim = useAnimatedStyle(() => reveal(p.get(), tile.row, cy))
  const frame = { left: tile.left, top: tile.top, width: tile.width, height: tile.height }
  const glass = <Glass width={tile.width} height={tile.height} radius={tile.radius} live={live} />
  let content = null
  let onPress
  let label = tile.id
  if (tile.kind === 'circle') {
    const on = tile.id === 'beer' ? beerOn : !!tile.on
    content = (
      <Toggle on={on} radius={tile.radius} white={<CircleContent id={tile.id} on={false} />} dark={<CircleContent id={tile.id} on />} />
    )
    if (tile.id === 'beer') {
      onPress = onBeer
      label = beerOn ? 'Beer Island, on' : 'Beer Island'
    }
  } else if (tile.id === 'connectivity') content = <ConnectivityContent />
  else if (tile.id === 'messages') content = <MessagesContent width={tile.width} />
  else if (tile.kind === 'slider') content = <SliderContent id={tile.id} width={tile.width} height={tile.height} radius={tile.radius} />
  else if (tile.kind === 'pill') content = <PillContent id={tile.id} height={tile.height} />
  const grow = 1 + PRESS.grow / Math.max(tile.width, tile.height)
  return (
    <Animated.View style={[styles.abs, frame, anim]}>
      <Press onPress={onPress} label={label} radius={tile.radius} grow={grow} reduced={reduced} glass={glass} style={StyleSheet.absoluteFill}>
        {content}
      </Press>
    </Animated.View>
  )
})

function TopStrip({ p, crumb }) {
  const anim = useAnimatedStyle(() => reveal(p.get(), STRIP_ROW, 0))
  return (
    <Animated.View style={[StyleSheet.absoluteFill, anim]} pointerEvents="none">
      <TopStripContent crumb={crumb} stageWidth={STAGE.width} />
    </Animated.View>
  )
}

function SideGlyph({ p, item }) {
  // plain numbers only inside the worklet: sideRow() is not a worklet, so it can't run on the
  // UI thread (calling it there aborts Expo Go)
  const row = sideRow(item.cy)
  const cy = item.cy
  const anim = useAnimatedStyle(() => reveal(p.get(), row, cy))
  const box = item.size + 6
  return (
    <Animated.View style={[styles.abs, { left: SIDE.cx - box / 2, top: item.cy - box / 2 }, anim]} pointerEvents="none">
      <SideItem item={item} />
    </Animated.View>
  )
}

// Closing slides it up a quarter of the screen, the way it came down, fading out on the way
// (Phone's closeCC drives `lift`); a push up follows the finger 1:1 and, past CC_SLIDE.commit
// (projected), is sent on its way at the finger's speed. A drag down stretches it, as before.
export default function ControlCenter({ p, lift, dragging, open, glassOn, home, crumb, beerOn, onBeer, onClose, onSettled, onSlidOff, reduced }) {
  const H = STAGE.height * CC_SLIDE.distance // the slide's length, points
  const pan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(open)
        .activeOffsetY([-CC_PULL.activeOffset, CC_PULL.activeOffset])
        .failOffsetX([-CC_PULL.failOffsetX, CC_PULL.failOffsetX])
        .onStart(() => {
          dragging.set(1)
        })
        .onUpdate((e) => {
          if (e.translationY < 0 && !reduced) {
            lift.set(Math.min(1, -e.translationY / H))
            p.set(1)
          } else {
            lift.set(0)
            p.set(pullProgress(1 + e.translationY / CC_PULL.distance, reduced))
          }
        })
        .onEnd((e, success) => {
          if (lift.get() > 0) {
            const projected = lift.get() + project(-e.velocityY, CC_PULL.deceleration) / H
            if (success && projected > CC_SLIDE.commit) {
              const velocity = Math.max(0, -e.velocityY) / H
              lift.set(
                withSpring(1, { ...CC_SLIDE.spring, velocity }, (finished) => {
                  'worklet'
                  if (finished) scheduleOnRN(onSlidOff)
                }),
              )
            } else {
              lift.set(withSpring(0, { ...CC_SLIDE.back, velocity: -e.velocityY / H }))
            }
            return
          }
          // !success: iOS took the gesture: settle closed
          const opens = success && releaseOpens(p.get(), e.velocityY)
          p.set(settle(opens, success ? e.velocityY : 0, reduced))
          if (!opens) scheduleOnRN(onSettled, false)
        })
        .onFinalize(() => {
          dragging.set(0)
        }),
    [open, p, lift, dragging, reduced, onSettled, onSlidOff, H],
  )
  const slide = useAnimatedStyle(() => {
    const k = lift.get()
    const fade = Math.min(1, Math.max(0, (k - CC_SLIDE.fadeFrom) / (1 - CC_SLIDE.fadeFrom)))
    return { opacity: 1 - fade, transform: [{ translateY: -k * H }] }
  })

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={open ? 'box-none' : 'none'}>
      <Backdrop p={p} lift={lift} home={home} />
      <GestureDetector gesture={pan}>
        <Animated.View style={[StyleSheet.absoluteFill, slide]} collapsable={false}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close Control Center" />
          <TopStrip p={p} crumb={crumb} />
          {SIDE.items.map((item) => (
            <SideGlyph key={item.id} p={p} item={item} />
          ))}
          {TILES.map((tile) => (
            <Tile key={tile.id} tile={tile} p={p} live={glassOn} beerOn={beerOn} onBeer={onBeer} reduced={reduced} />
          ))}
        </Animated.View>
      </GestureDetector>
    </View>
  )
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  center: { alignItems: 'center', justifyContent: 'center' },
  // the blurred copies are a touch larger than the screen, so the web blur's soft edges fall off-stage
  blurred: { position: 'absolute', left: -STAGE.width * 0.06, top: -STAGE.height * 0.06, width: STAGE.width * 1.12, height: STAGE.height * 1.12 },
  dim: { backgroundColor: '#000' },
  onFill: { backgroundColor: '#fff' },
  press: { alignItems: 'center', justifyContent: 'center' },
})
