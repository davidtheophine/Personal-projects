import type { CSSProperties, ReactNode } from "react"
import { GROUND_POOL, STATUS_BAR } from "../data"
import { Label, Video, Words } from "../kit"
import { beside, centre, cue, LABEL, LABEL_AT, LINE, LIT, LIT_QUIET, PHONE, piece, released, T } from "../shared"
import type { Scene } from "../shared"
import { ShotPhone } from "../shot"
import { useDecodedAhead } from "./end/ahead"
import { Ground } from "./watchlists/Ground"
import { remap } from "./watchlists/remap"

/*
 * D: custom watchlists, on web and mobile, on one light ground, a new list made once in each.
 *  1. Web: a hard cut from PR 35 (the watchlists window, the PRs scene's last focus) to that same page seen close: the
 *     tabs, New watchlist and where its popover opens, the page about 1.3× its source. New watchlist is pressed at
 *     once, "Energy" is typed, Create, and the Energy page comes into being: its tab, its empty state.
 *  2. A hard cut to the film's one phone (shot.tsx, at PHONE): "Growth" typed, Save, its spinner, and out on the
 *     Watchlists sheet rising with Growth ticked.
 * The camera (round 10, his note "just cut to its more zoomed-in state"): from the cut, only a slow push, one constant
 * cruise RC in ln(scale) about one fixed point, no spring, no ease, no settle; the phone carries the same cruise on.
 * The words don't move.
 */

const t0 = T.watch
const t1 = T.at
const ground = GROUND_POOL.find((g) => g.id === "teal-blur") ?? GROUND_POOL.find((g) => g.tone === "light") ?? GROUND_POOL[0]

/** The web clip: tabs-light.mp4 (1280 × 800, the whole page) 18.4–22.4 s, baked with the sidebar's dev pill, an
    earlier action's toast and the table's cut-off column painted out (scratch/bake-web.py) */
const WEB = { src: "features/watchlists/wl-web-page-create.mp4", w: 1280, h: 800, dur: 4.0 }
/** The phone clip: save-after.mp4 11.5–16.6 s (736 × 1600) */
const MOB = { src: "features/watchlists/wl-mobile-create-full.mp4", w: 736, h: 1600, dur: 5.1 }
const MOB_BAR = STATUS_BAR["wl-mobile-create"] ?? "#c5c5c5"

/** The cut to the phone, s after T.watch */
const U_CUT = 2.3
const CUT = t0 + U_CUT

/* web (clip s): New watchlist pressed 0.233, its popover in 0.267–0.367, an empty field, "Energy" typed 1.167–1.77,
   the field still, Create pressed 2.667 (its spinner to 3.13), the Energy page in 3.133–3.17 and its tab settling by
   3.53. The acts at 1×; the two still fields jumped over (equal film times: only the caret differs across them) */
const WEB_KEYS: [number, number][] = [
  [t0, 0.12], // the cut: the press 0.11 s in
  [t0 + 0.43, 0.55], // the press, the popover opening, its empty field
  [t0 + 0.43, 1.12], // (the still field, jumped)
  [t0 + 1.11, 1.8], // "Energy" typed
  [t0 + 1.11, 2.6], // (the still field, jumped)
  [t0 + 2.04, 3.53], // Create, its spinner, the Energy page and its tab
  [CUT, 3.79], // the empty state, read
]
/** The film time a web clip time plays at */
const webAt = (c: number) => {
  for (let i = 1; i < WEB_KEYS.length; i++) {
    const [a, x] = WEB_KEYS[i - 1]
    const [b, y] = WEB_KEYS[i]
    if (c <= y) return y === x ? b : a + ((c - x) / (y - x)) * (b - a)
  }
  return CUT
}
/* mobile (clip s): "G" in the field, "Growth" typed 2.63–2.77, the field still, Save pressed 3.5, the sheet and the
   keyboard down 3.67–3.97, its spinner, the Watchlists sheet rising 4.70–5.07 with Growth ticked. The acts at 1×, the
   still field quicker, the spinner 2× (it is small, and the dullest stretch); out while the sheet is still rising */
const MOB_KEYS: [number, number][] = [
  [CUT, 2.5],
  [CUT + 0.3, 2.8],
  [CUT + 0.43, 3.45],
  [CUT + 0.95, 3.97],
  [CUT + 1.3, 4.67],
  [t1, 5.04],
]
const SHEET = CUT + 1.3 + 0.03
/** The film time a phone clip time plays at */
const mobAt = (c: number) => {
  for (let i = 1; i < MOB_KEYS.length; i++) {
    const [a, x] = MOB_KEYS[i - 1]
    const [b, y] = MOB_KEYS[i]
    if (c <= y) return a + ((c - x) / (y - x)) * (b - a)
  }
  return t1
}
/** Each letter's first frame (clip s, measured frame by frame 2026-12-22): "Energy" on the web, "rowth" on the phone
    (its G was in the field already; the rest land a frame apart, as the clip's autocorrect fills them) */
const ENERGY = [1.167, 1.333, 1.367, 1.5, 1.667, 1.767]
const ROWTH = [2.633, 2.667, 2.7, 2.733, 2.767]

/*
 * The window and the camera. The page is laid out at its source size under the kit Browser's bar, and drawn at
 * S_IN × its source at the cut in (centred, its top TOP_IN under the line, its foot past the frame's: the sidebar's
 * bell just below it); from there one constant push RC about the pivot (PX, PY), its top reaching TOP_OUT by the cut to
 * the phone.
 */
const S_IN = 1.3 // the page at the cut in, over its source px
const RC = 0.04 // the push, d ln(scale)/dt, from the cut in to the end (the phone carries it on)
const TOP_IN = 290 // the window's top at the cut in: the bell (source y 578) just under the frame's foot
const TOP_OUT = 250 // and at the cut to the phone
const BAR = Math.round(WEB.w * 0.028) // the kit Browser's bar, at the source's width
const WW = WEB.w
const WH = WEB.h + BAR
const K_OUT = Math.exp(RC * U_CUT)
const S_OUT = S_IN * K_OUT // the page at the cut to the phone
const PX = 960
const PY = (K_OUT * TOP_IN - TOP_OUT) / (K_OUT - 1)
const X_IN = PX - (WW * S_IN) / 2
/** The camera at film time t, over the cut in: one constant push */
const camera = (t: number) => Math.exp(RC * (t - t0))

/** The phone: from PHONE at the cut, pushing on at RC about its centre */
const phoneK = (t: number) => Math.exp(RC * (t - CUT))

/** The kit Browser's shadow, drawn on its own and scaled (a blur reads the same at any size) */
const SHADOW = "0 0 0 1px rgb(0 0 0 / 0.06), 0 1px 2px rgb(0 0 0 / 0.08), 0 30px 60px -20px rgb(0 0 0 / 0.28), 0 80px 140px -50px rgb(0 0 0 / 0.3)"

/** The kit Browser without its shadow, laid out at the source's size: its bar with three lights, the page under it */
function Body({ children, veil }: { children: ReactNode; veil: boolean }) {
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: WW, height: WH, borderRadius: 14, overflow: "hidden", background: "#fff" }}>
      <div style={{ height: BAR, background: "#f4f4f4", borderBottom: "1px solid rgb(0 0 0 / 0.06)", display: "flex", alignItems: "center", gap: BAR * 0.24, paddingLeft: BAR * 0.5 }}>
        {[0, 1, 2].map((i) => (
          <span key={i} style={{ width: BAR * 0.3, height: BAR * 0.3, borderRadius: BAR, background: "#d9d9d9" }} />
        ))}
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: BAR, bottom: 0, overflow: "hidden", filter: veil ? "blur(22px)" : undefined }}>{children}</div>
    </div>
  )
}

/** The window is laid out again (zoom) only when the camera has grown by another LAYOUT_STEP in ln (every 0.5 s at RC);
    between, the compositor scales that layer by under 1 %. Laying a 1700 px window out every frame dropped frames on
    a 2× screen. */
const LAYOUT_STEP = 0.02

/**
 * The window at film time t, the camera at k: its rect at the cut in, scaled k about the pivot. Laid out at about its
 * size on screen (zoom, at kq, k in LAYOUT_STEP steps), so the bar, the corners and the page stay crisp, and scaled the
 * rest of the way (k / kq, within 1 %) as one layer about the pivot; the shadow is one layer, scaled.
 */
function Win({ t, k, veil }: { t: number; k: number; veil: boolean }) {
  const kq = Math.exp(Math.round(Math.log(k) / LAYOUT_STEP) * LAYOUT_STEP)
  const s = S_IN * kq
  const x = PX + kq * (X_IN - PX)
  const y = PY + kq * (TOP_IN - PY)
  const shadow: CSSProperties = { position: "absolute", left: X_IN, top: TOP_IN, width: WW * S_IN, height: WH * S_IN, borderRadius: 14 * S_IN, boxShadow: SHADOW, transformOrigin: `${PX - X_IN}px ${PY - TOP_IN}px`, transform: `scale(${k})`, willChange: "transform" }
  return (
    <>
      <div style={shadow} />
      <div style={{ position: "absolute", left: x, top: y, width: WW * s, height: WH * s, transformOrigin: `${PX - x}px ${PY - y}px`, transform: `scale(${k / kq})`, willChange: "transform" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: WW, height: WH, zoom: s }}>
          <Body veil={veil}>
            <Video src={WEB.src} time={remap(t, WEB_KEYS)} w={WEB.w} h={WEB.h} dur={WEB.dur} />
          </Body>
        </div>
      </div>
    </>
  )
}

/** The camera's scale as the scene ends (T.at): its phone, at PHONE, is this much larger. Active Trader's cut reads it. */
export const WATCH_OUT = phoneK(t1)

/** decoded ahead in the warm-up: the ground, so the cut's first frame has nothing to wait for (11 ms, else) */
const AHEAD = [`${import.meta.env.BASE_URL}media/${ground?.src ?? ""}`]

function Watchlists({ t, veil }: { t: number; veil: boolean }) {
  useDecodedAhead(AHEAD)
  const k = phoneK(t)
  return (
    <Ground src={ground?.src ?? ""} t={t} from={t0} to={t1} drift={0.03} focus={0.75}>
      {t < CUT ? (
        <Win t={t} k={camera(t)} veil={veil} />
      ) : (
        <div style={{ position: "absolute", inset: 0, transform: `scale(${k})`, transformOrigin: `${PHONE.cx}px ${PHONE.cy}px` }}>
          <ShotPhone src={MOB.src} w={MOB.w} h={MOB.h} time={remap(t, MOB_KEYS)} dur={MOB.dur} bar={MOB_BAR} light veil={veil} />
        </div>
      )}
      {/* the first line on the top row over the window; the second beside the phone */}
      <div style={{ ...centre(LINE.top), mixBlendMode: "plus-lighter" }}>
        <Words t={t} at={t0 + 0.1} out={CUT - 0.36} text="Custom watchlists." lead={["Custom"]} size={LINE.size} ink={LIT} quiet={LIT_QUIET} />
      </div>
      {t >= CUT && (
        <div style={{ ...beside(), mixBlendMode: "plus-lighter" }}>
          <Words t={t} at={CUT} text="On web and mobile." lead={["web", "mobile."]} size={LINE.size} ink={LIT} quiet={LIT_QUIET} />
        </div>
      )}
      {/* one label, the phone's (the window covers the label's corner); none in the public cut, where it's veiled */}
      {!veil && t >= CUT && <Label key="mob" text="New list from the add sheet" t={t} at={CUT + 0.04} size={LABEL.size} ink={LIT} style={{ left: LABEL_AT.left, bottom: LABEL_AT.bottom }} />}
    </Ground>
  )
}

const r2 = (x: number) => +x.toFixed(2)
export const WATCHLISTS: Scene = {
  id: "watchlists",
  label: "Watchlists",
  from: T.watch,
  to: T.at,
  // web is internal only and mobile behind a flag: veiled in the public cut (shared.ts)
  Render: ({ t, pub }) => <Watchlists t={t} veil={pub && !released("watchlists")} />,
  beats: [
    { id: "r10-watchlists-close", t: r2(t0 + 0.2), label: "Watchlists: the page, close", note: "A hard cut from PR 35 to the same page seen close (1.3×), pushing slowly; New watchlist pressed at once, its popover." },
    { id: "r8-watchlists-made", t: r2(webAt(3.3)), label: "Watchlists: Energy made", note: "Energy typed, Create: the Energy tab and its empty page." },
    { id: "r4-watchlists-narrow", t: r2(CUT), label: "Watchlists: the cut", note: "A hard cut to the phone at PHONE, Growth typed, then Save." },
    { id: "r4-watchlists-mobile", t: r2(t1 - 0.2), label: "Watchlists: mobile", note: "The spinner, then out as the Watchlists sheet rises with Growth ticked." },
  ],
  moves: [
    piece("m-watch-push", t0, CUT, "Push in", `about (${PX}, ${PY.toFixed(0)}) at ${RC}/s in ln scale from the cut, constant (no ease, no settle): the page ${S_IN}× → ${S_OUT.toFixed(2)}× its source`),
    piece("m-watch-phone", CUT, t1, "Push in", `about the phone's centre at ${RC}/s, carried on from the web: ${WATCH_OUT.toFixed(3)} at the end`),
  ],
  words: [piece("w-watch-1", t0 + 0.1, CUT, "Custom watchlists."), piece("w-watch-2", CUT, t1, "On web and mobile.")],
  footage: [
    piece("f-watch-web", t0, CUT, "wl-web-page-create", "the page close: New watchlist, Energy typed, Create, the Energy page (tabs-light 18.4–22.4)"),
    piece("f-watch-mob", CUT, t1, "wl-mobile-create-full", "Growth typed, Save, the spinner, the sheet rising with Growth ticked"),
  ],
  cues: [
    cue("c-watch-in", t0, "cut", "the hard cut from PR 35 to its page, close (the PRs scene's cut out)"),
    cue("c-watch-click", webAt(0.233), "click", "New watchlist pressed; its popover opens"),
    ...ENERGY.map((c, i) => cue(i ? `c-watch-type-${i}` : "c-watch-type", webAt(c), "key", `'${"Energy"[i]}' typed`)),
    cue("c-watch-create", webAt(2.667), "click", "Create pressed (its spinner)"),
    cue("c-watch-page", webAt(3.133), "settle", "the Energy tab and its empty page come in"),
    cue("c-watch-cut", CUT, "cut", "to the phone"),
    ...ROWTH.map((c, i) => cue(i ? `c-watch-type-mob-${i}` : "c-watch-type-mob", mobAt(c), "key", `'${"rowth"[i]}' typed`)),
    cue("c-watch-save", mobAt(3.533), "tap", "Save pressed"),
    piece("c-watch-down", mobAt(3.67), mobAt(3.97), "slide", "the sheet and the keyboard go down"),
    piece("c-watch-sheet", SHEET, t1, "slide", "the Watchlists sheet rises, Growth ticked"),
  ],
}
