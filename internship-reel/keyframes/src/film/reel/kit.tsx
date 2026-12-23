import { useEffect, useRef } from "react"
import type { CSSProperties, ReactNode } from "react"
import { clamp, easeOut, lerp, seg } from "../kit"

/**
 * Round 3's parts. The look follows the reference he picked (a launch film): small, quiet type in Wealthsimple Sans,
 * one line at a time; real screens big and crisp, cut out clean, floating on his own photographic grounds; hard cuts.
 * No drawn phones, no glows: the screen's own rounded edge, a hairline, and a shadow with a ground to fall on.
 */
const base = import.meta.env.BASE_URL
export const W = 1920
export const H = 1080

/* Wealthsimple Sans (public/media/fonts, gitignored: it's theirs), loaded once */
let fontsIn = false
export function useWealthsimpleSans() {
  if (fontsIn || typeof document === "undefined") return
  fontsIn = true
  const face = (family: string, file: string, weight: number) =>
    `@font-face{font-family:"${family}";src:url("${base}media/fonts/${file}") format("opentype");font-weight:${weight};font-display:block}`
  const css = [
    face("WS Display", "Wealthsimple-Sans-Display-Regular.otf", 400),
    face("WS Display", "Wealthsimple-Sans-Display-Medium.otf", 500),
    face("WS Display", "Wealthsimple-Sans-Display-Bold.otf", 700),
    face("WS Text", "Wealthsimple-Sans-Text-Regular.otf", 400),
    face("WS Text", "Wealthsimple-Sans-Text-Medium.otf", 500),
  ].join("")
  const el = document.createElement("style")
  el.textContent = css
  document.head.appendChild(el)
}

export const display = (size: number, weight = 400, color = "#0b0b0b"): CSSProperties => ({
  fontFamily: '"WS Display", "Geist Variable", system-ui, sans-serif',
  fontSize: size,
  fontWeight: weight,
  lineHeight: 1.12,
  letterSpacing: size > 60 ? "-0.02em" : "-0.01em",
  color,
  whiteSpace: "nowrap",
  textRendering: "geometricPrecision",
})

/**
 * A line of words coming into focus one after another (each out of a slight blur, settling up a few px), and leaving
 * together the same way. `lead` words are in full ink, the rest in the quieter one: the two-tone is the emphasis.
 */
export function Words({
  t,
  at,
  out,
  text,
  lead = [],
  size = 46,
  ink = "#0b0b0b",
  quiet = "rgb(11 11 11 / 0.42)",
  weight = 400,
  style,
}: {
  t: number
  at: number
  out?: number
  text: string
  lead?: string[]
  size?: number
  ink?: string
  quiet?: string
  weight?: number
  style?: CSSProperties
}) {
  const words = text.split(" ")
  const gone = out === undefined ? 0 : easeOut(seg(t, out, out + 0.35))
  return (
    <div style={{ ...display(size, weight, ink), mixBlendMode: blendFor(ink), ...style }}>
      {words.map((w, i) => {
        const p = easeOut(seg(t, at + i * 0.07, at + i * 0.07 + 0.5))
        const v = p * (1 - gone)
        const bare = w.replace(/[.,]$/, "")
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              marginRight: i < words.length - 1 ? "0.26em" : 0,
              opacity: clamp(v * 1.4),
              filter: v < 0.999 ? `blur(${(1 - v) * 10}px)` : undefined,
              transform: `translateY(${(1 - p) * 0.22 + gone * -0.12}em)`,
              color: lead.length === 0 || lead.some((l) => l.replace(/[.,]$/, "") === bare) ? ink : quiet,
            }}
          >
            {w}
          </span>
        )
      })}
    </div>
  )
}

/** A video at `time` seconds, filling w × h (cover), seeked rather than played so every frame is a function of t */
export function Video({ src, time, w, h, dur, fit = "cover", focus = [0.5, 0.5], style }: { src: string; time: number; w: number; h: number; dur?: number; fit?: "cover" | "contain"; focus?: [number, number]; style?: CSSProperties }) {
  const ref = useRef<HTMLVideoElement>(null)
  const tt = Math.max(0, dur ? Math.min(time, dur - 0.04) : time)
  useEffect(() => {
    const v = ref.current
    if (v && Math.abs(v.currentTime - tt) > 0.01) v.currentTime = tt
  }, [tt])
  return (
    <video
      ref={ref}
      src={`${base}media/${src}`}
      muted
      playsInline
      preload="auto"
      style={{ position: "absolute", inset: 0, width: w, height: h, objectFit: fit, objectPosition: `${focus[0] * 100}% ${focus[1] * 100}%`, ...style }}
    />
  )
}

export function Still({ src, w, h, fit = "cover", focus = [0.5, 0.5], style }: { src: string; w: number; h: number; fit?: "cover" | "contain"; focus?: [number, number]; style?: CSSProperties }) {
  return <img src={`${base}media/${src}`} alt="" draggable={false} style={{ position: "absolute", inset: 0, width: w, height: h, objectFit: fit, objectPosition: `${focus[0] * 100}% ${focus[1] * 100}%`, ...style }} />
}

/**
 * A phone screen, cut out: its own rounded corners (an iPhone's, 0.14 of its width), a hairline at the edge, and a
 * shadow that falls on the ground behind it. `veil` softens an unreleased screen for the public cut.
 */
/** Words take the picture's colour: light ink adds light (plus-lighter), dark ink darkens (multiply). Set it on the
    outermost wrapper under the ground: any stacking context in between (opacity, transform) isolates the blend. */
export const blendFor = (ink: string): CSSProperties["mixBlendMode"] => (/^(#fff|#ffffff|white|rgb\(255 255 255)/i.test(ink.trim()) ? "plus-lighter" : "multiply")

const METAL = "linear-gradient(145deg, #c9c9ce 0%, #6d6d72 14%, #3a3a3e 38%, #2a2a2d 62%, #55555a 86%, #a6a6ab 100%)"

/** A phone: the screen in its body (a titanium edge lit from the upper left, a black bezel, the side buttons, the
    Dynamic Island), so it stands off any ground. w and h are the screen's; the body grows outward. `island` is
    the island's span across the screen (0–1), wider where a recording shows the live pill; false for none. */
export function Screen({ w, h, children, dark = true, shadow = true, veil = false, island = [0.35, 0.65], bar = false, style }: { w: number; h: number; children: ReactNode; dark?: boolean; shadow?: boolean; veil?: boolean; island?: [number, number] | false; bar?: string | false; style?: CSSProperties }) {
  const r = w * 0.14
  const b = w * 0.034 // bezel
  const f = Math.max(2, w * 0.016) // metal edge
  const o = b + f
  const btn = (side: "l" | "r", at: number, len: number) => (
    <div style={{ position: "absolute", [side === "l" ? "left" : "right"]: -o - f * 0.9, top: h * at, width: f * 1.4, height: h * len, borderRadius: f, background: side === "l" ? "linear-gradient(90deg, #8e8e93, #3a3a3e)" : "linear-gradient(90deg, #3a3a3e, #6d6d72)" }} />
  )
  return (
    <div style={{ position: "absolute", width: w, height: h, ...style }}>
      {btn("l", 0.17, 0.045)}
      {btn("l", 0.25, 0.08)}
      {btn("l", 0.345, 0.08)}
      {btn("r", 0.27, 0.12)}
      <div
        style={{
          position: "absolute",
          inset: -o,
          borderRadius: r + o,
          background: METAL,
          boxShadow: shadow ? "0 2px 3px rgb(0 0 0 / 0.22), 0 24px 48px -12px rgb(0 0 0 / 0.34), 0 60px 120px -40px rgb(0 0 0 / 0.38)" : "0 1px 2px rgb(0 0 0 / 0.3)",
        }}
      />
      <div style={{ position: "absolute", inset: -b, borderRadius: r + b, background: "#050505", boxShadow: "inset 0 0 0 1px rgb(255 255 255 / 0.06)" }} />
      <div style={{ position: "absolute", inset: 0, borderRadius: r, overflow: "hidden", background: dark ? "#000" : "#fff" }}>
        <div style={{ position: "absolute", inset: 0, filter: veil ? "blur(22px) saturate(0.9)" : undefined, transform: veil ? "scale(1.08)" : undefined }}>{children}</div>
        {bar && <StatusBar w={w} bg={bar} />}
      </div>
      {island && <div style={{ position: "absolute", left: w * island[0], width: w * (island[1] - island[0]), top: w * 0.028, height: w * 0.09, borderRadius: w, background: "#000" }} />}
    </div>
  )
}

/**
 * A clean iOS status bar laid over a recording's own (whose clock, low-power battery, recording pill and privacy dot
 * differ from clip to clip): 9:41, full signal, wifi and battery, on the screen's own top colour (`bg`, measured per
 * source: STATUS_BAR in data.ts), feathered at its foot. Sizes are iOS points on a 393 pt wide screen.
 */
export function StatusBar({ w, bg }: { w: number; bg: string }) {
  const s = w / 393
  const n = parseInt(bg.replace("#", ""), 16)
  const light = ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 < 128
  const ink = light ? "#fff" : "#000"
  const cy = 29 * s
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: w, height: 58 * s, pointerEvents: "none" }}>
      {/* solid to 51 pt (a recording's live pill reaches 49 pt), then feathered out by 58 pt */}
      <div style={{ position: "absolute", inset: 0, background: `linear-gradient(${bg} 88%, ${bg}00)` }} />
      <div style={{ position: "absolute", left: 0, width: 132 * s, top: cy - 11 * s, height: 22 * s, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "-apple-system, system-ui, sans-serif", fontWeight: 600, fontSize: 17 * s, letterSpacing: "-0.01em", color: ink }}>9:41</div>
      <svg viewBox="0 0 78 13" width={78 * s} height={13 * s} style={{ position: "absolute", right: 26 * s, top: cy - 6.5 * s }} fill={ink}>
        <rect x="0" y="8" width="3" height="4.5" rx="0.9" />
        <rect x="4.6" y="5.8" width="3" height="6.7" rx="0.9" />
        <rect x="9.2" y="3.4" width="3" height="9.1" rx="0.9" />
        <rect x="13.8" y="1" width="3" height="11.5" rx="0.9" />
        <path d="M30.5 2.6c2.4 0 4.6.9 6.3 2.5l1.2-1.2A10.6 10.6 0 0 0 30.5 1 10.6 10.6 0 0 0 23 3.9l1.2 1.2a9 9 0 0 1 6.3-2.5Zm0 3.4c1.5 0 2.8.5 3.9 1.5l1.2-1.2a7.4 7.4 0 0 0-10.2 0l1.2 1.2c1-1 2.4-1.5 3.9-1.5Zm0 3.4c.6 0 1.1.2 1.5.6l-1.5 1.6-1.5-1.6c.4-.4.9-.6 1.5-.6Z" />
        <rect x="50.5" y="1" width="24" height="11.5" rx="3.6" fill="none" stroke={ink} strokeOpacity="0.4" strokeWidth="1" />
        <rect x="52.5" y="3" width="20" height="7.5" rx="2" />
        <path d="M76 4.6v4.3c.9-.3 1.5-1.2 1.5-2.15S76.9 4.9 76 4.6Z" fillOpacity="0.45" />
      </svg>
    </div>
  )
}

/** A browser window, made the way Figma makes one: a flat bar with its three lights, and the page under it */
export function Browser({ w, h, children, veil = false, style }: { w: number; h: number; children: ReactNode; veil?: boolean; style?: CSSProperties }) {
  const bar = Math.round(w * 0.028)
  return (
    <div
      style={{
        position: "absolute",
        width: w,
        height: h,
        borderRadius: 14,
        overflow: "hidden",
        background: "#fff",
        boxShadow: "0 0 0 1px rgb(0 0 0 / 0.06), 0 1px 2px rgb(0 0 0 / 0.08), 0 30px 60px -20px rgb(0 0 0 / 0.28), 0 80px 140px -50px rgb(0 0 0 / 0.3)",
        ...style,
      }}
    >
      <div style={{ height: bar, background: "#f4f4f4", borderBottom: "1px solid rgb(0 0 0 / 0.06)", display: "flex", alignItems: "center", gap: bar * 0.24, paddingLeft: bar * 0.5 }}>
        {[0, 1, 2].map((i) => (
          <span key={i} style={{ width: bar * 0.3, height: bar * 0.3, borderRadius: bar, background: "#d9d9d9" }} />
        ))}
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: bar, bottom: 0, overflow: "hidden", filter: veil ? "blur(22px)" : undefined }}>{children}</div>
    </div>
  )
}

/** One of his photographic grounds, drifting slowly so a held shot never sits dead */
export function Ground({ src, t, from, to, drift = 0.05, blur = 0, children, tint }: { src: string; t: number; from: number; to: number; drift?: number; blur?: number; children?: ReactNode; tint?: string }) {
  const p = seg(t, from, to)
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: "#111" }}>
      <img
        src={`${base}media/${src}`}
        alt=""
        draggable={false}
        style={{ position: "absolute", inset: -40, width: W + 80, height: H + 80, objectFit: "cover", transform: `scale(${lerp(1, 1 + drift, p)})`, filter: blur ? `blur(${blur}px)` : undefined }}
      />
      {tint && <div style={{ position: "absolute", inset: 0, background: tint }} />}
      {children}
    </div>
  )
}

/** A small label, Base44's "• Task Manager": what you're looking at, named once */
export function Label({ text, t, at, ink = "#fff", size = 26, style }: { text: string; t: number; at: number; ink?: string; size?: number; style?: CSSProperties }) {
  const p = easeOut(seg(t, at, at + 0.14))
  return (
    <div style={{ position: "absolute", ...display(size, 400, ink), mixBlendMode: blendFor(ink), opacity: p, transform: `translateY(${(1 - p) * 6}px)`, ...style }}>
      <span style={{ display: "inline-block", width: size * 0.26, height: size * 0.26, borderRadius: size, background: ink, marginRight: size * 0.42, verticalAlign: "0.22em" }} />
      {text}
    </div>
  )
}

/** A deterministic pseudo-random number for index i (the same every frame) */
export const rand = (i: number, salt = 1) => {
  const x = Math.sin(i * 127.1 * salt + salt * 311.7) * 43758.5453
  return x - Math.floor(x)
}
