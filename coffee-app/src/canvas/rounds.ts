import { DIRECTIONS } from "../directions"
import { GROUPS, STANDARD_FRAMES, type FrameGroup, type FrameSpec } from "../directions/types"
import { R2_DIRECTIONS } from "../round2"
import { R2_FRAMES, R2_GROUPS } from "../round2/types"
import { CV_DIRECTIONS } from "../coffee"
import { CV_FRAMES, CV_GROUPS } from "../coffee/types"
import { R3_DIRECTIONS, R3_GROUPS } from "../round3"
import { R4_DIRECTIONS, R4_GROUPS } from "../round4"
import { R5_DIRECTIONS, R5_GROUPS } from "../round5"

/**
 * The canvas's rounds. Each is its own page of the same canvas, under its own route prefix, with its own directions,
 * groups and standard frames. Round 1 keeps the bare routes (/, /by-element, /d/<id>…) so its links still work;
 * round 2 lives under /r2 (/r2, /r2/by-element, /r2/d/<id>, /r2/row/<id>, /r2/frame/<id>/<frame>, /r2/phone/<id>).
 * Direction ids differ across rounds (round 2's start "r2-"), so votes and notes never mix.
 */
export type CanvasDirection = { id: string; name: string; frames: FrameSpec[] }
export type Round = {
  id: "r1" | "r2" | "r3" | "r4" | "r5"
  /** the route prefix: "" or "/r2" */
  prefix: string
  directions: CanvasDirection[]
  groups: FrameGroup[]
  standard: { id: string; name: string }[]
}

export const ROUND_1: Round = { id: "r1", prefix: "", directions: DIRECTIONS, groups: GROUPS, standard: STANDARD_FRAMES }
/** Round 2: Home in four directions, then the coffee seen eight ways (its own track, its rows under Home's) */
export const ROUND_2: Round = { id: "r2", prefix: "/r2", directions: [...R2_DIRECTIONS, ...CV_DIRECTIONS], groups: [...R2_GROUPS, ...CV_GROUPS], standard: [...R2_FRAMES, ...CV_FRAMES] }

/** Round 3: his own direction, a row per part of the app (the top sheet, the sentence…), a section per look */
export const ROUND_3: Round = { id: "r3", prefix: "/r3", directions: R3_DIRECTIONS, groups: R3_GROUPS, standard: [] }

/** Round 4: the whole app in his picks, a row per flow (first run, make me…, brewing…), a section per step */
export const ROUND_4: Round = { id: "r4", prefix: "/r4", directions: R4_DIRECTIONS, groups: R4_GROUPS, standard: [] }

/** Round 5: the app tied together by its menu, a row per flow, a section per step */
export const ROUND_5: Round = { id: "r5", prefix: "/r5", directions: R5_DIRECTIONS, groups: R5_GROUPS, standard: [] }

/** The round a route is in, and the route within it */
export function roundOf(path: string): { round: Round; rest: string } {
  if (path === "/r5" || path.startsWith("/r5/")) return { round: ROUND_5, rest: path.slice(3) || "/" }
  if (path === "/r4" || path.startsWith("/r4/")) return { round: ROUND_4, rest: path.slice(3) || "/" }
  if (path === "/r3" || path.startsWith("/r3/")) return { round: ROUND_3, rest: path.slice(3) || "/" }
  if (path === "/r2" || path.startsWith("/r2/")) return { round: ROUND_2, rest: path.slice(3) || "/" }
  return { round: ROUND_1, rest: path }
}
