// One foreground-location permission request for the whole app, shared by useNearbyBars and
// useHeading.
//
// v1 had two problems here. Its heading hook started watchHeadingAsync without asking, on the
// theory that magHeading needs no permission, but expo-location 57/58's watchDeviceHeading
// throws without foreground permission (LocationModule.swift: ensureForegroundLocationPermissions),
// so on first launch the needle never moved. And two hooks each calling
// requestForegroundPermissionsAsync() at once raced: the loser came back not-granted. Here every
// caller awaits the same in-flight request; once it settles, the next call asks the OS again,
// which answers at once without a prompt.
import * as Location from 'expo-location'

let inflight = null

/** Resolves true when foreground location is granted. Never throws. */
export function requestLocationPermission() {
  if (!inflight) {
    inflight = (async () => {
      try {
        const res = await Location.requestForegroundPermissionsAsync()
        return res?.status === 'granted'
      } catch {
        return false
      }
    })()
    inflight.then(() => {
      inflight = null
    })
  }
  return inflight
}
