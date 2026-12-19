// Dev links for screenshots and quick looks, since a simulator can't swipe:
//   ?demo=sun        trace the demo drawing on launch
//   ?wave=0.4        freeze a full wash at 40% of its timeline
//   ?preset=wetshore start from a preset (golden | dry | wetshore | darkwet)
//   ?p=wetness:0.9,sunHeight:40   set any params
//   ?panel&tab=Wet   open the control panel on a tab
//   ?stats           show the diagnostics overlay
//   ?slowmo=0.25     run the sea in slow motion (for filming it frame by frame)
//   ?stick=held      start with the stick in hand
//   ?save            save a photo once the first frames are drawn (logs the result to Metro)
// Web reads location.search; Expo Go reads the launch URL (exp://host:port/--/?demo=sun).
import { Linking, Platform } from 'react-native'

export function parseLinks(url) {
  const out = {}
  if (!url || !url.includes('?')) return out
  const q = url.slice(url.indexOf('?') + 1).split('#')[0]
  for (const part of q.split('&')) {
    if (!part) continue
    const i = part.indexOf('=')
    const k = decodeURIComponent(i < 0 ? part : part.slice(0, i))
    const v = i < 0 ? true : decodeURIComponent(part.slice(i + 1))
    out[k] = v === '' ? true : v
  }
  if (typeof out.p === 'string') {
    const set = {}
    for (const kv of out.p.split(',')) {
      const [k, v] = kv.split(':')
      if (k && v !== undefined && !Number.isNaN(Number(v))) set[k] = Number(v)
    }
    out.p = set
  }
  return out
}

export async function readDevLinks() {
  if (Platform.OS === 'web') return parseLinks(typeof window !== 'undefined' ? window.location.href : '')
  try {
    return parseLinks(await Linking.getInitialURL())
  } catch {
    return {}
  }
}
