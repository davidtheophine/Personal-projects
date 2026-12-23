import type { Film } from "./film"
import { BEATS as P1_BEATS, LENGTH as P1_LENGTH, Post1 } from "./Post1"
import { LANES as P1_LANES } from "./tracks"
import { createElement } from "react"
import { REEL, REEL_VERSIONS } from "./reel/Reel"
import { REEL3 } from "./reel/Reel3"
import { wav } from "./sound/mix"
import type { Mix } from "./sound/mix"
import type { Hit } from "./sound/score"

/** Post 1, round 2's take (one continuous shot, 15 s) */
export const POST1: Film = { id: "1", length: P1_LENGTH, beats: P1_BEATS, lanes: P1_LANES, render: (t, audience) => createElement(Post1, { t, audience }) }

/** Every film by the id in its route (#/film/<id>) */
export const FILMS: Record<string, Film> = { "1": POST1, reel3: REEL3, reel: REEL, ...REEL_VERSIONS }

/* For scripts/render.mjs --sound: a film's sound mixed here (the same mix the rig plays), then each file fetched as
   base64, one at a time: "mix", or a bus's stem. Nothing on the page uses it */
type SoundReport = { peak: number; lufs: number; reduced: number; placed: Mix["placed"]; hits: Hit[]; files: string[] }
declare global {
  interface Window {
    /** (a track: the effects under it, at their own level, with its stems) */
    __reelSound?: (id: string, track?: string) => Promise<SoundReport>
    __reelSoundFile?: (name: string) => Promise<string>
    /** the film's times as a track reads them (scripts/music-render.mjs snapshots them) */
    __reelTimes?: (id: string) => unknown
  }
}
if (typeof window !== "undefined") {
  let last: Mix | null = null
  window.__reelTimes = (id) => FILMS[id]?.sound?.times
  window.__reelSound = async (id, track) => {
    const sound = FILMS[id]?.sound
    if (!sound) throw new Error(`the film ${id} has no sound`)
    last = await sound.mix(undefined, track)
    return { peak: last.peak, lufs: last.lufs, reduced: last.reduced, placed: last.placed, hits: sound.hits, files: ["mix", ...Object.keys(last.stems)] }
  }
  window.__reelSoundFile = async (name) => {
    if (!last) throw new Error("mix first")
    const ch = name === "mix" ? last.mix : last.stems[name]
    const url: string = await new Promise((done) => {
      const r = new FileReader()
      r.onload = () => done(r.result as string)
      r.readAsDataURL(new Blob([wav(ch) as Uint8Array<ArrayBuffer>]))
    })
    return url.slice(url.indexOf(",") + 1)
  }
}
