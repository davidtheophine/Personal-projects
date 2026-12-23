import { createElement } from "react"
import type { CSSProperties } from "react"
import type { Audience } from "../../reel/types"
import type { Beat, Film, Lane, Piece } from "../film"
import { clamp, easeIn, easeInOut, easeOut, lerp, seg } from "../kit"
import { CUTS, FEATURES, GROUNDS, PR_TILES, STAND_INS } from "./data"
import type { Cut } from "./data"
import { Browser, display, Ground, H, Label, rand, Screen, Still, useWealthsimpleSans, Video, W, Words } from "./kit"

/**
 * Round 3, kept as it was shown (Round 4 is Reel.tsx): one film, about 45 s, cut like the launch film he pointed at. Quiet type, real work, quick cuts:
 *   open · the interactions (quick cuts on his grounds) · 35 pull requests (a constellation) · custom watchlists on web
 *   and mobile · Active Trader benefits · Mint · lockup.
 * Every frame is a pure function of t (seconds).
 */
const INK = "#0b0b0b"
const WHITE = "#fff"
const PAPER = "#f3f3f3"
// words on a picture: white, added to it (plus-lighter) at less than full strength so the picture's colour shows through
const LIT = "rgb(255 255 255 / 0.86)"
const LIT_QUIET = "rgb(255 255 255 / 0.42)"
// where a recording shows the live pill (screen recording, a timer), the island is drawn wide enough to cover it
const ISLAND: Record<string, [number, number]> = { "bar-select": [0.265, 0.775], "gyro-wallet": [0.265, 0.715], peek: [0.265, 0.715], "swipe-watch": [0.265, 0.715] }

/* ---------- the clock ---------- */

const T = { open: 0, montage: 3.4, prs: 13.2, watch: 18.4, at: 25.4, mint: 32.0, end: 38.6, length: 45 }

/** The montage's cuts: slower at first (1 s), then quicker (0.7 s), then on every beat (0.5 s) */
type Placed = Cut & { src: string; c0: number; c1: number; i: number }
const MONTAGE: Placed[] = (() => {
  const list = CUTS.length ? CUTS.map((c) => ({ ...c, src: `cuts/${c.id}.mp4` })) : STAND_INS
  const out: Placed[] = []
  let at = T.montage
  list.forEach((c, i) => {
    const d = i < 4 ? 1.0 : i < 8 ? 0.7 : 0.5
    if (at + d > T.prs + 0.001) return
    out.push({ ...c, c0: at, c1: at + d, i })
    at += d
  })
  // the last cut holds to the scene's end
  if (out.length) out[out.length - 1].c1 = T.prs
  return out
})()

/** His grounds, less the warm one (its peach and gold read orange-brown on a screen) */
const COOL = GROUNDS.filter((g) => g.id !== "grass-dusk")
const groundAt = (i: number, tone?: "dark" | "light") => {
  const pool = tone ? COOL.filter((g) => g.tone === tone) : COOL
  const list = pool.length ? pool : COOL
  return list.length ? list[i % list.length] : null
}

/* ---------- the film ---------- */

export function Reel({ t, audience }: { t: number; audience: Audience }) {
  useWealthsimpleSans()
  const pub = audience === "public"
  return (
    <div className="frame" style={{ width: W, height: H, background: WHITE, overflow: "hidden" }}>
      {t < T.montage && <Open t={t} />}
      {t >= T.montage && t < T.prs && <Montage t={t} />}
      {t >= T.prs && t < T.watch && <Constellation t={t} />}
      {t >= T.watch && t < T.at && <Watchlists t={t} veil={pub && !released("watchlists")} />}
      {t >= T.at && t < T.mint && <ActiveTrader t={t} veil={pub && !released("activeTrader")} />}
      {t >= T.mint && t < T.end && <Mint t={t} />}
      {t >= T.end && <End t={t} />}
    </div>
  )
}

/** Whether a feature's screens are out (features.json says so in words: "released", "live", "all clients") */
function released(k: keyof typeof FEATURES) {
  const r = String(FEATURES[k]?.released ?? "").toLowerCase()
  return /^(yes|released|live|shipped)/.test(r) || /all clients|every client|to clients/.test(r)
}

const centre = (top: number): CSSProperties => ({ position: "absolute", left: 0, right: 0, top, display: "flex", justifyContent: "center", gap: "0.26em" })

/* A: the open. White, then two lines, one at a time */
function Open({ t }: { t: number }) {
  return (
    <div style={{ position: "absolute", inset: 0, background: WHITE }}>
      <div style={centre(H / 2 - 28)}>
        <Words t={t} at={0.3} out={1.6} text="Eight months at Wealthsimple." lead={["Wealthsimple"]} />
      </div>
      <div style={centre(H / 2 - 28)}>
        <Words t={t} at={1.9} out={T.montage - 0.3} text="Designing and building the details." lead={["details"]} />
      </div>
    </div>
  )
}

/* B: the interactions, in quick cuts: each a real screen on one of his grounds, pushing in; every third one close */
function Montage({ t }: { t: number }) {
  const c = MONTAGE.find((m) => t >= m.c0 && t < m.c1) ?? MONTAGE[MONTAGE.length - 1]
  if (!c) return <div style={{ position: "absolute", inset: 0, background: "#111" }} />
  const g = groundAt(c.i)
  const p = seg(t, c.c0, c.c1)
  const close = c.i % 3 === 2
  const sh = close ? 1500 : 900
  const sw = (sh * c.w) / c.h
  const [fx, fy] = c.motion?.at ?? [0.5, 0.5]
  // a close-up puts the gesture at the frame's centre (but never shows past the screen's edge)
  // (a close screen is narrower than the frame and taller than it: keep it inside left and right, over top and bottom)
  const left = close ? clamp(W / 2 - fx * sw, 120, W - sw - 120) : W / 2 - sw / 2
  const top = close ? clamp(H / 2 - fy * sh, H - sh - 40, 40) : H / 2 - sh / 2
  // the gesture's peak lands 0.35 s into the cut
  const peak = c.motion?.peak ?? 0.4
  const vt = Math.max(0, peak - 0.35) + (t - c.c0)
  const push = lerp(1, close ? 1.05 : 1.035, easeInOut(p))
  // a sideways gesture carries the cut: the screen leaves the way it moves, with a smear, and the next comes in the
  // same way (the vector carries across the cut); anything else is a hard cut
  const k = MONTAGE.indexOf(c)
  const side = (m?: Placed) => (m?.motion?.dir === "left" ? -1 : m?.motion?.dir === "right" ? 1 : 0)
  const outDir = side(c)
  const inDir = side(MONTAGE[k - 1])
  const leave = outDir ? easeIn(seg(t, c.c1 - 0.1, c.c1)) * outDir : 0
  const enter = inDir ? (1 - easeOut(seg(t, c.c0, c.c0 + 0.12))) * -inDir : 0
  const shift = (leave + enter) * 420
  const smear = Math.abs(leave + enter) * 16
  return (
    <Ground src={g?.src ?? ""} t={t} from={c.c0} to={c.c1 + 0.6} drift={0.04}>
      <div style={{ position: "absolute", inset: 0, transform: `translateX(${shift}px) scale(${push})`, transformOrigin: `${left + fx * sw}px ${top + fy * sh}px`, filter: smear > 0.3 ? `blur(${smear}px)` : undefined }}>
        <Screen w={sw} h={sh} dark={c.ground !== "light"} island={ISLAND[c.id] ?? [0.35, 0.65]} style={{ left, top }}>
          <Video src={c.src} time={vt} w={sw} h={sh} dur={c.to - c.from} />
        </Screen>
      </div>
      <Label text={c.label} t={t} at={c.c0 + 0.04} ink={g?.ink === INK ? "rgb(11 11 11 / 0.8)" : LIT} style={{ left: 96, bottom: 84 }} />
    </Ground>
  )
}

/* C: 35 pull requests, a constellation of the screens they changed; the camera drifts through, then they gather */
const SPHERE = Array.from({ length: 35 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 35
  const r = Math.sqrt(1 - y * y)
  const a = i * 2.39996
  return [Math.cos(a) * r, y, Math.sin(a) * r]
})
function Constellation({ t }: { t: number }) {
  const t0 = T.prs
  const shown = PR_TILES.length ? PR_TILES : Array.from({ length: 35 }, (_, i) => ({ n: i + 1, date: "", title: "", tile: "", w: 277, h: 600 }))
  const n = Math.min(35, Math.round(lerp(0, 35, seg(t, t0 + 0.15, t0 + 2.2))))
  const cam = lerp(80, 760, easeInOut(seg(t, t0, T.watch)))
  const gather = easeInOut(seg(t, T.watch - 1.1, T.watch - 0.15))
  const spin = (t - t0) * 0.35
  return (
    <div style={{ position: "absolute", inset: 0, background: "#000" }}>
      <div style={{ position: "absolute", inset: 0, perspective: 1300, perspectiveOrigin: "50% 50%" }}>
        {shown.slice(0, 35).map((p, i) => {
          let x = (rand(i, 1) - 0.5) * 2900
          let y = (rand(i, 2) - 0.5) * 1500
          const z = -rand(i, 3) * 1700 - 100
          // keep the line's place clear
          if (Math.abs(x) < 560 && Math.abs(y) < 170) y += y < 0 ? -240 : 240
          const [sx, sy, sz] = SPHERE[i]
          const bx = (sx * Math.cos(spin) - sz * Math.sin(spin)) * 300
          const bz = (sx * Math.sin(spin) + sz * Math.cos(spin)) * 300 - 300
          const by = sy * 300
          x = lerp(x, bx, gather)
          y = lerp(y, by, gather)
          const zz = lerp(z + cam, bz + cam * 0.2, gather)
          const appear = easeOut(seg(t, t0 + 0.15 + i * 0.058, t0 + 0.55 + i * 0.058))
          if (zz > 1100) return null
          const th = lerp(300, 120, gather)
          const tw = (th * p.w) / p.h
          return (
            <div key={i} style={{ position: "absolute", left: W / 2 + x - tw / 2, top: H / 2 + y - th / 2, transform: `translateZ(${zz}px) scale(${lerp(0.86, 1, appear)})`, opacity: appear }}>
              <div style={{ position: "relative", width: tw, height: th, borderRadius: tw * 0.14, overflow: "hidden", background: "#1a1a1a", boxShadow: "inset 0 0 0 1px rgb(255 255 255 / 0.08)" }}>
                {p.tile && <Still src={p.tile} w={tw} h={th} />}
              </div>
              {p.title && (
                <div style={{ position: "absolute", left: tw + 18, top: th * 0.44, ...display(24, 400, "rgb(255 255 255 / 0.72)"), mixBlendMode: "plus-lighter", opacity: 1 - gather }}>
                  <span style={{ display: "inline-block", width: 6, height: 6, borderRadius: 3, background: "#fff", marginRight: 10, verticalAlign: "0.2em" }} />
                  {p.title}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div style={{ ...centre(H / 2 - 30), ...display(54, 400, LIT), mixBlendMode: "plus-lighter", opacity: 1 - seg(t, T.watch - 1.35, T.watch - 1.0) }}>
        <span style={{ display: "inline-block", minWidth: "1.2em", textAlign: "right", fontVariantNumeric: "tabular-nums", opacity: easeOut(seg(t, t0 + 0.2, t0 + 0.6)) }}>{n}</span>
        <Words t={t} at={t0 + 0.5} text="pull requests, shipped." lead={[]} size={54} ink={LIT} />
      </div>
    </div>
  )
}

const media = (k: keyof typeof FEATURES, id: string) => {
  const f = FEATURES[k] as Record<string, unknown> | undefined
  for (const list of Object.values(f ?? {})) if (Array.isArray(list)) for (const m of list) if (m && typeof m === "object" && (m as { id?: string }).id === id) return m as { id: string; src: string; w: number; h: number; from?: number; to?: number }
  return undefined
}
const lengthOf = (m?: { from?: number; to?: number }) => (m?.from !== undefined && m?.to !== undefined ? m.to - m.from : 0)

/* D: custom watchlists. Web first (a new list, typed and created, in its window), then the phone beside it (a list
   named, then its menu), the camera easing in toward the phone */
function Watchlists({ t, veil }: { t: number; veil: boolean }) {
  const t0 = T.watch
  const g = groundAt(1, "light")
  const web = media("watchlists", "wl-web-create")
  const mobA = media("watchlists", "wl-mobile-create")
  const mobB = media("watchlists", "wl-mobile-menu")
  const rise = easeOut(seg(t, t0 + 0.25, t0 + 1.1))
  const slide = easeOut(seg(t, t0 + 2.5, t0 + 3.3))
  const push = easeInOut(seg(t, t0 + 3.6, T.at + 0.6))
  // the web page at its own size, a little larger: the source is 1176 px wide
  const bw = 1300
  const bh = web ? Math.round((bw * web.h) / web.w) + 36 : 720
  const bx = 190
  const by = 300
  const ph = 700
  const pw = mobA ? (ph * mobA.w) / mobA.h : ph * 0.46
  const px = 1290 + (1 - slide) * 760
  const py = 250
  const switchAt = t0 + 2.5 + Math.min(lengthOf(mobA), 2.8)
  const ink = LIT
  const quiet = LIT_QUIET
  return (
    <Ground src={g?.src ?? ""} t={t} from={t0} to={T.at} drift={0.05}>
      <div style={{ position: "absolute", inset: 0, transform: `scale(${lerp(1, 1.18, push)})`, transformOrigin: `${px + pw / 2}px ${py + ph * 0.5}px` }}>
        <Browser w={bw} h={bh} veil={veil} style={{ left: bx, top: by + (1 - rise) * 140, opacity: clamp(rise * 1.5), transform: `translateX(${-slide * 60}px)` }}>
          {web && (
            <div style={{ position: "absolute", inset: 0, transform: `scale(${lerp(1.55, 1.7, seg(t, t0, T.at))})`, transformOrigin: "88% 18%" }}>
              <Video src={web.src} time={t - t0 - 0.25} w={bw} h={bh - 36} dur={lengthOf(web)} />
            </div>
          )}
        </Browser>
        <Screen w={pw} h={ph} veil={veil} dark={false} style={{ left: px, top: py, opacity: clamp(slide * 2) }}>
          {t < switchAt ? mobA && <Video src={mobA.src} time={t - t0 - 2.5 + 0.6} w={pw} h={ph} dur={lengthOf(mobA)} /> : mobB && <Video src={mobB.src} time={t - switchAt} w={pw} h={ph} dur={lengthOf(mobB)} />}
        </Screen>
      </div>
      <div style={{ ...centre(130), mixBlendMode: "plus-lighter", opacity: 1 - seg(t, T.at - 0.45, T.at - 0.15) }}>
        <Words t={t} at={t0 + 0.2} text="Custom watchlists," lead={["Custom", "watchlists,"]} ink={ink} quiet={quiet} />
        <Words t={t} at={t0 + 2.4} text="on web and mobile." lead={["web", "mobile."]} ink={ink} quiet={quiet} />
      </div>
    </Ground>
  )
}

/* E: Active Trader benefits. The rhodium badge turns over like a coin, front to back; then the benefit screens, a
   tilted bento drifting left */
function ActiveTrader({ t, veil }: { t: number; veil: boolean }) {
  const t0 = T.at
  const front = media("activeTrader", "badge-rosette-earned-front-dark")
  const back = media("activeTrader", "badge-rosette-earned-back-dark")
  const ids = ["at-moment", "at-status", "at-rates", "at-concierge-book", "at-ipo", "at-qualify", "at-crypto", "at-futures", "at-concierge-booked", "at-profile"]
  const screens = ids.map((id) => media("activeTrader", id)).filter(Boolean) as { id: string; src: string; w: number; h: number }[]
  const split = t0 + 2.6
  if (t < split) {
    const p = easeOut(seg(t, t0, t0 + 1.2))
    const turn = lerp(-16, 180 + 14, easeInOut(seg(t, t0 + 0.5, split - 0.2)))
    const showBack = ((turn % 360) + 360) % 360 > 90 && ((turn % 360) + 360) % 360 < 270
    const bh = 600
    const bw = front ? (bh * front.w) / front.h : bh
    return (
      <div style={{ position: "absolute", inset: 0, background: "#000" }}>
        <div style={{ position: "absolute", left: W / 2 - bw / 2, top: 150 + (1 - p) * 50, width: bw, height: bh, perspective: 1600, opacity: clamp(p * 1.4) }}>
          <div style={{ position: "absolute", inset: 0, transform: `rotateY(${turn}deg) scale(${lerp(0.92, 1, p)})` }}>
            {front && back && <Still src={showBack ? back.src : front.src} w={bw} h={bh} fit="contain" style={{ transform: showBack ? "scaleX(-1)" : undefined }} />}
          </div>
        </div>
        <div style={centre(820)}>
          <Words t={t} at={t0 + 0.5} out={split - 0.35} text="Active Trader benefits." lead={["Active", "Trader"]} ink={LIT} quiet={LIT_QUIET} />
        </div>
      </div>
    )
  }
  const p = seg(t, split, T.mint)
  const cols = 5
  const sw = 300
  const sh = (sw * 1746) / 802
  const gap = 34
  return (
    <div style={{ position: "absolute", inset: 0, background: "#000", perspective: 2000 }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: `translateX(${lerp(260, -420, p)}px) translateY(250px) rotateX(14deg) rotateZ(-6deg)`, transformOrigin: "50% 0%" }}>
        {screens.map((s, i) => {
          const col = i % cols
          const row = Math.floor(i / cols)
          const pop = easeOut(seg(t, split + i * 0.05, split + 0.55 + i * 0.05))
          return (
            <Screen key={s.id} w={sw} h={sh} veil={veil} shadow={false} style={{ left: 120 + col * (sw + gap) + row * 160, top: row * (sh + gap) + (1 - pop) * 90, opacity: pop }}>
              <Still src={s.src} w={sw} h={sh} />
            </Screen>
          )
        })}
      </div>
      <div style={centre(96)}>
        <Words t={t} at={split + 0.3} out={T.mint - 0.3} text="From brief to ready to build in three weeks." lead={["three", "weeks."]} ink={LIT} quiet={LIT_QUIET} />
      </div>
    </div>
  )
}

/* F: Mint, the design system. The token inspector opening on a live screen, a quick cut to its colour picker
   dragging a token's hue, then the tokens themselves: every ramp, panning */
function Mint({ t }: { t: number }) {
  const t0 = T.mint
  const open = media("mint", "mint-inspector-open")
  const hue = media("mint", "mint-picker-hue")
  const ramps = media("mint", "mint-ramps-all")
  const a = t0 + 2.4
  const b = a + 1.7
  const rise = easeOut(seg(t, t0 + 0.15, t0 + 0.9))
  const bw = 1440
  const bh = 810 + 36
  let shot
  if (t < a) {
    shot = (
      <Browser w={bw} h={bh} style={{ left: W / 2 - bw / 2, top: 196 + (1 - rise) * 110, opacity: clamp(rise * 1.5), transform: `scale(${lerp(1, 1.035, seg(t, t0, a))})` }}>
        {open && <Video src={open.src} time={t - t0 - 0.15} w={bw} h={bh - 36} dur={lengthOf(open)} />}
      </Browser>
    )
  } else if (t < b) {
    // close: the picker fills the frame
    shot = (
      <div style={{ position: "absolute", inset: 0, transform: `scale(${lerp(1.75, 1.85, seg(t, a, b))})`, transformOrigin: "82% 62%" }}>
        {hue && <Video src={hue.src} time={0.4 + (t - a) * 1.2} w={W} h={H} dur={lengthOf(hue)} />}
      </div>
    )
  } else {
    const p = seg(t, b, T.end)
    const w = 1500
    const h = ramps ? (w * ramps.h) / ramps.w : 2000
    shot = (
      <div style={{ position: "absolute", left: W / 2 - w / 2, top: lerp(240, 240 - (h - 760) * 0.55, easeInOut(p)), width: w, height: h, borderRadius: 18, overflow: "hidden", background: "#fff", boxShadow: "0 0 0 1px rgb(0 0 0 / 0.05), 0 40px 80px -30px rgb(0 0 0 / 0.25)" }}>
        {ramps && <Still src={ramps.src} w={w} h={h} />}
      </div>
    )
  }
  const onDark = t >= a && t < b
  return (
    <div style={{ position: "absolute", inset: 0, background: PAPER }}>
      {shot}
      {t >= b && <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 200, background: `linear-gradient(${PAPER} 62%, rgb(243 243 243 / 0))` }} />}
      {!onDark && (
        <>
          <div style={centre(104)}>
            <Words t={t} at={t0 + 0.1} out={a - 0.25} text="Mint, our design system." lead={["Mint,"]} />
          </div>
          <div style={{ ...centre(104), background: "transparent" }}>
            <Words t={t} at={b + 0.1} out={T.end - 0.3} text="Every token audited, named and consolidated." lead={["audited,", "named", "consolidated."]} />
          </div>
        </>
      )}
    </div>
  )
}

/* G: everything gathers to a point on black, then the lockup on white */
function End({ t }: { t: number }) {
  const t0 = T.end
  const white = t0 + 2.0
  if (t < white) {
    const pool = [...PR_TILES.map((p) => ({ src: p.tile, w: p.w, h: p.h })), ...(FEATURES.activeTrader?.screens ?? []).map((s) => ({ src: s.src, w: s.w, h: s.h }))].filter((p) => p.src)
    const shrink = easeIn(seg(t, t0 + 0.7, white))
    const spin = (t - t0) * 0.6
    return (
      <div style={{ position: "absolute", inset: 0, background: "#000", perspective: 1300 }}>
        {pool.slice(0, 48).map((p, i) => {
          const y = 1 - (2 * (i + 0.5)) / 48
          const r = Math.sqrt(1 - y * y)
          const a = i * 2.39996 + spin
          const R = lerp(340, 6, shrink)
          const x = Math.cos(a) * r * R
          const z = Math.sin(a) * r * R - 200
          const th = lerp(130, 8, shrink)
          const tw = (th * p.w) / p.h
          return (
            <div key={i} style={{ position: "absolute", left: W / 2 + x - tw / 2, top: H / 2 + y * R - th / 2, width: tw, height: th, borderRadius: tw * 0.14, overflow: "hidden", transform: `translateZ(${z}px)`, opacity: clamp((1 - shrink) * 3) }}>
              <Still src={p.src} w={tw} h={th} />
            </div>
          )
        })}
      </div>
    )
  }
  return (
    <div style={{ position: "absolute", inset: 0, background: WHITE }}>
      <div style={centre(H / 2 - 62)}>
        <Words t={t} at={white + 0.15} text="David Theophine" size={64} weight={500} />
      </div>
      <div style={centre(H / 2 + 26)}>
        <Words t={t} at={white + 0.55} text="Product design, Wealthsimple. May to December 2026." size={30} lead={[]} quiet="rgb(11 11 11 / 0.5)" />
      </div>
      <div style={centre(H - 150)}>
        <Words t={t} at={white + 1.6} text="Thank you, Wealthsimple." size={30} lead={["Thank", "you,"]} quiet="rgb(11 11 11 / 0.5)" />
      </div>
    </div>
  )
}

/* ---------- for the rig ---------- */

const BEATS: Beat[] = [
  { id: "r3-open", t: 1.1, label: "Eight months", note: "White. The first line comes into focus a word at a time, Wealthsimple in full ink." },
  { id: "r3-details", t: 2.7, label: "The details", note: "The second line, the same way: designing and building the details." },
  ...MONTAGE.filter((_, i) => i % 3 === 0).map((c) => ({ id: `r3-cut-${c.id}`, t: +(c.c0 + 0.45).toFixed(2), label: c.label, note: `Quick cut: ${c.label.toLowerCase()}, a real screen on one of his grounds, the gesture's peak on the beat.` })),
  { id: "r3-prs", t: T.prs + 2.8, label: "35 pull requests", note: "Black. The 35 screens the pull requests changed, each named, appear as the count climbs; the camera drifts through them." },
  { id: "r3-gather", t: T.watch - 0.5, label: "They gather", note: "The constellation gathers into a turning ball, then cuts to light." },
  { id: "r3-web", t: T.watch + 1.8, label: "Watchlists on web", note: "Custom watchlists: the web app rises in its window." },
  { id: "r3-mobile", t: T.watch + 4.0, label: "…and mobile", note: "The phone slides in beside it; the camera pushes toward the phone." },
  { id: "r3-medal", t: T.at + 1.4, label: "Active Trader", note: "Black. The Active Trader medal turns; the line under it." },
  { id: "r3-bento", t: T.at + 4.2, label: "The benefits", note: "The benefits screens as a bento, tilted, drifting left." },
  { id: "r3-mint", t: T.mint + 1.6, label: "Mint", note: "The token inspector recolouring a screen live, in its window." },
  { id: "r3-tokens", t: T.mint + 4.8, label: "Tokens", note: "Mint's tokens, laid out." },
  { id: "r3-gathered", t: T.end + 0.9, label: "All of it", note: "Everything gathers into one turning ball and shrinks to a point." },
  { id: "r3-lockup", t: T.length - 1.0, label: "Thank you", note: "White. His name, the role and the months; thank you, Wealthsimple." },
]

const piece = (id: string, from: number, to: number, label: string, detail?: string): Piece => ({ id, from: +from.toFixed(2), to: +to.toFixed(2), label, detail })
const LANES: Lane[] = [
  {
    id: "scenes",
    label: "Scenes",
    pieces: [
      piece("s-open", T.open, T.montage, "Open"),
      piece("s-montage", T.montage, T.prs, "Interactions", `${MONTAGE.length} quick cuts`),
      piece("s-prs", T.prs, T.watch, "35 PRs"),
      piece("s-watch", T.watch, T.at, "Watchlists"),
      piece("s-at", T.at, T.mint, "Active Trader"),
      piece("s-mint", T.mint, T.end, "Mint"),
      piece("s-end", T.end, T.length, "Lockup"),
    ],
  },
  {
    id: "moves",
    label: "Moves",
    pieces: [
      ...MONTAGE.map((c) => piece(`m-${c.id}`, c.c0, c.c1, c.i % 3 === 2 ? "Close" : "Push", c.i % 3 === 2 ? "A close-up on the gesture, pushing in 5%" : "The screen whole, pushing in 3.5%")),
      piece("m-drift", T.prs, T.watch - 1.1, "Drift through", "The camera drifts forward through the constellation"),
      piece("m-gather", T.watch - 1.1, T.watch, "Gather", "The screens gather into a turning ball"),
      piece("m-rise", T.watch + 0.3, T.watch + 1.2, "Rise", "The browser rises into place"),
      piece("m-slide", T.watch + 2.5, T.watch + 3.3, "Slide", "The phone slides in from the right"),
      piece("m-push", T.watch + 3.6, T.at, "Push in", "Toward the phone"),
      piece("m-turn", T.at, T.at + 2.6, "Turn", "The medal turns"),
      piece("m-bento", T.at + 2.6, T.mint, "Drift left", "The bento, tilted, drifting left"),
      piece("m-shrink", T.end + 0.7, T.end + 2.0, "Shrink", "Everything to a point"),
    ],
  },
  {
    id: "words",
    label: "Words",
    pieces: [
      piece("w-eight", 0.3, 1.6, "Eight months at Wealthsimple."),
      piece("w-details", 1.9, T.montage, "Designing and building the details."),
      ...MONTAGE.map((c) => piece(`w-${c.id}`, c.c0, c.c1, `• ${c.label}`)),
      piece("w-prs", T.prs + 0.2, T.watch - 1.0, "35 pull requests, shipped."),
      piece("w-watch", T.watch + 0.2, T.at - 0.2, "Custom watchlists, on web and mobile."),
      piece("w-at", T.at + 0.6, T.at + 2.6, "Active Trader benefits."),
      piece("w-at2", T.at + 2.9, T.mint, "From brief to ready to build in three weeks."),
      piece("w-mint", T.mint + 0.15, T.mint + 2.4, "Mint, our design system."),
      piece("w-tokens", T.mint + 4.2, T.end, "Every token audited, named and consolidated."),
      piece("w-name", T.end + 2.15, T.length, "David Theophine"),
      piece("w-thanks", T.end + 3.6, T.length, "Thank you, Wealthsimple."),
    ],
  },
  {
    id: "footage",
    label: "Footage",
    pieces: [
      ...MONTAGE.map((c) => piece(`f-${c.id}`, c.c0, c.c1, c.label, `${c.file.split("/").pop()} · its ${c.from}–${c.to} s`)),
      piece("f-prs", T.prs, T.watch, `${PR_TILES.length || 35} PR tiles`),
      piece("f-watch", T.watch, T.at, "Watchlists, web + mobile"),
      piece("f-at", T.at, T.mint, "Medal + benefits screens"),
      piece("f-mint", T.mint, T.end, "Token inspector + tokens"),
    ],
  },
]

export const REEL3: Film = { id: "reel3", length: T.length, beats: BEATS, lanes: LANES, render: (t, audience) => createElement(Reel, { t, audience }) }
