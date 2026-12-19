// What a prototype gets when it imports react-native-safe-area-context
// (metro.config.js redirects those imports here).
//
// Everything is the real package except SafeAreaProvider, which becomes a
// plain full-size View. A nested native provider would measure itself while
// the hub's stage is scaled down to a card (insets of 0) and keep those
// insets after the stage reaches full screen. Passing through means
// useSafeAreaInsets() and useSafeAreaFrame() read the hub's root provider,
// which measures the full window and never moves.
import { StyleSheet, View } from 'react-native'

export * from 'react-native-safe-area-context'

export function SafeAreaProvider({
  children,
  style,
  // The real provider's measuring props; the root provider already has them.
  initialMetrics: _initialMetrics,
  initialSafeAreaInsets: _initialSafeAreaInsets,
  ...rest
}) {
  return (
    <View style={[styles.fill, style]} {...rest}>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({ fill: { flex: 1 } })
