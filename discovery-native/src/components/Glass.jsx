import { StyleSheet } from 'react-native'
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect'
import { BlurView } from 'expo-blur'

// A dark glass surface that fills its parent: Liquid Glass on iOS 26+, a system blur
// material before that. Give it the parent's corner radius.
const LIQUID_GLASS = isLiquidGlassAvailable() && isGlassEffectAPIAvailable()

export default function Glass({ radius }) {
  const shape = { borderRadius: radius }
  return LIQUID_GLASS ? (
    <GlassView glassEffectStyle="regular" colorScheme="dark" style={[styles.fill, shape]} />
  ) : (
    <BlurView tint="systemChromeMaterialDark" intensity={80} style={[styles.fill, styles.edge, shape]} />
  )
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  edge: { borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.14)' },
})
