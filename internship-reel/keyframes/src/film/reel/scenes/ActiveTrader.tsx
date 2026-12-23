import { Label, Video, Words } from "../kit"
import { centre, cue, endOf, LABEL, LABEL_AT, LINE, LIT, LIT_QUIET, piece, T } from "../shared"
import type { Scene } from "../shared"

/*
 * E: Active Trader, around the badges (the feature was paused: no screens, no benefit specifics). In the montage's
 * language: one badge in one place (where the watchlists phone was), on a plain dark surface, real light on real
 * metal and its shadow on the surface, and a hard cut every 0.5 s (on frames) through six of DAVID'S SAVED BADGES
 * (Dec 21: "all the badges feel the same… I had a saved list of badges, and I liked those designs"), each moving:
 * turning, or the light sweeping across it. Cut to cut they match in width and place; one camera push runs through
 * them all (+0.04/s in ln scale). The last, his gunmetal Cloisonné, turns away, speeding up, and the End cuts in on
 * it mid-turn.
 *
 * The six are picked to differ cut to cut in metal (champagne gold, black chrome, gunmetal, black and silver,
 * platinum), shape (hex, rosette, tall) and template (two-tone, cloisonné, token, guilloché). None reads blue (his
 * "anodised" accent is champagne), and the Seal is left out: it's the End coin's family.
 *
 * His saves are shown the way his lab shows them: migrate(item, owners) (ui/saved.ts), then the canvas view's
 * asDollar (canvas/dollar.ts): the dollar emblem and no words anywhere (the rim's words go, a band they sat on stays
 * plain metal, the back is bare), so no program name, route, count or name is on any face.
 *
 * Baked (at-scripts/badge_plan8.py → bake.mjs → badge_comp8.py) with the lab's own engine, a copy run in Chrome on
 * the Mac's GPU: each frame at its exact angle and light, supersampled 2×, at the film's scale, in the lab's dark rig
 * made half as warm (black chrome stays black, not brown or navy; silver stays silver), onto the surface with the
 * shadow its key light casts, the whole frame as one all-intra clip seeked by t.
 */

const END = endOf("at")
const SURFACE = "#1e1e1e" // the clip's surface as it plays (baked #1c1c1c), under it while it loads
const CLIP = { src: "features/active-trader/badges/at-badges-saved.mp4", w: 1920, h: 1080, dur: 3.1 } // the whole frame, surface and all
const FPS = 30
const at = (k: number) => +(T.at + k / FPS).toFixed(4) // the clip's frame k as film time
// the shots, 15 frames each and the last 18 (the cuts on frames), by his saved names
const SHOTS: { id: string; name: string; from: number; to: number; how: string }[] = [
  { id: "gold", name: "Two-tone in champagne gold, seigaiha scales", from: at(0), to: at(15), how: "a hex, black bands, champagne gold; turning right, the light riding it" },
  { id: "rosette", name: "Cloisonné rosette in rhodium, wave guilloché", from: at(15), to: at(30), how: "on black chrome, a rhodium plate; the light sweeps left to right" },
  { id: "token", name: "Token in gunmetal, seigaiha scales", from: at(30), to: at(45), how: "the tall one; turning right into the light" },
  { id: "guilloche", name: "Guilloché in black and silver, seigaiha scales", from: at(45), to: at(60), how: "a black ring, a spun silver plate; the light sweeps across and the plate flares" },
  { id: "platinum", name: "Two-tone rosette in platinum, seigaiha scales", from: at(60), to: at(75), how: "a black-chrome plate on platinum scales; turning back left" },
  { id: "gunmetal", name: "Cloisonné in gunmetal, wave guilloché", from: at(75), to: END, how: "a champagne plate on gunmetal; turning away from the light, 60°/s speeding to 220°/s at the cut" },
]
const RATE = 0.04
const F0 = 410 // the face's width at T.at, px
const LINE_OUT = END - 0.6

function ActiveTrader({ t }: { t: number }) {
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: SURFACE }}>
      {/* the clip's frame k is film time T.at + k/30: seek to the middle of it */}
      <Video src={CLIP.src} time={t - T.at + 1 / 60} dur={CLIP.dur + 0.04} w={CLIP.w} h={CLIP.h} />
      <div style={{ ...centre(LINE.top) }}>
        <Words t={t} at={T.at + 0.06} out={LINE_OUT} text="Active Trader benefits." lead={["Active", "Trader"]} size={LINE.size} ink={LIT} quiet={LIT_QUIET} />
      </div>
      <Label text="Status badge" t={t} at={T.at + 0.1} size={LABEL.size} ink={LIT} style={{ left: LABEL_AT.left, bottom: LABEL_AT.bottom }} />
    </div>
  )
}

export const ACTIVE_TRADER: Scene = {
  id: "active-trader",
  label: "Active Trader",
  from: T.at,
  to: END,
  // badges only: no screens and no benefit specifics, so the public cut is the same
  Render: ({ t }) => <ActiveTrader t={t} />,
  beats: [
    { id: "r4-at-in", t: +(T.at + 0.25).toFixed(2), label: "Badge in", note: "Hard cut on motion from the watchlists phone to the first of his saved badges where the phone was: champagne gold, turning. Active Trader benefits." },
    { id: "r4-at-cuts", t: +(SHOTS[2].from + 0.3).toFixed(2), label: "A badge a cut", note: "Hard cuts every 0.5 s through his saved badges, matched in width and place, each lit and moving, no two alike in a row." },
    { id: "r4-at-last", t: +(SHOTS[5].from + 0.15).toFixed(2), label: "The last badge", note: "His gunmetal Cloisonné with a champagne plate, turning away from the light." },
    { id: "r4-at-out", t: +(END - 0.1).toFixed(2), label: "Out mid-turn", note: "Still turning, speeding up, as the End cuts in." },
  ],
  moves: [
    piece("m-at-push", T.at, END, "Push in", `one steady rate, ${RATE}/s in ln scale, through every cut: the face ${F0} → ${Math.round(F0 * Math.exp(RATE * (END - T.at)))} px`),
    ...SHOTS.map((s) => piece(`m-at-${s.id}`, s.from, s.to, s.name, s.how)),
  ],
  words: [piece("w-at-line", T.at + 0.06, LINE_OUT + 0.35, "Active Trader benefits."), piece("w-at-label", T.at + 0.1, END, "• Status badge")],
  footage: SHOTS.map((s) => piece(`f-at-${s.id}`, s.from, s.to, `${s.name} (his saved badge)`, `badges/at-badges-saved.mp4 from ${(s.from - T.at).toFixed(3)} s`)),
  cues: [
    ...SHOTS.map((s, i) => cue(`c-at-cut-${i + 1}`, s.from, "tick", i === 0 ? "the hard cut in from the watchlists phone to the gold badge" : `the hard cut to ${s.name}`)),
    cue("c-at-glint-1", at(11), "shimmer", "the light rides onto the gold badge as it turns square"),
    cue("c-at-glint-2", at(23), "shimmer", "the swept light crosses the black-chrome rosette"),
    cue("c-at-glint-3", at(40), "shimmer", "the light catches the tall gunmetal token"),
    cue("c-at-glint-4", at(52), "shimmer", "the spun silver plate flares as the light crosses it"),
    cue("c-at-away", at(75), "whoosh", "the last badge turns away, speeding up (60 → 220°/s), into the End's cut at 36.9: start here, peak on the cut"),
  ],
}
