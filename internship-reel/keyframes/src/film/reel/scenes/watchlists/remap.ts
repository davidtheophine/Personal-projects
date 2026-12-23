import { lerp } from "../../../kit"

/** Film time to a clip's time through keys [film t, clip t], straight between them, holding the ends */
export function remap(t: number, keys: [number, number][]) {
  if (t <= keys[0][0]) return keys[0][1]
  for (let i = 1; i < keys.length; i++) {
    const [a, x] = keys[i - 1]
    const [b, y] = keys[i]
    if (t <= b) return b === a ? y : lerp(x, y, (t - a) / (b - a))
  }
  return keys[keys.length - 1][1]
}
