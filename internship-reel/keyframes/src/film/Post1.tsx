import { useLayoutEffect, useRef, useState } from "react"
import type { ReactNode } from "react"
import { SHOTS } from "../private/content"
import { Island } from "../reel/Island"
import { Picture, stillsAt } from "../reel/kit"
import type { Audience } from "../reel/types"
import type { Beat } from "./film"
import { Clip, clamp, easeBack, easeIn, easeInOut, easeOut, lerp, MOCK, MOCK_ASPECT, Phone, seg } from "./kit"

/**
 * Post 1, Shipped: one continuous take, 15 s. Type that dives into its own full stop and comes out as a screen;
 * a phone flung in from huge; a carousel that never stops drifting left; a pull back to a wall of the work under a
 * count of 35; a dive into one tile that rises as the margin screens; every screen collapsing into the island's
 * ticks for the lockup. Each frame is a function of t, the film's time in seconds.
 */
export const LENGTH = 15
const W = 1920
const H = 1080
const BLACK = "#0a0a0a"
const GREEN = "oklch(0.83 0.14 150)"
const DEEP = "oklch(0.27 0.07 155)"
const SOFT = "oklch(0.86 0.12 150)"

/** The keyframes: the moments the harness shows as screens, and what happens at each */
export const BEATS: Beat[] = [
  { id: "f1-title", t: 0.62, label: "8 months", note: "The first words come into focus out of a blur, a little too big, and settle; the camera is already pushing in." },
  { id: "f1-build", t: 1.5, label: "at Wealthsimple.", note: "The second line lands under the first. Its full stop is the post's green." },
  { id: "f1-dive", t: 2.08, label: "Into the full stop", note: "The camera dives into the green full stop, accelerating, until it is the whole frame." },
  { id: "f1-swipe", t: 3.5, label: "Swipe to watch", note: "Out of the green, a phone flung in from four times its size lands tilted, the swipe playing on it. The line types in at its left." },
  { id: "f1-whip", t: 4.8, label: "Whip left", note: "Everything is flung left with a motion blur; the next scene is already coming in from the right at the same speed." },
  { id: "f1-carousel", t: 5.75, label: "Tap.", note: "Three phones drift left in one current, each turning to face you as it passes the middle; its word lands above it: Tap." },
  { id: "f1-carousel-2", t: 7.05, label: "Flip. Swipe.", note: "The card flips toward the tap as Flip lands; Swipe comes in from the right." },
  { id: "f1-wall", t: 8.95, label: "35 pull requests", note: "Hard cut to a pull back: a wall of every piece of work, laid on a tilted plane and drifting, under a 35 that counts once and lands." },
  { id: "f1-into", t: 10.12, label: "Into one tile", note: "The camera dives into one tile of the wall, the margin screen." },
  { id: "f1-margin", t: 11.5, label: "Built in 3 hours", note: "The margin screens rise from the foot (up is the payoff), the line at the left: Margin screens, built in 3 hours." },
  { id: "f1-collapse", t: 13.0, label: "Into the island", note: "The screens shrink into thin bars and fly into place as the island's ticks; the other ticks rise around them." },
  { id: "f1-lockup", t: 14.4, label: "Shipped", note: "The lockup holds: Shipped, May to December, 1 of 4. The island's 35 ticks lit." },
]

/** A word coming into focus: out of a blur, a touch too big, and settling */
function Focus({ t, at, children, style }: { t: number; at: number; children: ReactNode; style?: React.CSSProperties }) {
  const p = easeOut(seg(t, at, at + 0.45))
  return (
    <span style={{ display: "inline-block", opacity: clamp(p * 1.6), filter: `blur(${(1 - p) * 22}px)`, transform: `scale(${lerp(1.22, 1, p)})`, transformOrigin: "50% 60%", ...style }}>
      {children}
    </span>
  )
}

/** A line sliding up from behind its mask edge */
function Rise({ t, at, children, style }: { t: number; at: number; children: ReactNode; style?: React.CSSProperties }) {
  const p = easeOut(seg(t, at, at + 8 / 30))
  return (
    <div style={{ overflow: "hidden", paddingBottom: "0.12em", ...style }}>
      <div style={{ transform: `translateY(${(1 - p) * 110}%)` }}>{children}</div>
    </div>
  )
}

const geist = (size: number, weight = 600, colour = "#fff"): React.CSSProperties => ({
  fontFamily: '"Geist Variable", system-ui, sans-serif',
  fontSize: size,
  fontWeight: weight,
  letterSpacing: "-0.045em",
  lineHeight: 0.98,
  color: colour,
  whiteSpace: "nowrap",
})

export function Post1({ t, audience }: { t: number; audience: Audience }) {
  return (
    <div className="frame" style={{ width: W, height: H, background: BLACK }}>
      {t < 2.4 && <Title t={t} />}
      {t >= 2.2 && t < 5.1 && <Swipe t={t} />}
      {t >= 4.55 && t < 7.6 && <Carousel t={t} />}
      {t >= 7.6 && t < 10.45 && <Wall t={t} audience={audience} />}
      {t >= 10.3 && t < 13.5 && <Margin t={t} audience={audience} />}
      {t >= 12.55 && <Lockup t={t} />}
    </div>
  )
}

/* A: the title, diving into its full stop */
function Title({ t }: { t: number }) {
  const dot = useRef<HTMLSpanElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const [origin, setOrigin] = useState({ x: W / 2, y: H / 2 })
  useLayoutEffect(() => {
    let x = 0
    let y = 0
    let el: HTMLElement | null = dot.current
    while (el && el !== layer.current) {
      x += el.offsetLeft
      y += el.offsetTop
      el = el.offsetParent as HTMLElement | null
    }
    if (dot.current) setOrigin({ x: x + dot.current.offsetWidth / 2, y: y + dot.current.offsetHeight / 2 })
  }, [])
  const push = lerp(1, 1.07, seg(t, 0, 1.75))
  // the dive: exponential, so it feels like speed, not a zoom
  const dive = Math.exp(easeIn(seg(t, 1.72, 2.3)) * Math.log(90))
  return (
    <div ref={layer} style={{ position: "absolute", inset: 0, transform: `scale(${push * dive})`, transformOrigin: `${origin.x}px ${origin.y}px` }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 330, textAlign: "center", ...geist(190) }}>
        <div>
          <Focus t={t} at={0.06}>8</Focus> <Focus t={t} at={0.16}>months</Focus>
        </div>
        <div style={{ marginTop: 10 }}>
          <Focus t={t} at={0.86}>at</Focus>{" "}
          <Focus t={t} at={0.98}>
            Wealthsimple
            <span ref={dot} style={{ display: "inline-block", width: 34, height: 34, borderRadius: 17, background: GREEN, marginLeft: 8 }} />
          </Focus>
        </div>
      </div>
    </div>
  )
}

/* B: the green, and a phone flung in from huge */
function Swipe({ t }: { t: number }) {
  const land = easeOut(seg(t, 2.24, 3.05))
  const whip = easeIn(seg(t, 4.5, 5.0))
  const x = -whip * 2100
  const blur = whip * 14
  const phoneW = 660
  return (
    <div style={{ position: "absolute", inset: 0, background: GREEN, transform: `translateX(${x}px)`, filter: blur ? `blur(${blur}px)` : undefined }}>
      <div style={{ position: "absolute", inset: 0, perspective: 2400 }}>
        <Phone
          w={phoneW}
          aspect={MOCK_ASPECT}
          style={{
            left: 1180 - phoneW / 2 + lerp(0, -40, seg(t, 3, 4.5)),
            top: lerp(60, 150, land),
            transform: `scale(${lerp(4.2, 1, land)}) rotateY(${lerp(-4, -12, land)}deg) rotateX(${lerp(2, 7, land)}deg)`,
            transformOrigin: "50% 30%",
          }}
        >
          {(sw, sh) => <Clip name="swipe" time={lerp(1.0, 4.4, seg(t, 2.3, 4.9))} crop={MOCK} w={sw} h={sh} />}
        </Phone>
      </div>
      <div style={{ position: "absolute", left: 150, top: 380 }}>
        <Rise t={t} at={3.05}>
          <div style={geist(104, 600, DEEP)}>Swipe to</div>
        </Rise>
        <Rise t={t} at={3.12}>
          <div style={geist(104, 600, DEEP)}>watch.</div>
        </Rise>
        <Rise t={t} at={3.45} style={{ marginTop: 30 }}>
          <div style={geist(36, 500, DEEP)}>10 pull requests, one gesture</div>
        </Rise>
      </div>
    </div>
  )
}

/** Where the carousel's phone `i` is centred at `t` (the rig's Words lane reads it too) */
export function carouselX(i: number, t: number) {
  const enter = 1 - easeOut(seg(t, 4.55, 5.05)) // arrives at the whip's speed, then cruises
  const drift = lerp(0, -1560, seg(t, 4.55, 7.6)) - enter * 900
  return 1060 + i * (CAROUSEL_W + CAROUSEL_GAP) + drift
}
const CAROUSEL_W = 600
const CAROUSEL_GAP = 240

/* C: the carousel, drifting left in one current, each phone turning to face you as it passes the middle */
function Carousel({ t }: { t: number }) {
  const phones = [
    { word: "Tap.", clip: "chart", crop: MOCK, aspect: MOCK_ASPECT, time: (tt: number) => lerp(3.3, 6.6, seg(tt, 4.6, 7.6)) },
    { word: "Flip.", clip: "flip", crop: [0, 0, 1, 1] as [number, number, number, number], aspect: 0.46, time: (tt: number) => lerp(0, 3.4, seg(tt, 5.6, 7.4)) },
    { word: "Swipe.", clip: "swipe", crop: MOCK, aspect: MOCK_ASPECT, time: (tt: number) => lerp(1.4, 4.2, seg(tt, 6.2, 7.6)) },
  ]
  // all three share a top line under their words; the cut-square feet always run off the frame, even a turned
  // phone's far edge (perspective pulls it up ~7%)
  const pw = CAROUSEL_W
  return (
    <div style={{ position: "absolute", inset: 0, perspective: 2000 }}>
      {phones.map((ph, i) => {
        const cx = carouselX(i, t)
        const off = (cx - W / 2) / W
        const turn = clamp(off * -70, -32, 32)
        const near = 1 - clamp(Math.abs(off) * 2.4)
        return (
          <div key={ph.word}>
            {/* its word rises from behind the mask as the phone comes toward the middle */}
            <div style={{ position: "absolute", left: cx - 300, width: 600, top: 70, textAlign: "center", overflow: "hidden", paddingBottom: 12 }}>
              <div style={{ ...geist(96), transform: `translateY(${(1 - easeOut((1560 - cx) / 240)) * 110}%)` }}>{ph.word}</div>
            </div>
            <Phone
              w={pw}
              aspect={ph.aspect}
              style={{ left: cx - pw / 2, top: 330, transform: `rotateY(${turn}deg) scale(${lerp(0.9, 1.06, near)})`, transformOrigin: "50% 0%" }}
            >
              {(sw, sh) => <Clip name={ph.clip} time={ph.time(t)} crop={ph.crop} w={sw} h={sh} />}
            </Phone>
          </div>
        )
      })}
    </div>
  )
}

/* D: pulled back to a wall of the work on a tilted plane, under a count of 35 */
function Wall({ t, audience }: { t: number; audience: Audience }) {
  const tiles = SHOTS.filter((s) => s.media && s.kind !== "morph").flatMap((s) => stillsAt(s, "hold").slice(0, 1))
  const cols = 9
  const tw = 250
  const th = 440
  const g = 36
  const pull = lerp(1.35, 1, easeOut(seg(t, 7.6, 8.4)))
  const drift = lerp(0, -260, seg(t, 7.6, 10.4))
  const dive = Math.exp(easeIn(seg(t, 9.85, 10.4)) * Math.log(14))
  const n = Math.round(lerp(0, 35, easeOut(seg(t, 7.75, 8.9))))
  const target = tiles.findIndex((s) => s.src === "margin-power")
  const tx = (target % cols) * (tw + g)
  const ty = Math.floor(target / cols) * (th + g)
  return (
    <div style={{ position: "absolute", inset: 0, transform: `scale(${dive})`, transformOrigin: "960px 760px" }}>
      <div style={{ position: "absolute", inset: 0, perspective: 1800, perspectiveOrigin: "50% 0%" }}>
        <div
          style={{
            position: "absolute",
            left: 960 - tx - tw / 2 + drift,
            top: 760 - ty - th / 2,
            transform: `scale(${pull}) rotateX(48deg) rotateZ(-18deg)`,
            transformOrigin: `${tx + tw / 2}px ${ty + th / 2}px`,
          }}
        >
          {tiles.map((st, i) => (
            <Picture
              key={i}
              still={st}
              w={tw}
              h={th}
              radius={26}
              audience={audience}
              style={{ position: "absolute", left: (i % cols) * (tw + g), top: Math.floor(i / cols) * (th + g), boxShadow: "0 0 0 1px rgb(255 255 255 / 0.08)" }}
            />
          ))}
        </div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 70, textAlign: "center", opacity: 1 - seg(t, 9.85, 10.1) }}>
        <div style={{ ...geist(300, 600), fontVariantNumeric: "tabular-nums", transform: `scale(${lerp(1.08, 1, easeOut(seg(t, 7.6, 8.9)))})` }}>{n}</div>
        <Rise t={t} at={8.3} style={{ marginTop: 6 }}>
          <div style={geist(54, 500)}>pull requests, merged.</div>
        </Rise>
      </div>
    </div>
  )
}

/* E: the margin screens rise, the payoff */
function Margin({ t, audience }: { t: number; audience: Audience }) {
  const shrink = easeInOut(seg(t, 12.55, 13.3))
  const screens = ["margin-power", "margin-rates"]
  return (
    <div style={{ position: "absolute", inset: 0, opacity: 1 - seg(t, 13.25, 13.5) }}>
      {screens.map((src, i) => {
        const rise = easeOut(seg(t, 10.35 + i * 0.12, 11.1 + i * 0.12))
        const pw = 470
        const x0 = 1010 + i * (pw + 60)
        const y0 = lerp(1150, 170 + i * 50, rise)
        // collapsing into an island tick: thin, short, and flown to its place
        const tickX = 960 - 380 + 600 + i * 6
        const w = lerp(pw, 3, shrink)
        const x = lerp(x0, tickX, shrink)
        const y = lerp(y0, 640 - 12, shrink)
        const h = lerp(pw / 0.46, 24, shrink)
        return (
          <div key={src} style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: lerp(70, 1.5, shrink), overflow: "hidden", background: GREEN }}>
            {shrink < 0.7 && (
              <Phone w={pw} style={{ left: 0, top: 0, transform: `scale(${w / pw})`, transformOrigin: "0 0" }}>
                {(sw, sh) => <Picture still={{ src }} w={sw} h={sh} audience={audience} />}
              </Phone>
            )}
          </div>
        )
      })}
      <div style={{ position: "absolute", left: 150, top: 380, opacity: 1 - shrink }}>
        <Rise t={t} at={10.75}>
          <div style={geist(96)}>Margin screens,</div>
        </Rise>
        <Rise t={t} at={10.85}>
          <div style={geist(96)}>
            built in <span style={{ color: SOFT }}>3 hours.</span>
          </div>
        </Rise>
        <Rise t={t} at={11.3} style={{ marginTop: 30 }}>
          <div style={geist(34, 500, "rgb(255 255 255 / 0.62)")}>Every client sees them now.</div>
        </Rise>
      </div>
    </div>
  )
}

/* F: the island and the lockup */
function Lockup({ t }: { t: number }) {
  const shown = Math.round(lerp(0, 35, easeOut(seg(t, 12.9, 13.9))))
  const pop = easeBack(seg(t, 12.8, 13.3))
  const pull = lerp(1, 0.97, seg(t, 13.3, 15))
  return (
    <div style={{ position: "absolute", inset: 0, transform: `scale(${pull})` }}>
      <div style={{ position: "absolute", inset: 0, opacity: clamp(pop * 3) }}>
        <Island cx={W / 2} cy={640} scale={lerp(0.9, 1.4, pop)} lit={SHOTS.flatMap((s) => s.prs ?? [])} shown={shown} label="35 PRs" colour={SOFT} />
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 290, textAlign: "center" }}>
        <Rise t={t} at={13.25}>
          <div style={geist(200)}>Shipped</div>
        </Rise>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 790, textAlign: "center" }}>
        <Rise t={t} at={13.6}>
          <div style={geist(34, 500, "rgb(255 255 255 / 0.62)")}>May to December · 1 of 4</div>
        </Rise>
      </div>
    </div>
  )
}
