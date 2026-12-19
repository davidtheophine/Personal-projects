// Dev tool: send what the GPU actually drew to the Mac (scripts/phone-frames.mjs writes PNGs to
// .context/phone/), so on-device rounds aren't blind. Uses the Metro host the app was loaded from.
import Constants from 'expo-constants'
import { Platform } from 'react-native'

export const FRAME_PORT = 8097

export function frameServerUrl() {
  if (Platform.OS === 'web') {
    return typeof location !== 'undefined' ? `${location.protocol}//${location.hostname}:${FRAME_PORT}` : null
  }
  const hostUri =
    (Constants.expoConfig && Constants.expoConfig.hostUri) ||
    (Constants.expoGoConfig && Constants.expoGoConfig.debuggerHost) ||
    ''
  const host = hostUri.split(':')[0]
  return host ? `http://${host}:${FRAME_PORT}` : null
}

function toBase64(bytes) {
  let s = ''
  const CHUNK = 0x8000
  for (let i = 0; i < bytes.length; i += CHUNK) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK))
  }
  return btoa(s)
}

export async function sendFrame(capture, label = 'frame') {
  const url = frameServerUrl()
  if (!url) throw new Error('No dev host to send to')
  const images = ['overview', 'crop'].map((name) => ({
    name,
    w: capture[name].w,
    h: capture[name].h,
    rgba: toBase64(capture[name].data),
  }))
  const res = await fetch(url + '/frame', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ label, platform: Platform.OS, probe: capture.probe, images }),
  })
  if (!res.ok) throw new Error(`frame server said ${res.status}`)
  return url
}
