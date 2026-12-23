/**
 * The music: tracks the rig can play with the film (its Music switch), each its own song on the same picture. A track
 * reads the film's times (its cuts, scenes, words, moves and the scenes' cues, from the scenes themselves, so a
 * re-timed scene takes its music with it) and returns its events (engine.ts) and its sections (the rig's Music
 * lane, each a clip his notes can pin to).
 *
 * Round 1 (2026-12-22): three snippets, the open and the montage into Mint's mark, in three moods, for him to pick a
 * direction before one is written for the whole film.
 */
import type { Piece } from "../film"
import type { MusicEvent } from "./engine"
import { ENGINE } from "./tracks/engine"
import { PULSE } from "./tracks/pulse"
import { WEIGHT } from "./tracks/weight"

/** What a track writes to: the film's times */
export type FilmTimes = {
  length: number
  /** every cut, in order (s): the montage's, Mint's parts', the badges', the scenes' starts */
  cuts: number[]
  scenes: Piece[]
  moves: Piece[]
  words: Piece[]
  footage: Piece[]
  /** a scene's cue by id (shared.ts cue(): the frame an interaction lands on), e.g. "c-mint-in", "c-at-cut-3" */
  cue: (id: string) => Piece | undefined
  cues: Piece[]
}

export type Track = {
  key: string
  /** its name on the switch (a word or two) */
  name: string
  /** what it is, for the rig's note: its mood, key, tempo, ensemble */
  mood: string
  /** the stems, in the order the rig shows them: [bus, its lane's name] */
  buses: [string, string][]
  /** where it plays (s): a snippet is a stretch of the film */
  span: [number, number]
  sections: (f: FilmTimes) => Piece[]
  music: (f: FilmTimes) => MusicEvent[]
}

// (round 1's Drive, Anthem and Clockwork were "too silly": busy pizz, marimba, glock and harp; these are minimal and powerful)
export const TRACKS: Track[] = [PULSE, WEIGHT, ENGINE]
export const trackOf = (key: string | null | undefined) => TRACKS.find((t) => t.key === key)
