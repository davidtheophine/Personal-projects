import { memo, useId } from 'react'
import { Platform, StyleSheet, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { BlurView } from 'expo-blur'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { GLASS_ANIM_S, GLASS_LOOK } from './config'

// A Control Center tile's material: iOS 26 Liquid Glass where the system has it, a blur
// everywhere else (always on web). It fills its parent; give it the parent's size and radius.
//
// Glass can't be faded: under a parent's opacity its effect breaks, and a GlassView first shown
// under a parent that started transparent may never render at all. So the GlassView is MOUNTED
// only once the Control Center has settled (`live`), over a parent at full opacity; while the
// tiles move and fade they show `PLAIN`, a flat translucent fill tuned to read like the glass,
// which fades out as the glass arrives and is back at once when the glass goes.
let GlassView = null
let LIQUID = false
if (Platform.OS === 'ios') {
  try {
    const m = require('expo-glass-effect')
    LIQUID = m.isLiquidGlassAvailable() && m.isGlassEffectAPIAvailable()
    GlassView = m.GlassView
  } catch {
    LIQUID = false
  }
}
export const HAS_LIQUID_GLASS = LIQUID

// The Liquid Glass look (config.js GLASS_LOOK); dev links can override it to compare variants.
const look = { ...GLASS_LOOK }
export function setGlassLook(o) {
  Object.assign(look, o)
}

const PLAIN = 'rgba(255,255,255,0.2)'
const FADE_OUT = { transitionProperty: 'opacity', transitionDuration: Math.round(GLASS_ANIM_S * 1000), transitionTimingFunction: 'ease-out' }
const SNAP_BACK = { transitionProperty: 'opacity', transitionDuration: 0 }

// The specular rim the fallback draws (Liquid Glass draws its own): bright along the top-left,
// faint through the middle, a little light again at the bottom-right.
function Rim({ width, height, radius }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#fff" stopOpacity="0.62" />
          <Stop offset="0.32" stopColor="#fff" stopOpacity="0.14" />
          <Stop offset="0.7" stopColor="#fff" stopOpacity="0.08" />
          <Stop offset="1" stopColor="#fff" stopOpacity="0.4" />
        </LinearGradient>
      </Defs>
      <Rect x={0.5} y={0.5} width={width - 1} height={height - 1} rx={radius - 0.5} fill="none" stroke={`url(#${id})`} strokeWidth={1} />
    </Svg>
  )
}

// `dark`: smoky glass, for controls over a pale wallpaper (the lock screen's quick buttons, as
// iOS draws them there): white glyphs stay readable on it.
const DARK_TINT = 'rgba(0,0,0,0.34)'
const DARK_PLAIN = 'rgba(28,30,36,0.46)'

function Glass({ width, height, radius, live, tint, dark = false }) {
  const shape = { borderRadius: radius, borderCurve: 'continuous' }
  const plain = dark ? { backgroundColor: DARK_PLAIN } : styles.plain
  if (LIQUID) {
    return (
      <>
        <Animated.View style={[styles.fill, shape, plain, live ? FADE_OUT : SNAP_BACK, { opacity: live ? 0 : 1 }]} />
        {live && (
          <GlassView
            pointerEvents="none"
            glassEffectStyle={look.style}
            colorScheme={look.scheme}
            tintColor={tint ?? (dark ? DARK_TINT : look.tint) ?? undefined}
            style={[styles.fill, shape]}
          />
        )}
      </>
    )
  }
  if (Platform.OS === 'web') {
    // expo-blur's web view is a CSS backdrop blur over white at 0.3 × intensity: 66 ≈ the
    // glass's measured 20% lift over the dark backdrop
    return (
      <>
        <BlurView pointerEvents="none" tint={dark ? 'dark' : 'default'} intensity={dark ? 60 : 66} style={[styles.fill, shape, styles.clip]} />
        {dark && <View pointerEvents="none" style={[styles.fill, shape, { backgroundColor: 'rgba(20,22,28,0.22)' }]} />}
        <Rim width={width} height={height} radius={radius} />
      </>
    )
  }
  return (
    <>
      <View style={[styles.fill, shape, plain]} />
      {live && <BlurView pointerEvents="none" tint="dark" intensity={40} style={[styles.fill, shape, styles.clip]} />}
      <Rim width={width} height={height} radius={radius} />
    </>
  )
}

export default memo(Glass)

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill },
  plain: { backgroundColor: PLAIN },
  clip: { overflow: 'hidden' },
})
