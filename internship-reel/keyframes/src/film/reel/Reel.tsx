import { createElement } from "react"
import type { Audience } from "../../reel/types"
import type { Film, FilmSound, Lane } from "../film"
import { renderMusic } from "../music/engine"
import { trackOf, TRACKS } from "../music/tracks"
import type { FilmTimes } from "../music/tracks"
import { mixOf, spanOf } from "../sound/mix"
import { scoreOf, UNDER_MUSIC } from "../sound/score"
import { BUSES, creditOf, SOUND } from "../sound/sounds"
import { H, useWealthsimpleSans, W } from "./kit"
import { ACTIVE_TRADER } from "./scenes/ActiveTrader"
import { END } from "./scenes/End"
import { MINT } from "./scenes/Mint"
import { MONTAGE_SCENE } from "./scenes/Montage"
import { OPEN } from "./scenes/Open"
import { PRS } from "./scenes/Prs"
import { PRS_TIMELINE } from "./scenes/PrsTimeline"
import { WATCHLISTS } from "./scenes/Watchlists"
import { piece, T } from "./shared"
import type { Scene } from "./shared"

/**
 * Round 4: one film, a showreel of his eight months, cut like a launch ad. Each scene is its own file in scenes/ and
 * owns its span of the clock (shared.ts): open · the interactions, one phone in one place, match cuts · 35 pull
 * requests · custom watchlists on web and mobile · Active Trader benefits · Mint, the design system · the end.
 * Every frame is a pure function of t (seconds).
 */
/** The 35 PRs beat in versions, each its own film (#/film/reel-<id>), picked by round 4's "35 PRs" pill; the
    default is the film #/film/reel */
export const PRS_VERSIONS = { timeline: PRS_TIMELINE, orb: PRS } as const
export type PrsVersion = keyof typeof PRS_VERSIONS
export const PRS_DEFAULT: PrsVersion = "timeline"
const scenesWith = (prs: Scene): Scene[] => [OPEN, MONTAGE_SCENE, MINT, prs, WATCHLISTS, ACTIVE_TRADER, END]

/** How long before its first frame the next scene is drawn, hidden, at that first frame. Its clips load and seek there
    before the cut, and the same elements (kept by key) are on screen after it. Seeked renders wait for every video,
    but a player in real time doesn't: a clip that only mounts on the cut shows blank for about half a second while
    it loads (the watchlists window did, from 29.04 to 29.49). */
const WARM = 1.2

export function Reel({ t, audience, scenes: SCENES }: { t: number; audience: Audience; scenes: Scene[] }) {
  useWealthsimpleSans()
  const pub = audience === "public"
  const i = Math.max(0, SCENES.findIndex((s) => t >= s.from && t < s.to))
  const scene = t >= T.length ? SCENES[SCENES.length - 1] : SCENES[i]
  const next = SCENES[SCENES.indexOf(scene) + 1]
  const warm = next && next.from - t <= WARM ? next : undefined
  return (
    <div className="frame" style={{ width: W, height: H, background: "#fff", overflow: "hidden", position: "relative" }}>
      {SCENES.map((s) =>
        s === scene ? (
          <div key={s.id} style={{ display: "contents" }}>
            {s.Render({ t, pub })}
          </div>
        ) : s === warm ? (
          <div key={s.id} aria-hidden style={{ display: "contents", visibility: "hidden" }}>
            {s.Render({ t: s.from, pub })}
          </div>
        ) : null,
      )}
    </div>
  )
}

const lanesOf = (SCENES: Scene[]): Lane[] => [
  { id: "scenes", label: "Scenes", pieces: SCENES.map((s) => piece(`s-${s.id}`, s.from, s.to, s.label)) },
  { id: "moves", label: "Moves", pieces: SCENES.flatMap((s) => s.moves ?? []) },
  { id: "words", label: "Words", pieces: SCENES.flatMap((s) => s.words ?? []) },
  { id: "footage", label: "Footage", pieces: SCENES.flatMap((s) => s.footage ?? []) },
]

/** The film's times, as a track (music/tracks.ts) reads them: its cuts, scenes, words, moves, footage and cues */
function timesOf(SCENES: Scene[]): FilmTimes {
  const lanes = Object.fromEntries(lanesOf(SCENES).map((l) => [l.id, l.pieces]))
  const cues = SCENES.flatMap((s) => s.cues ?? [])
  const by = new Map(cues.map((c) => [c.id, c]))
  const cuts = [...new Set([...lanes.scenes, ...lanes.footage].map((p) => Math.round(p.from * 1000) / 1000))].filter((t) => t > 0).sort((a, b) => a - b)
  return { length: T.length, cuts, scenes: lanes.scenes, moves: lanes.moves, words: lanes.words, footage: lanes.footage, cue: (id) => by.get(id), cues }
}

/** The film's sound: the score on its scenes' cues, a lane per bus (each hit a clip, as long as it sounds), and the mix
    (the effects alone, or under a track). Until there are sounds (node scripts/sfx.mjs), the cues themselves, on a lane
    of their own */
function soundOf(SCENES: Scene[]): { lanes: Lane[]; sound?: FilmSound } {
  const cues = SCENES.flatMap((s) => s.cues ?? [])
  const hits = scoreOf(cues, T.length)
  const times = timesOf(SCENES)
  if (!hits.length) return { lanes: [{ id: "cues", label: "Sound cues", pieces: cues }] }
  const cue = new Map(cues.map((c) => [c.id, c]))
  const lanes: Lane[] = BUSES.map((b) => ({
    id: `sound-${b.id}`,
    label: b.label,
    pieces: hits
      .filter((h) => (h.bus ?? SOUND.get(h.sound)!.bus) === b.id)
      .map((h) => {
        const s = SOUND.get(h.sound)!
        const { start, to } = spanOf(h, s)
        const on = cue.get(h.cue)
        const detail = [on ? `on ${on.detail ?? on.label}, ${h.at.toFixed(3)} s` : null, `${s.key} at ${h.lufs} LUFS`, creditOf(s.source)].filter(Boolean).join(" · ")
        return { id: h.id, from: Math.max(0, start), to: Math.min(T.length, to), label: s.name, detail }
      }),
  }))
  // with a track: the effects at their own level (not lifted), under its stems, the whole levelled
  const mix: FilmSound["mix"] = async (onStep, track) => {
    const tr = trackOf(track)
    if (!tr) return mixOf(hits, T.length, "", onStep)
    const music = await renderMusic(tr.music(times), T.length, "", onStep)
    return mixOf(scoreOf(cues, T.length, { lift: UNDER_MUSIC }), T.length, "", onStep, { music, span: tr.span })
  }
  const tracks = TRACKS.map((tr) => ({ key: tr.key, name: tr.name, mood: tr.mood, span: tr.span, buses: tr.buses, sections: tr.sections(times) }))
  return { lanes, sound: { lanes: BUSES.map((b) => ({ lane: `sound-${b.id}`, bus: b.id })), hits, tracks, times, mix } }
}

const reelWith = (id: string, prs: Scene): Film => {
  const scenes = scenesWith(prs)
  const { lanes, sound } = soundOf(scenes)
  return { id, length: T.length, beats: scenes.flatMap((s) => s.beats), lanes: [...lanesOf(scenes), ...lanes], render: (t, audience) => createElement(Reel, { t, audience, scenes }), sound }
}
export const REEL: Film = reelWith("reel", PRS_VERSIONS[PRS_DEFAULT])
/** Every version as its own film: reel-timeline, reel-orb (the Stack, a pile of the screens, was his "I don't like this pile idea": its files are in /tmp/reel-work/prs-stack) */
export const REEL_VERSIONS: Record<string, Film> = Object.fromEntries(Object.entries(PRS_VERSIONS).map(([k, prs]) => [`reel-${k}`, reelWith(`reel-${k}`, prs)]))
