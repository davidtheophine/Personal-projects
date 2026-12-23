import { useEffect, useRef } from "react"
import type { CSSProperties, ReactNode } from "react"
import type { Crop } from "../reel/types"

/**
 * The film's parts: a clip that shows any frame of a recording (seeked, never played, so a frame is a pure function
 * of time), an iPhone drawn around it, and the easings. Every scene is a function of the film's time.
 */
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** where t is between a and b, 0..1 */
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a))
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3)
export const easeIn = (t: number) => Math.pow(clamp(t), 3)
export const easeInOut = (t: number) => {
  const x = clamp(t)
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}
/** an ease with a little overshoot, for things that land */
export const easeBack = (t: number) => {
  const x = clamp(t)
  const c = 1.4
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2)
}

/** The clips (scripts/clips.mjs): their size, and length in seconds */
export const CLIPS: Record<string, { w: number; h: number; dur: number }> = {
  swipe: { w: 1440, h: 1080, dur: 6.6 },
  chart: { w: 1440, h: 1080, dur: 10.6 },
  flip: { w: 510, h: 1100, dur: 4.6 },
  laser: { w: 1182, h: 1100, dur: 4.6 },
  peek: { w: 506, h: 1100, dur: 9.9 },
  receipt: { w: 510, h: 1100, dur: 5.4 },
  glance: { w: 1440, h: 1080, dur: 6.8 },
}
const base = import.meta.env.BASE_URL

/** A frame of a recording at `time` (s into the clip), cropped to `crop` and filling w × h */
export function Clip({ name, time, crop = [0, 0, 1, 1], w, h, style }: { name: string; time: number; crop?: Crop; w: number; h: number; style?: CSSProperties }) {
  const ref = useRef<HTMLVideoElement>(null)
  const c = CLIPS[name]
  const t = clamp(time, 0, c.dur - 0.05)
  useEffect(() => {
    const v = ref.current
    if (v && Math.abs(v.currentTime - t) > 0.01) v.currentTime = t
  }, [t])
  const [cx, cy, cw, ch] = crop
  const s = Math.max(w / (cw * c.w), h / (ch * c.h))
  const dw = c.w * s
  const dh = c.h * s
  const left = Math.min(0, Math.max(w - dw, w / 2 - (cx + cw / 2) * dw))
  const top = Math.min(0, Math.max(h - dh, h / 2 - (cy + ch / 2) * dh))
  return (
    <div style={{ position: "relative", width: w, height: h, overflow: "hidden", ...style }}>
      <video
        ref={ref}
        src={`${base}media/clips/${name}.mp4`}
        muted
        playsInline
        preload="auto"
        data-clip={name}
        style={{ position: "absolute", left, top, width: dw, height: dh, maxWidth: "none" }}
      />
    </div>
  )
}

/** A phone screen out of a Mockup Studio mockup (1440 × 1080), inside its bezel; its foot runs off the source */
/** The screen inside each mockup recording (measured on the source frames), and its shown aspect. */
export const MOCK: Crop = [0.281, 0.08, 0.437, 0.92]
export const MOCK_ASPECT = (0.437 * 1440) / (0.92 * 1080)
export const GLANCE: Crop = [0.292, 0.12, 0.437, 0.88]

/**
 * An iPhone, drawn: a dark titanium body, a hairline rim, the screen and its island. `aspect` is the screen's width
 * over its height as shown: a whole screen is 0.46; a mockup's crop is taller than it's shown (0.6), and its foot
 * runs off the frame, so the phone is cut square there.
 */
export function Phone({ w, aspect = 0.46, children, style }: { w: number; aspect?: number; children: (sw: number, sh: number) => ReactNode; style?: CSSProperties }) {
  const bezel = Math.round(w * 0.035)
  const sw = w - bezel * 2
  const sh = sw / aspect
  const whole = aspect < 0.5
  const r = w * 0.16
  return (
    <div
      style={{
        position: "absolute",
        width: w,
        height: sh + bezel * (whole ? 2 : 1),
        borderRadius: whole ? r : `${r}px ${r}px 0 0`,
        background: "#111",
        boxShadow: "inset 0 0 0 1.5px #3b3b3d, inset 0 0 0 3px #161616, 0 2px 4px rgb(0 0 0 / 0.35), 0 60px 120px -40px rgb(0 0 0 / 0.55)",
        ...style,
      }}
    >
      <div style={{ position: "absolute", left: bezel, top: bezel, width: sw, height: sh, borderRadius: whole ? r - bezel : `${r - bezel}px ${r - bezel}px 0 0`, overflow: "hidden", background: "#000" }}>
        {children(sw, sh)}
        {/* a whole screen's island (a mockup's crop has its own) */}
        {whole && <div style={{ position: "absolute", left: sw / 2 - sw * 0.16, top: sw * 0.03, width: sw * 0.32, height: sw * 0.09, borderRadius: sw, background: "#000" }} />}
      </div>
    </div>
  )
}
