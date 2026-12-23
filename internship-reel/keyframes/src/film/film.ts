import type { ReactNode } from "react"
import type { Audience } from "../reel/types"
import type { Mix } from "./sound/mix"
import type { Hit } from "./sound/score"
import type { Bus } from "./sound/sounds"
import type { FilmTimes } from "./music/tracks"

/** A keyframe: a moment the harness lists as a screen, and what happens at it */
export type Beat = { id: string; t: number; label: string; note: string }
/** A piece on one of the rig's lanes: what's on screen from when to when */
export type Piece = { id: string; from: number; to: number; label: string; detail?: string }
export type Lane = { id: string; label: string; pieces: Piece[] }

/** A film the rig can play: its length, keyframes, lanes, and its frame as a pure function of time */
export type Film = {
  id: string
  length: number
  beats: Beat[]
  lanes: Lane[]
  render: (t: number, audience: Audience) => ReactNode
  /** its sound, if it has any: some of `lanes` are its buses (a clip a piece), and the mix they play */
  sound?: FilmSound
}

/** A film's sound on the rig: which lanes are buses, the music it can play (the rig's Music switch), and the mix (its
    stems) that plays with the picture: the effects alone (lifted, to be judged as they are), or under a track */
export type FilmSound = {
  lanes: { lane: string; bus: Bus }[]
  hits: Hit[]
  tracks: TrackInfo[]
  /** the film's times, as a track reads them */
  times: FilmTimes
  mix: (onStep?: (done: number, of: number) => void, track?: string) => Promise<Mix>
}
/** A track as the rig shows it: its name, what it is, its stems' lanes and its sections */
export type TrackInfo = { key: string; name: string; mood: string; span: [number, number]; buses: [string, string][]; sections: Piece[] }

/** Every piece by id, with its lane's name */
export const piecesOf = (film: Film) => new Map(film.lanes.flatMap((l) => l.pieces.map((p) => [p.id, { ...p, lane: l.label }] as const)))
