import { useEffect, useState } from 'react'
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import Phone from './src/phone/Phone'
import { nativeLaunchLink, webLaunchLink } from './src/dev/devLinks'
import { STAGE } from './src/phone/islandGeometry'

// The phone is authored on David's 402×874 iPhone 17 Pro screen (assets/home.png is it at 3x)
// and contain-fit to whatever it runs on: full-bleed on a 17 Pro, letterboxed in black elsewhere.
const DW = STAGE.width
const DH = STAGE.height

// Dev links set the first frame's state, so on the phone the launch URL is read before the
// stage mounts (it resolves in a few ms; the bottle's GL view is created once, at the right
// render scale). The web reads the page URL synchronously. Neither applies outside __DEV__.
const LAUNCH_WAIT_MS = 600

function useLaunch() {
  const [launch, setLaunch] = useState(() => webLaunchLink() ?? (__DEV__ ? null : {}))
  useEffect(() => {
    if (launch) return undefined
    let done = false
    const finish = (o) => {
      if (done) return
      done = true
      setLaunch(o || {})
    }
    nativeLaunchLink().then(finish)
    const id = setTimeout(() => finish({}), LAUNCH_WAIT_MS)
    return () => clearTimeout(id)
  }, [launch])
  return launch
}

export default function App() {
  const { width, height } = useWindowDimensions()
  const scale = Math.min(width / DW, height / DH)
  const launch = useLaunch()
  return (
    <GestureHandlerRootView style={styles.root}>
      <View style={styles.center}>
        <View style={[styles.stage, { transform: [{ scale }] }]}>{launch && <Phone launch={launch} />}</View>
      </View>
    </GestureHandlerRootView>
  )
}

const styles = StyleSheet.create({
  // web: no text selection or image-drag ghost while dragging on the phone with a mouse
  root: { flex: 1, backgroundColor: '#000', ...(Platform.OS === 'web' ? { userSelect: 'none', touchAction: 'none' } : null) },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  stage: { width: DW, height: DH, overflow: 'hidden', backgroundColor: '#000' },
})
