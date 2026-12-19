import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context'

import Hub from './src/hub/Hub'

// The hub's root providers are the only native ones: each prototype's own
// SafeAreaProvider is a passthrough (see metro.config.js), and a nested
// GestureHandlerRootView is just a View on iOS.
export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <Hub />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
