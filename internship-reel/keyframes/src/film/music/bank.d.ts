/** bank.js's types: the music's recordings and instruments (the data is ported as it was, in JS) */
export type MusicSound = {
  key: string
  /** the instrument it's a note of (else a sound played by its key: a drum, a cymbal's swell, the hall) */
  inst?: string
  layer?: number
  rr?: number
  /** the note it sounds, and how far off it its recording is */
  note?: string
  cents?: number
  /** s from the file's start to what lands on the beat (else measured: its onset) */
  hit?: number
  len?: number
  fade?: number
  mono?: boolean
}
export type Instrument = {
  /** a note's level at a velocity (0 … 1): its loudest 400 ms, K-weighted LUFS */
  lufs: (v: number) => number
  layer: (v: number) => number
  attack?: number
  release?: number
  send?: number
  pan?: number
  bus: string
  lp?: (v: number) => number
  /** where in its attack a note is heard to start: the fraction of its first peak (0.1 unless said) */
  onset?: number
}
export const RATE: number
export const SOUNDS: MusicSound[]
export const INST: Record<string, Instrument>
export function midiOf(note: string): number
