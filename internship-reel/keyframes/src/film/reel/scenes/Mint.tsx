import type { CSSProperties, ReactNode } from "react"
import { Browser, H, Still, Video, W, Words } from "../kit"
import { cue, endOf, centre, HANDOFF, LINE, LIT, LIT_QUIET, MARK, PAPER, piece, T } from "../shared"
/** where this scene ends: where the next one in ORDER starts */
const END = endOf("mint")
import type { Scene } from "../shared"
import { drag, FilmChip, FilmModeSwitch, FilmRange, FilmSegmented, FilmSwitch, MintScope, segPill } from "./mint/Components"

/*
 * F: Mint, the design system, straight after the interactions. Light and dark, nothing ever still:
 *  1. The mark. The montage's last phone, a light shape centred on its dark ground and still pulling back, cuts to
 *     the Mint mark on the frame's centre (MARK), white on Mint's own dark: his intro film at the moment its round,
 *     three-lobed mark is whole, its tones turned over. The camera carries the montage's pull-back across the cut and
 *     eases it through zero into a push (one current, no reversal on the cut). The frame flips to paper on one frame,
 *     the way his theme switch flips a page, and the mark buds into the full mark and gathers into the "Mint DS"
 *     lockup as the push gathers speed into the cut. "Worked on Mint, the design system."
 *  2. His Mint components, live (scenes/mint, from his portfolio), each one whole and centred in the frame, its moving
 *     part (knob, chip, pill, thumb) the same height (D) at every cut, on one row, cut on the act. A switch's knob
 *     runs right and stops inside the chip that's picked next; a segmented control's pill under that chip runs left;
 *     a range's thumb is grabbed where the pill stopped and dragged right to where the theme switch's pill waits; that
 *     pill runs right and turns the stage, and every token on it, dark; in the dark a switch's knob, stretched to the
 *     same edge, gathers into it; the theme switch, there, brings the light back. "Components, in light and dark."
 *     The camera drifts back about the frame's centre at the montage's rate.
 *  3. Match cut: where the theme switch's pill stopped, a swatch of the same height, Sky's fg/L40, on his token page;
 *     the camera pulls back from it to the whole window, Sky, Lilac and the top of Aubergine, still pulling back at
 *     the end. "Tokens audited, named and consolidated."
 */

/** Mint's own dark surface, for the open and the pass in the dark */
const DARK = "#1c1c1c"
/** The ramps page's own ground */
const RAMP_GROUND = "rgb(242 241 245)"

const t0 = T.mint

/* --- 1 · the mark and the lockup --------------------------------------------------------------------------------- */

const INTRO = { src: "features/mint/mint-intro.mp4", w: 1920, h: 1080, dur: 17.4, fps: 30 }
/** The intro from 4.95 s: its round mark, three lobes, whole and sharp (it comes into focus by 4.93), centred, 331 px
    wide (measured on the frame). At 5.0 it starts to bud into the full mark; that gathers into the lockup by 6.53,
    and the type has risen into place by its frame 206 (6.87 s). The film holds that frame (HOLD) and carries the
    intro's own push on itself */
const BUILD_FROM = 4.95
const HOLD = 206
const ROUND_MARK = { cx: 960.2, cy: 539.5, w: 331 }
/* The intro's own push, de-stepped. It zooms about the frame's centre, but only 30 times a second, while the camera
   here moves on every painted frame (60 or 120 Hz live): together the lockup grew in a stagger, about 1.1‰ then
   2.3‰ on alternate frames. So it's measured frame to frame on the mark (rigid from frame 196): `ln` is each frame's
   ln(scale) against frame 196, in ‰, and `fit` a smooth curve through them (a least-squares quadratic in the frame
   index from 196, within 0.07‰ of every frame). Each frame on screen is scaled from its own measured size to the
   curve's at that instant, so the push grows the same on every painted frame; after HOLD the curve carries on at its
   end rate (0.023 /s), the push the film used to take from the frames it no longer shows */
const PUSH = { from: 196, ln: [0, 0.447, 0.827, 1.217, 1.622, 2.218, 2.792, 3.383, 4.021, 4.753, 5.473], fit: [0.050818, 0.321724, 0.022076] }
const pushLn = (x: number) => {
  const [a, b, c] = PUSH.fit
  const u = Math.min(x, HOLD) - PUSH.from
  return (a + b * u + c * u * u + Math.max(0, x - HOLD) * (b + 2 * c * (HOLD - PUSH.from))) / 1000
}
/** The intro at film time t: the frame on screen (seeked to its centre, so no seek ever lands between two frames) and
    the scale that takes it from its own push to the smooth one */
function introAt(t: number) {
  const x = (BUILD_FROM + (t - t0)) * INTRO.fps
  const frame = Math.min(HOLD, Math.floor(x))
  const own = frame >= PUSH.from ? Math.exp(pushLn(x - 0.5) - PUSH.ln[frame - PUSH.from] / 1000) : 1
  return { time: (frame + 0.5) / INTRO.fps, own }
}
/** The open, on dark: the intro's tones turned over (its paper, 243, inverts to 12; a screen of 17 lifts that to
    DARK's 28; its black mark goes white), until the frame flips to paper */
const FLIP = t0 + 0.3
const INVERT_LIFT = "rgb(17 17 17)"
/* The camera on the intro: a zoom about the mark's centre, held on MARK, the mark MARK.d wide (1.03 ×) at the cut.
   It carries the montage's pull-back across the cut (HANDOFF.lnRate at t0, as the montage's phone was still moving),
   then its speed in ln(scale) eases up through zero on a raised cosine (never a stop) to V1 at CUT_A: the push in,
   moving fastest as it cuts. With the intro's push, at most 1.15 × its pixels */
const K0 = MARK.d / ROUND_MARK.w
const CUT_A = t0 + 2.5
const VA = HANDOFF.lnRate
const V1 = 0.084
const UA = CUT_A - t0
const lockScale = (t: number) => {
  const u = Math.min(UA, Math.max(0, t - t0))
  return K0 * Math.exp(VA * u + (V1 - VA) * (u / 2 - (UA / (2 * Math.PI)) * Math.sin((Math.PI * u) / UA)))
}
/** When the intro's camera turns from the montage's pull-back to the push (its rate crosses zero) */
const TURN = t0 + (UA / Math.PI) * Math.acos(1 - (2 * -VA) / (V1 - VA))
const LINE_A = t0 + 0.45

/* --- 2 · the components ------------------------------------------------------------------------------------------ */

/** The moving part's height on screen at every cut (the knob drawn 5 ×; every component's type under the line's 46 px:
    the chips' 45, the segmented control's 39), and the row they all sit on */
const D = 116
const Y = 590
/** The shots: how long each holds (never under 0.5 s) and when, inside it, it's used (the click, the grab). The light
    ones come a little faster each time; the theme switch holds in the dark; the light comes back. The dark switch is
    cut into a beat late, its knob already stretched to the far edge, where the theme switch's pill just stopped */
const SHOTS = [
  { id: "switch", dur: 0.62, act: 0.1, label: "Switch" },
  { id: "chip", dur: 0.56, act: 0.08, label: "Chip" },
  { id: "segmented", dur: 0.52, act: 0.06, label: "Segmented control" },
  { id: "range", dur: 0.5, act: 0.05, label: "Range" },
  { id: "to-dark", dur: 0.66, act: 0.08, label: "Theme switch: dark" },
  { id: "switch-dark", dur: 0.5, act: -0.12, label: "Switch, dark" },
  { id: "to-light", dur: 0.54, act: 0.06, label: "Theme switch: light" },
] as const
type ShotId = (typeof SHOTS)[number]["id"]
const STARTS = SHOTS.reduce<number[]>((s, _, i) => [...s, i ? s[i - 1] + SHOTS[i - 1].dur : CUT_A], [])
const shotOf = (id: ShotId) => SHOTS.find((s) => s.id === id)!
const startOf = (id: ShotId) => STARTS[SHOTS.findIndex((s) => s.id === id)]
const actOf = (id: ShotId) => startOf(id) + shotOf(id).act
/** how long after its act a shot is cut away from */
const heldFor = (id: ShotId) => shotOf(id).dur - shotOf(id).act
const CUT_B = STARTS[SHOTS.length - 1] + SHOTS[SHOTS.length - 1].dur
const DARK_ON = actOf("to-dark")
const DARK_OFF = actOf("to-light")
const LINE_B = CUT_A + 0.1

/* Every component is whole and centred in the frame: its box's centre on W / 2 at every frame, laid out so (the chip
   row re-centres itself as the picked chip grows its tick). So where each moving part sits follows from its own
   layout, in its component's px (mint.css): each one's height, its box's width, and its part's offset from the box's
   centre. The segmented track is content-box, 50 tall, so its pill is 42; the theme switch's track is 36, its pill a
   30 px circle */
const KNOB = { h: 23.4, boxW: 52 }
const SEG = { h: 42, boxW: 3 * 72 + 8, opt: (i: number) => 4 + 72 * i + 36 }
const MODE = { h: 30, boxW: 2 * 30 + 6, opt: (i: number) => 3 + 30 * i + 15 }
const HEAD = { h: 18, w: 29 }
const RANGE_W = 160 // the range's row (his app's is 260: this keeps the track in frame at the thumb's size)
const CHIP_H = 36
const scaleFor = (h: number) => D / h
/** On the stage, how far right of the frame's centre each part is (a component's px times its scale) */
const segAt = (since: number) => (segPill(3, 1, 0, since).cx - SEG.boxW / 2) * scaleFor(SEG.h)
const modeAt = (back: boolean, since: number) => (segPill(2, +back, +!back, since, 30, 3).cx - MODE.boxW / 2) * scaleFor(MODE.h)
/** The range's value that puts its head `dx` right of the frame's centre */
const valueAt = (dx: number) => ((dx / scaleFor(HEAD.h) + RANGE_W / 2 - HEAD.w / 2) / (RANGE_W - HEAD.w)) * 100
/* The matches the centring keeps (it wins where they can't both hold):
   - the switch's knob runs right and stops inside the picked chip (Crypto), and that chip sits over the segmented
     control's pill, which runs left: the parts overlap across both cuts, the jumps clear, never a nudge;
   - the range's head is grabbed exactly where the pill stopped and dragged right to exactly where the theme switch's
     pill (on the sun) waits: its two values are solved for that, so both cuts are exact;
   - the theme switch's pill runs right to the moon; the dark switch opens with its knob stretched to the same far
     edge (a beat into its run) and gathers into it, then the theme switch opens on the moon, exactly there, and
     runs back to the sun */
const RANGE = { from: valueAt(segAt(heldFor("segmented"))), to: valueAt(modeAt(false, 0)), drag: 0.24 }
/** Where the light's pill stops, on the stage */
const PILL_END = W / 2 + modeAt(true, heldFor("to-light"))

/* One camera over all of them: a drift back about the frame's centre at the montage's steady rate, so a centred
   component stays centred */
const STAGE_RATE = HANDOFF.lnRate
const stageScale = (t: number) => Math.exp(STAGE_RATE * (t - CUT_A))
const onScreen = (x: number, y: number, k: number): [number, number] => [W / 2 + k * (x - W / 2), H / 2 + k * (y - H / 2)]

/** A component, its box centred on (W / 2, Y), drawn at s. `--film-s` lets mint.css draw textures (the range's noise)
    at their own pixel size, not blown up */
function Centred({ s, children }: { s: number; children: ReactNode }) {
  return (
    <div style={{ position: "absolute", left: W / 2, top: Y, width: "max-content", display: "flex", transformOrigin: "50% 50%", transform: `translate(-50%, -50%) scale(${s})`, "--film-s": s } as CSSProperties}>
      {children}
    </div>
  )
}

const RANGE_OPTS = [
  { value: "1M", label: "1M" },
  { value: "6M", label: "6M" },
  { value: "1Y", label: "1Y" },
]

/** One shot's component, in use: `since` is the time since its click (or grab) */
function Shot({ id, since }: { id: ShotId; since: number }) {
  switch (id) {
    case "switch":
    case "switch-dark":
      return (
        <Centred s={scaleFor(KNOB.h)}>
          <FilmSwitch since={since} label="Price alerts" />
        </Centred>
      )
    case "segmented":
      return (
        <Centred s={scaleFor(SEG.h)}>
          <FilmSegmented label="Range" from={1} to={0} since={since} options={RANGE_OPTS} />
        </Centred>
      )
    case "chip":
      // his row: Stocks, ETFs picked already, Crypto picked now, Cash
      return (
        <Centred s={scaleFor(CHIP_H)}>
          <div style={{ display: "flex", gap: 12 }}>
            <FilmChip>Stocks</FilmChip>
            <FilmChip selected>ETFs</FilmChip>
            <FilmChip since={since}>Crypto</FilmChip>
            <FilmChip>Cash</FilmChip>
          </div>
        </Centred>
      )
    case "range":
      return (
        <Centred s={scaleFor(HEAD.h)}>
          <div style={{ width: RANGE_W, display: "flex" }}>
            <FilmRange value={drag(since, RANGE.from, RANGE.to, RANGE.drag)} held={since} release={RANGE.drag} label="Volume" />
          </div>
        </Centred>
      )
    case "to-dark":
      return (
        <Centred s={scaleFor(MODE.h)}>
          <FilmModeSwitch since={since} />
        </Centred>
      )
    case "to-light":
      return (
        <Centred s={scaleFor(MODE.h)}>
          <FilmModeSwitch since={since} back />
        </Centred>
      )
  }
}

/* --- 3 · the ramps ----------------------------------------------------------------------------------------------- */

/** The page in the window, in the ramps image's px: its first eight steps (x 0–1530, the swatches 20–1509), from just
    above Sky's name to the top of Aubergine (y 680–1560: no warm ramps). The window is drawn at the page's own px
    and the camera scales the whole of it */
const PAGE = { x0: 0, x1: 1530, y0: 680, y1: 1560 }
const PAGE_W = PAGE.x1 - PAGE.x0
const BAR = Math.round(PAGE_W * 0.028) // the Browser's bar, as it draws it
const WIN_H = PAGE.y1 - PAGE.y0 + BAR
/** The page cropped to exactly what the window shows (mint-ramps-window: x 0–1530, y 680–1560 of mint-ramps-all,
    pixel for pixel). The camera used to redraw the whole 2280 × 3156 page at a new scale every frame, and live the
    browser now and then drew Sky's rows again under Lilac's; this 1530 × 880 crop is all it redraws now */
const RAMPS = { src: "features/mint/mint-ramps-window.png", w: PAGE_W, h: PAGE.y1 - PAGE.y0 }
/** The swatch the pill cuts to: Sky fg/L40 (#305FAA), 178 × 118 at x 582–759, y 876–993 (measured), in window px.
    With the pill stopped just left of centre, this one (a step left of L50) keeps the pull-back on the path it had,
    so the last 0.8 s, which the PRs scene matches on, are as they were (within about 1 px) */
const SWATCH = { x: 670.5 - PAGE.x0, y: 934.5 - PAGE.y0 + BAR, h: 118 }
/* The camera: at the cut the swatch is the pill, in its place at its height (0.976 ×); it pulls back to the whole
   window centred under the line at 0.82 ×, its speed in ln(scale) starting at the components' drift, rising, and
   still going at the end. A zoom about one point, so every point travels on a straight line */
const PILL_AT = onScreen(PILL_END, Y, stageScale(CUT_B))
const R0 = (D * stageScale(CUT_B)) / SWATCH.h
const R1 = 0.82
const WIN_END = { cx: W / 2, cy: 600 }
const RV = { a: STAGE_RATE, b: -0.03 }
const RT = END - CUT_B
const RB = (Math.log(R1 / R0) - ((RV.a + RV.b) / 2) * RT) / ((2 * RT) / Math.PI)
const rampScale = (t: number) => {
  const u = Math.min(RT, Math.max(0, t - CUT_B))
  return R0 * Math.exp(RV.a * u + ((RV.b - RV.a) * u * u) / (2 * RT) + RB * (RT / Math.PI) * (1 - Math.cos((Math.PI * u) / RT)))
}
const O0: [number, number] = [PILL_AT[0] - R0 * SWATCH.x, PILL_AT[1] - R0 * SWATCH.y]
const O1: [number, number] = [WIN_END.cx - (R1 * PAGE_W) / 2, WIN_END.cy - (R1 * WIN_H) / 2]
const RR = R1 / R0
const ZOOM_AT: [number, number] = [(O1[0] - RR * O0[0]) / (1 - RR), (O1[1] - RR * O0[1]) / (1 - RR)]
const LINE_C = CUT_B + 0.1

/** A layer mounted from `lead` s before its shot so its media is loaded and seeked by the cut, and shown only in it */
function Layer({ t, from, to, lead = 0.6, children }: { t: number; from: number; to: number; lead?: number; children: ReactNode }) {
  if (t < from - lead || t >= to) return null
  return <div style={{ position: "absolute", inset: 0, opacity: t >= from ? 1 : 0 }}>{children}</div>
}

function Mint({ t }: { t: number }) {

  // 1 · the intro's own time, held on the whole lockup just before it morphs; on dark until the flip
  const intro = introAt(t)
  const k1 = lockScale(t) * intro.own
  const inverted = t < FLIP

  // 2 · which shot, how long since its part was used, and whether the stage is dark
  let n = 0
  while (n < SHOTS.length - 1 && t >= STARTS[n + 1]) n++
  const shot = SHOTS[n]
  const since = t - STARTS[n] - shot.act
  const dark = t >= DARK_ON && t < DARK_OFF
  const k2 = stageScale(t)

  // 3 · the pull back from the swatch to the window
  const k3 = rampScale(t)
  const o3: [number, number] = [ZOOM_AT[0] + (k3 / R0) * (O0[0] - ZOOM_AT[0]), ZOOM_AT[1] + (k3 / R0) * (O0[1] - ZOOM_AT[1])]

  return (
    <div style={{ position: "absolute", inset: 0, background: dark ? DARK : PAPER, overflow: "hidden" }}>
      {/* 1 · the intro, its paper on our paper (or both turned over), its mark on MARK */}
      <Layer t={t} from={t0} to={CUT_A} lead={0}>
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: W,
            height: H,
            transformOrigin: `${ROUND_MARK.cx}px ${ROUND_MARK.cy}px`,
            // turned a ten-thousandth of a degree: an axis-aligned video layer has its place snapped to whole pixels
            // as it scales, so the lockup moved in 1 px jerks; turned by a hair, it's placed exactly
            transform: `translate(${MARK.cx - ROUND_MARK.cx}px, ${MARK.cy - ROUND_MARK.cy}px) scale(${k1}) rotate(0.0001deg)`,
            filter: inverted ? "invert(1)" : undefined,
          }}
        >
          <Video src={INTRO.src} time={intro.time} w={INTRO.w} h={INTRO.h} dur={INTRO.dur} />
        </div>
        {inverted && <div style={{ position: "absolute", inset: 0, background: INVERT_LIFT, mixBlendMode: "screen" }} />}
        <div style={centre(LINE.top)}>
          <Words t={t} at={LINE_A} text="Worked on Mint, the design system." lead={["Mint,"]} size={LINE.size} />
        </div>
      </Layer>

      {/* 2 · the components, live */}
      <Layer t={t} from={CUT_A} to={CUT_B} lead={0}>
        <MintScope dark={dark} style={{ position: "absolute", inset: 0, background: "transparent" }}>
          <div key={shot.id} style={{ position: "absolute", inset: 0, transformOrigin: `${W / 2}px ${H / 2}px`, transform: `scale(${k2})` }}>
            <Shot id={shot.id} since={since} />
          </div>
        </MintScope>
        <div style={{ ...centre(LINE.top), mixBlendMode: dark ? "plus-lighter" : undefined }}>
          <Words t={t} at={LINE_B} text="Components, in light and dark." lead={["Components,"]} size={LINE.size} ink={dark ? LIT : undefined} quiet={dark ? LIT_QUIET : undefined} />
        </div>
      </Layer>

      {/* 3 · the ramps, pulled back from one swatch (mounted early, unseen, so the cut lands on a loaded image) */}
      <Layer t={t} from={CUT_B} to={END}>
        <div style={{ position: "absolute", left: 0, top: 0, transformOrigin: "0 0", transform: `translate(${o3[0]}px, ${o3[1]}px) scale(${k3})` }}>
          <Browser w={PAGE_W} h={WIN_H} style={{ left: 0, top: 0 }}>
            <div style={{ position: "absolute", inset: 0, background: RAMP_GROUND, overflow: "hidden" }}>
              <Still src={RAMPS.src} w={RAMPS.w} h={RAMPS.h} style={{ left: 0, top: 0 }} />
            </div>
          </Browser>
        </div>
        <div style={centre(LINE.top)}>
          <Words t={t} at={LINE_C} text="Tokens audited, named and consolidated." lead={["Tokens"]} size={LINE.size} />
        </div>
      </Layer>
    </div>
  )
}

export const MINT: Scene = {
  id: "mint",
  label: "Mint",
  from: T.mint,
  to: END,
  Render: ({ t }) => <Mint t={t} />,
  beats: [
    { id: "r4-mint-line", t: CUT_A - 0.3, label: "Worked on Mint", note: "The montage's last phone cuts to the Mint mark, white on dark, on the frame's centre, the pull-back carried across the cut; the frame flips to paper; it buds and gathers into Mint DS as the push takes over. Worked on Mint, the design system." },
    { id: "r4-mint-components", t: startOf("range") + 0.25, label: "Components", note: "His Mint components, live, each whole and centred, matched on the moving part: switch knob, chip, segmented pill, range thumb." },
    { id: "r4-mint-dark", t: startOf("switch-dark") + 0.25, label: "Light and dark", note: "The theme switch turns the stage and every token dark; the switch in the dark; then light again. Components, in light and dark." },
    { id: "r4-mint-tokens", t: END - 0.4, label: "Tokens", note: "Match cut from the theme switch's pill to one swatch, pulling back to the ramps window. Tokens audited, named and consolidated." },
  ],
  moves: [
    piece("m-mint-lockup", t0, CUT_A, "Carry the pull-back, then push in on the mark and the lockup", `${K0.toFixed(3)} → ${(lockScale(CUT_A - 1e-3) * introAt(CUT_A - 1e-3).own).toFixed(2)} ×, about the mark at MARK; its speed in ln(scale) ${VA} (the montage's) at the cut, through zero at ${TURN.toFixed(2)} s, ${V1}/s as it cuts`),
    piece("m-mint-stage", CUT_A, CUT_B, "Drift back over the components", `${STAGE_RATE}/s in ln(scale), the montage's rate, one move under all seven cuts`),
    piece("m-mint-window", CUT_B, END, "Pull back from a swatch to the window", `${R0.toFixed(3)} → ${R1} ×, about one point, speed rising from the drift and still ${RV.b}/s at the end`),
  ],
  words: [
    piece("w-mint-worked", LINE_A, CUT_A, "Worked on Mint, the design system.", "Lead: Mint"),
    piece("w-mint-components", LINE_B, CUT_B, "Components, in light and dark.", "Lead: Components. Turns light in the dark"),
    piece("w-mint-tokens", LINE_C, END, "Tokens audited, named and consolidated.", "Lead: Tokens"),
  ],
  footage: [
    piece("f-mint-intro", t0, CUT_A, "Mint intro film", `mint-intro.mp4 ${BUILD_FROM}–${((HOLD + 1) / INTRO.fps).toFixed(2)} s, then its frame ${HOLD} held, its push de-stepped and carried on; inverted on dark until ${FLIP.toFixed(2)}`),
    ...SHOTS.map((s, i) => piece(`f-mint-${s.id}`, STARTS[i], STARTS[i] + s.dur, s.label, "Live Mint component (scenes/mint, from his portfolio), centred")),
    piece("f-mint-ramps", CUT_B, END, "Sky, Lilac and Aubergine ramps", `mint-ramps-window (the window's crop of mint-ramps-all), eight steps each, ${R0.toFixed(2)} → ${R1} ×`),
  ],
  cues: [
    cue("c-mint-in", T.mint, "cut", "the montage's last phone cuts to the Mint mark on dark"),
    cue("c-mint-flip", FLIP, "flip", "the frame flips from dark to paper"),
    cue("c-mint-lockup", CUT_A - 0.6, "whoosh", "the mark gathers into Mint DS, the push speeding into the cut"),
    // each part on the frame it's seen used: the dark switch is cut into after its press, so its sound is on the cut;
    // the range is a drag, its head held and travelling for RANGE.drag
    ...SHOTS.map((s) =>
      s.id === "range"
        ? piece(`c-mint-${s.id}`, actOf(s.id), actOf(s.id) + RANGE.drag, "drag", `${s.label}: the head grabbed and dragged, let go at ${RANGE.drag} s`)
        : cue(`c-mint-${s.id}`, Math.max(actOf(s.id), startOf(s.id)), s.id.startsWith("to-") ? "switch" : "click", `${s.label}: the part is used`),
    ),
    cue("c-mint-tokens", CUT_B, "cut", "the theme switch's pill cuts to one swatch of the ramps"),
  ],
}
