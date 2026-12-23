/**
 * Helpers for writing a track: a tempo map that lands chosen beats on the picture, and notes by name.
 */
import { midiOf } from "./bank.js"

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
/** a note as a number (C4 = 60) and back */
export const midi = (note: string) => midiOf(note)
export const noteOf = (m: number) => `${NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`
/** a note moved by semitones */
export const up = (note: string, semis: number) => noteOf(midiOf(note) + semis)

/**
 * A tempo map: beats (quarter notes, from 0) pinned to film times, each stretch between two pins at its own steady
 * tempo, so a pinned beat lands exactly on its cut. `anchors`: [beat, film s] in order. Past the last pin, the last
 * stretch's tempo goes on (or `bpm`, if there's one pin).
 *   const g = grid([[0, 3.4], [8, 7.2], [16, 11.0]]); g.at(4) // the film s of beat 4
 */
export function grid(anchors: [number, number][], bpm = 120) {
  if (!anchors.length) throw new Error("a grid needs a pin")
  const a = [...anchors].sort((p, q) => p[0] - q[0])
  const spb = (i: number) => (a.length < 2 ? 60 / bpm : (a[Math.min(i + 1, a.length - 1)][1] - a[Math.min(i, a.length - 2)][1]) / (a[Math.min(i + 1, a.length - 1)][0] - a[Math.min(i, a.length - 2)][0]))
  const seg = (b: number) => {
    let i = 0
    while (i < a.length - 2 && b >= a[i + 1][0]) i++
    return i
  }
  return {
    /** the film s of a beat (fractions for the off-beats: 0.5 an eighth, 0.25 a sixteenth) */
    at(b: number) {
      if (a.length < 2) return a[0][1] + (b - a[0][0]) * spb(0)
      if (b < a[0][0]) return a[0][1] + (b - a[0][0]) * spb(0)
      const i = seg(b)
      return a[i][1] + (b - a[i][0]) * spb(i)
    },
    /** the beat at a film s */
    beatAt(t: number) {
      if (a.length < 2) return a[0][0] + (t - a[0][1]) / spb(0)
      let i = 0
      while (i < a.length - 2 && t >= a[i + 1][1]) i++
      return a[i][0] + (t - a[i][1]) / spb(i)
    },
    /** the tempo (BPM) around a beat */
    bpm(b: number) {
      return 60 / spb(a.length < 2 ? 0 : seg(b))
    },
  }
}
