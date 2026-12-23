import { lerp, seg } from "../../kit"
import { CUTS, GROUND_POOL, STATUS_BAR } from "../data"
import type { Cut } from "../data"
import type { CSSProperties } from "react"
import { H, Label, W, Words } from "../kit"
import { fitShot, ShotPhone } from "../shot"
import { cue, endOf, HANDOFF, LABEL, LABEL_AT, LINE, LIT, LIT_QUIET, PHONE, piece, T } from "../shared"
/** where this scene ends: where the next one in ORDER starts */
const END = endOf("montage")
import type { Scene } from "../shared"

/**
 * B: the interactions. One phone, in one place (PHONE: centred, the screen 860 tall), and hard cuts: at each one the
 * screen and the ground change together, on the gesture. The order is set so one gesture hands to the next: a tap
 * lands where the next tap is, a swipe carries into a swipe. The cuts quicken from about 1 s to 0.5 s; the swipe
 * actions are grouped in the middle under two lines, one at a time. The camera pulls back at one steady rate the whole
 * way (HANDOFF.lnRate) and passes PHONE exactly at END, still moving; the last shot is bar-select at HANDOFF.clipAt,
 * which the PRs scene plays on in the same phone, so the cut into it doesn't show.
 */

/** Cuts re-encoded with a better window (scripts/montage-encode.mjs), with what CUTS would say about them */
/** `barTo`: the screen's top turns another colour at clip time `at` (a dark sheet arriving under the status bar): the
    drawn bar follows on that frame, over a band of the new colour covering the recording's top `pt` points */
type BarTo = { at: number; bar: string; pt: number }
type Extra = { dur: number; notes: string; base?: string; w?: number; h?: number; label?: string; light?: boolean; bar?: string; barTo?: BarTo }
const EXTRA: Record<string, Extra> = {
  "swipe-watch-swipe": { base: "swipe-watch", dur: 1.6, notes: "Long-pressToPeek.MP4 14.7–16.3 s: the SMCI row's swipe itself, then the star" },
  "gyro-wallet-green": { base: "gyro-wallet", dur: 1.7, notes: "Gyro-shop.MP4 13.8–15.5 s: purple, then the tap on Green (no brown)" },
  "trade-bloom-nvda": {
    base: "trade-bloom", dur: 1.8, w: 826, h: 1800,
    notes: "Trade Button/Screen Recording 2026-09-29 0.6–2.4 s: Trade blooming on the real NVIDIA page, without the harness (tabs, notes, toggle, Scrub)",
  },
  "word-burst-late": { base: "word-burst", dur: 1.3167, notes: "word burst when delete.mov 21.6–22.9 s: the July statement row bursts; no row names anyone" },
  "metal-card-clean": { base: "metal-card", dur: 1.8, notes: "card-shader.mov 1.4–3.2 s: the slider panel and its hint filled with the screen's black" },
  "laser-clean3": { base: "laser", dur: 2.2, notes: "laser-engraving.mov 1.05–3.25 s: the desktop cursor resting on Engrave's bolt removed (the bolt drawn again from a clean frame) and the one frame of the click ring repeated from the one before" },
  "swipe-up-sell-long": {
    base: "swipe-up-sell", dur: 1.5, w: 820, h: 1800, label: "Swipe up to sell", light: true,
    // the dark Sending order sheet slides up from the foot (clip 1.0–1.3) and reaches the bar at 1.217 (its top 67 pt
    // down, settling at 59): from that frame the bar is the sheet's black, not the order page's grey
    barTo: { at: 1.217, bar: "#0d0d0d", pt: 68 },
    notes: "swipe-to-sell.mov 5.45–6.95 s: the order sheet back to its top, swiped up, Sending order (no debug toggles; before the call page)",
  },
}

/**
 * The shots, in order. `d` is the shot's length; `a` the clip's time at the cut; `map` (shot s → clip s) speeds
 * through a still hold. `hit` is where the gesture is on the screen (0–1) and which way it goes, for the rig's notes.
 * The grounds are the pool's four (cool, no flower halo), never the same twice running.
 */
type Def = { id: string; d: number; a: number; ground: string; map?: [number, number][]; hit: string; tone?: string }
const DEFS: Def[] = [
  // taps, bottom right: Green → Trade → 10Y
  { id: "gyro-wallet-green", d: 0.95, a: 0.12, ground: "leaf-shadow", hit: "tap Green (0.85, 0.80)" },
  { id: "trade-bloom-nvda", d: 0.9, a: 0.22, ground: "deep-teal", hit: "tap Trade (0.81, 0.93), Options and Buy bloom up" },
  { id: "glance", d: 0.85, a: 0.14, ground: "misty-green", hit: "tap 10Y (0.88, 0.43), the digits roll up" },
  // a swipe left from the right edge, the letters falling, the receipt feeding down, the peek card scrubbing down
  { id: "word-burst-late", d: 0.8, a: 0.22, ground: "teal-blur", hit: "swipe left (0.85 → 0.5, 0.2), the row bursts, letters fall" },
  { id: "receipt", d: 0.8, a: 0.06, ground: "leaf-shadow", hit: "paper feeds down (0.5, 0.3 → 0.6)" },
  // the swipe actions
  {
    id: "peek", d: 0.95, a: 0.05, ground: "misty-green", hit: "hold ONDS (0.4, 0.3), scrub down to SMCI (0.4, 0.37)",
    map: [[0, 0.05], [0.3, 0.35], [0.55, 0.9], [0.77, 1.12], [0.95, 1.3]], // the card's still hold, played 2×
  },
  { id: "swipe-watch-swipe", d: 0.9, a: 0.08, ground: "deep-teal", hit: "SMCI swipes left (0.4, 0.38), the star fills" },
  {
    id: "swipe-account", d: 0.85, a: 0.25, ground: "leaf-shadow", hit: "the account pill swipes up (0.27, 0.95), twice",
    map: [[0, 0.25], [0.45, 0.7], [0.55, 1.12], [0.85, 1.42]], // two rolls, the still pill between them played fast
  },
  // held: the sheet back to its top, the swipe up 0.8 s in, and Sending order to the cut (real time: it's the claim)
  { id: "swipe-up-sell-long", d: 1.4, a: 0.06, ground: "misty-green", hit: "the sheet swipes up (0.5, 0.85), Sending order" },
  // the rest, quicker: sparks, light, the card turning, the line sweeping, the highlight stepping right
  { id: "laser-clean3", d: 0.55, a: 0.0, ground: "teal-blur", hit: "tap Engrave (0.5, 0.45), sparks travel right", tone: "saturate(0.35)" }, // gold sparks, cooled
  { id: "metal-card-clean", d: 0.5, a: 0.14, ground: "deep-teal", hit: "the light slides right (0.3 → 0.7, 0.22)", tone: "saturate(0)" }, // its warm brown tone, made steel
  { id: "card-flip", d: 0.45, a: 0.0, ground: "leaf-shadow", hit: "the card turns over (0.5, 0.3)" },
  { id: "ascii-card", d: 0.45, a: 0.55, ground: "teal-blur", hit: "the line sweeps right (0.46 → 0.84, 0.28)" },
  // the handoff: the highlight steps right 0.12 s in, and the clip is at HANDOFF.clipAt exactly at END
  { id: HANDOFF.clip, d: 0.65, a: 0, ground: "deep-teal", hit: "the highlight steps right (0.15 → 0.39, 0.29), then plays on into PRs" },
]

/**
 * What each shot's sound sits on: [clip s it shows on, what it is, what makes it, clip s it lasts to]. Each is the
 * recording's first changed frame for that event, measured frame by frame on the 60 fps cut (2026-12-22), so a sound
 * lands on the frame the UI reacts, not on the cut (most taps come a few frames to half a second after it). The film
 * times follow from the shot's own clock (filmAt), so a re-timed shot carries its sounds.
 */
type Sfx = [number, string, string, number?]
const SFX: Record<string, Sfx[]> = {
  "gyro-wallet-green": [[0.567, "tap", "Green pressed: the wallet turns green"]],
  "trade-bloom-nvda": [[0.567, "tap", "Trade pressed"], [0.6, "bloom", "Options and Buy bloom up", 0.75]],
  glance: [[0.317, "tap", "10Y pressed: the chart changes"], [0.35, "roll", "the percentages roll up", 0.62]],
  "word-burst-late": [[0.43, "swipe", "the July row swiped left"], [0.683, "burst", "the row bursts into letters, which fall", 1.02]],
  receipt: [[0.06, "feed", "the receipt feeds down", 0.86]],
  peek: [[0.25, "press", "ONDS held: its peek card pops up"], [1.083, "tick", "scrubbed down: the card turns to SMCI"]],
  "swipe-watch-swipe": [[0.15, "swipe", "the SMCI row swiped left"], [0.433, "glint", "the watchlist star fills"]],
  "swipe-account": [[0.367, "roll", "the account pill rolls up"], [1.217, "roll", "and rolls again"]],
  "swipe-up-sell-long": [[0.06, "scroll", "the sheet scrolls back to its top", 0.56], [0.86, "swipe", "the order sheet swiped up", 1.0], [1.03, "settle", "Sending order"]],
  "laser-clean3": [[0.0, "tap", "Engrave pressed"], [0.067, "sparks", "the laser's sparks travel right", 0.55]],
  "metal-card-clean": [[0.14, "shimmer", "the light slides across the steel card", 0.64]],
  "card-flip": [[0.033, "flip", "the card turns over: edge on at 0.167, settled at 0.33", 0.33]],
  "ascii-card": [[0.55, "sweep", "the line sweeps right, the card forming", 1.0]],
  [HANDOFF.clip]: [[0.5, "tick", "the highlight steps to the next bar"]],
}

type Shot = Def & { base: string; cut?: Cut; src: string; dur: number; w: number; h: number; light: boolean; bar: string | false; c0: number; c1: number; label: string }
const SHOTS: Shot[] = (() => {
  let at = T.montage
  const out = DEFS.map((d) => {
    const x = EXTRA[d.id]
    const base = x?.base ?? d.id
    const cut = CUTS.find((c) => c.id === base)
    const s: Shot = {
      ...d,
      base,
      cut,
      src: `cuts/${d.id}.mp4`,
      dur: x?.dur ?? (cut ? cut.to - cut.from : 2),
      w: x?.w ?? cut?.w ?? 850,
      h: x?.h ?? cut?.h ?? 1800,
      light: x?.light ?? cut?.ground === "light",
      bar: x?.bar ?? STATUS_BAR[base] ?? false,
      label: x?.label ?? cut?.label ?? d.id,
      c0: at,
      c1: at + d.d,
    }
    at += d.d
    return s
  })
  // the last holds to the scene's end, and shows the handoff frame there exactly
  const last = out[out.length - 1]
  last.c1 = END
  last.a = HANDOFF.clipAt - (END - last.c0)
  // its highlight steps (clip 0.57 s) 0.12 s after the cut in, as the ascii line sweeps; then the clip runs a little slow
  // (about 0.7×, over a settled screen) to reach HANDOFF.clipAt at END, so the recording's accordion (clip 1.1 s)
  // opens in the PRs scene's pull-back, never on the invisible cut
  last.map = [[0, 0.45], [END - last.c0, HANDOFF.clipAt]]
  return out
})()
const shotAt = (t: number) => SHOTS.find((s) => t >= s.c0 && t < s.c1) ?? SHOTS[SHOTS.length - 1]
const by = (id: string) => SHOTS.find((s) => s.id === id)!
const available = (s: Shot) => !!s.cut || !!EXTRA[s.id]

/** The clip's time in a shot: from `a` at 1×, or along the shot's map */
function clipTime(s: Shot, t: number) {
  const u = t - s.c0
  const m = s.map
  if (!m) return s.a + u
  for (let k = 0; k < m.length - 1; k++) if (u <= m[k + 1][0]) return lerp(m[k][1], m[k + 1][1], seg(u, m[k][0], m[k + 1][0]))
  return m[m.length - 1][1] + (u - m[m.length - 1][0])
}

/**
 * The camera: one steady pull-back, d(ln scale)/dt = HANDOFF.lnRate the whole way, so the phone is
 * exp(−lnRate · (END − t)) × PHONE: 1.12× at the cut in from white, exactly PHONE at END, and still moving, at
 * the rate the PRs scene carries on with. The ground, far behind, takes half the rate (1 at END).
 */
const camera = (t: number) => Math.exp(-HANDOFF.lnRate * (END - t))
const groundScale = (t: number) => Math.exp(-HANDOFF.lnRate * 0.5 * (END - t))

/** The two lines over the swipe actions: one at a time, on the ground beside the phone */
const LINES = [
  { text: "Swipe actions.", lead: ["Swipe"], at: by("peek").c0 + 0.12, out: by("swipe-watch-swipe").c1 - 0.36 },
  { text: "4× faster to an order.", lead: ["4×", "faster"], at: by("swipe-account").c0 + 0.08, out: by("swipe-up-sell-long").c1 - 0.36 },
]
/** A label only where the shot holds long enough to read it */
const LABEL_MIN = 0.6
/** Grounds pale at the label's corner (measured, bottom left): dark ink there; elsewhere white, added to the ground */
const PALE_FOOT = new Set(["misty-green"])

/**
 * Recordings whose own wide pill (the screen recording's) reaches 49 pt, past the kit status bar's solid part (46 pt):
 * its foot showed as a grey sliver through the bar's feather. A band of the bar's colour under it, solid to 51 pt.
 */
const PILL_FOOT = new Set(["gyro-wallet-green", "peek", "swipe-watch-swipe", "bar-select"])

/**
 * A montage shot's phone exactly as the montage draws it (shot.tsx's one phone, PHONE.w × PHONE.h, centred on PHONE):
 * the PRs scene draws its first phone with it (HANDOFF.clip) and the end its bookend, so both match by construction.
 * Keep this export (its name and props).
 */
export function MontageShot({ id, time, style }: { id: string; time: number; style?: CSSProperties }) {
  const s = by(id)
  const to = EXTRA[s.id]?.barTo
  const turned = to && time >= to.at ? to : undefined
  return (
    <ShotPhone src={s.src} w={s.w} h={s.h} time={available(s) ? time : undefined} dur={s.dur} bar={turned?.bar ?? s.bar} light={s.light} band={PILL_FOOT.has(s.id)} tone={s.tone} style={style}>
      {turned && <TopBand w={s.w} h={s.h} bar={turned.bar} pt={turned.pt} />}
      {s.bar && PILL_FOOT.has(s.id) && <PillFoot w={s.w} h={s.h} bar={s.bar} />}
    </ShotPhone>
  )
}

/**
 * shot.tsx's band is solid to 89% of (the gap above a short recording + its own 57 pt bar), so where there's a gap
 * (bar-select stands on the screen's foot, 38 px down) the feather starts above the pill's foot (49 pt) and shows it
 * as a grey sliver. This one is solid to the recording's 52 pt, wherever the recording sits, feathered over 6 pt.
 */
/** A band of `bar` over the recording's top `pt` points, wherever it sits on the screen, feathered over 6 pt */
function TopBand({ w, h, bar, pt }: { w: number; h: number; bar: string; pt: number }) {
  const f = fitShot(w, h)
  const u = f.vw / 393
  const solid = f.top + pt * u
  const end = solid + 6 * u
  return <div style={{ position: "absolute", left: 0, top: 0, width: PHONE.w, height: end, background: `linear-gradient(${bar} ${solid}px, ${bar}00 ${end}px)`, pointerEvents: "none" }} />
}

function PillFoot({ w, h, bar }: { w: number; h: number; bar: string }) {
  const f = fitShot(w, h)
  const pt = f.vw / 393
  const solid = f.top + 52 * pt
  const end = f.top + 58 * pt
  return <div style={{ position: "absolute", left: 0, top: 0, width: PHONE.w, height: end, background: `linear-gradient(${bar} ${solid}px, ${bar}00 ${end}px)`, pointerEvents: "none" }} />
}

const groundOf = (id: string) => GROUND_POOL.find((g) => g.id === id) ?? GROUND_POOL[0]

function Montage({ t }: { t: number }) {
  const s = shotAt(t)
  const g = groundOf(s.ground)
  const k = camera(t)
  // the lines sit in the space right of the phone's body (at its largest while they show), centred there
  const right = PHONE.cx + 260
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: "#111" }}>
      {g && (
        <img
          src={`${import.meta.env.BASE_URL}media/${g.src}`}
          alt=""
          draggable={false}
          style={{ position: "absolute", left: -40, top: -40, width: W + 80, height: H + 80, objectFit: "cover", transform: `scale(${groundScale(t)})`, transformOrigin: `${PHONE.cx + 40}px ${PHONE.cy + 40}px` }}
        />
      )}
      <div style={{ position: "absolute", inset: 0, transform: `scale(${k})`, transformOrigin: `${PHONE.cx}px ${PHONE.cy}px` }}>
        <MontageShot key={s.id} id={s.id} time={clipTime(s, t)} />
      </div>
      {LINES.map((l) =>
        t >= l.at - 0.01 && t < l.out + 0.4 ? (
          <div key={l.text} style={{ position: "absolute", left: right, right: 0, top: PHONE.cy - LINE.size * 0.6, display: "flex", justifyContent: "center" }}>
            <Words t={t} at={l.at} out={l.out} text={l.text} lead={l.lead} size={LINE.size} ink={LIT} quiet={LIT_QUIET} />
          </div>
        ) : null,
      )}
      {s.c1 - s.c0 >= LABEL_MIN && <Label key={s.id} text={s.label} t={t} at={s.c0 + 0.03} size={LABEL.size} ink={PALE_FOOT.has(s.ground) ? "rgb(11 11 11 / 0.8)" : LIT} style={LABEL_AT} />}
    </div>
  )
}

export const MONTAGE_SCENE: Scene = {
  id: "montage",
  label: "Interactions",
  from: T.montage,
  to: END,
  Render: ({ t }) => <Montage t={t} />,
  beats: [
    { id: "r4-montage-in", t: +(T.montage + 0.5).toFixed(2), label: "Hard cut in", note: "Hard cut from white to the phone, in its one place. Tap Green and the wallet re-skins; Trade blooms from the same spot." },
    { id: "r4-montage-swipes", t: +(LINES[0].at + 0.9).toFixed(2), label: "Swipe actions", note: "The swipe actions together, the line beside the phone: peek scrubs down onto SMCI, then SMCI swipes to the watchlist." },
    { id: "r4-montage-faster", t: +(LINES[1].at + 1.1).toFixed(2), label: "4× faster", note: "4× faster to an order (25 s to 6 s in his case study): swipe the account, swipe the order sheet up, Sending order." },
    { id: "r4-montage-rush", t: +(by("card-flip").c0 + 0.2).toFixed(2), label: "Quickest cuts", note: "Half-second cuts carrying a sweep to the right: sparks, light, the card turning, the card forming, then the highlight that plays on into the pull requests." },
  ],
  moves: [piece("m-montage-pull", T.montage, END, "Pull back", `one steady rate, d ln(scale)/dt = ${HANDOFF.lnRate}/s: ${camera(T.montage).toFixed(3)} → 1 at ${END} s, still moving`)],
  words: [
    ...LINES.map((l, i) => piece(`w-montage-line-${i}`, l.at, l.out + 0.35, l.text)),
    ...SHOTS.filter((s) => s.c1 - s.c0 >= LABEL_MIN).map((s) => piece(`w-${s.id}`, s.c0, s.c1, `• ${s.label}`)),
  ],
  footage: SHOTS.map((s) => piece(`f-${s.id}`, s.c0, s.c1, s.label, `${s.id}.mp4 from ${+s.a.toFixed(3)} s · ${s.hit}${EXTRA[s.id] ? ` · ${EXTRA[s.id].notes}` : ""}`)),
  // every gesture on the frame it shows (SFX); the first of a shot keeps the cut's id
  cues: SHOTS.flatMap((s) =>
    (SFX[s.id] ?? []).map(([c, what, detail, to], i) => {
      const id = i ? `c-${s.id}-${i}` : `c-${s.id}`
      return to === undefined ? cue(id, filmAt(s, c), what, detail) : piece(id, filmAt(s, c), Math.min(filmAt(s, to), s.c1), what, detail)
    }),
  ),
}

/** The film time a shot shows clip time c at: clipTime's inverse */
function filmAt(s: Shot, c: number) {
  const m = s.map
  if (!m) return s.c0 + (c - s.a)
  for (let k = 0; k < m.length - 1; k++) if (c <= m[k + 1][1]) return s.c0 + lerp(m[k][0], m[k + 1][0], seg(c, m[k][1], m[k + 1][1]))
  return s.c0 + m[m.length - 1][0] + (c - m[m.length - 1][1])
}
