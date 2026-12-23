import type { CSSProperties, ReactNode } from "react"
import { Screen, Still, Video } from "./kit"
import { PHONE } from "./shared"

/**
 * The film's one phone. Every single phone is a screen exactly PHONE.w × PHONE.h, whatever its recording's aspect
 * (they run 0.456 to 0.509), so nothing changes size at a cut.
 * - A recording as narrow as the screen or narrower fills it (cover); the few px cut off top and bottom are under the
 *   status bar and the home bar.
 * - A wider one (bar-select, 0.509: a full-width screen cropped short) would lose words at its sides to cover, so it
 *   loses at most `maxCrop` of the width at each side, stands on the screen's foot, and the gap above it, with the
 *   recording's own status bar, goes under a band of the bar's colour, feathered at its foot like a nav bar.
 */
export function fitShot(cw: number, ch: number, maxCrop = 0.015) {
  const w = PHONE.w
  const h = PHONE.h
  let s = Math.max(w / cw, h / ch)
  if ((cw * s - w) / 2 / w > maxCrop) s = (w * (1 + 2 * maxCrop)) / cw
  const vw = cw * s
  const vh = ch * s
  const left = (w - vw) / 2
  const top = vh >= h ? (h - vh) / 2 : h - vh
  return { s, vw, vh, left, top, gap: Math.max(0, h - vh) }
}

/** The recording's own status bar (and a screen recording's wide pill, which reaches 49 pt): the band is solid to
    52 pt of the recording below wherever the recording's top sits (under a gap too), then feathered to 58 pt */
const SOLID = 52 / 393
const FEATHER = 58 / 393

export type Shot = {
  /** a clip (`time` set) or a still, under public/media */
  src: string
  w: number
  h: number
  /** the clip's time, and its length (so the last frame holds) */
  time?: number
  dur?: number
  /** the screen's top colour, for the drawn status bar (and the band under it); false for none */
  bar: string | false
  light?: boolean
  /** a band of the bar's colour under the drawn bar, over the recording's own bar and pill (always when it's short) */
  band?: boolean
  tone?: string
  veil?: boolean
  /** extra content on the screen, over the recording */
  children?: ReactNode
  /** placed with `style` (left/top in the parent's px); by default centred on PHONE */
  style?: CSSProperties
}

export function ShotPhone({ src, w, h, time, dur, bar, light = false, band = false, tone, veil = false, children, style }: Shot) {
  const f = fitShot(w, h)
  const media = { w: f.vw, h: f.vh, fit: "cover" as const, style: { left: f.left, top: f.top, right: "auto", bottom: "auto", ...(tone ? { filter: tone } : {}) } }
  const solid = f.top + SOLID * f.vw
  const bandH = f.top + FEATHER * f.vw
  return (
    <Screen w={PHONE.w} h={PHONE.h} dark={!light} bar={bar} veil={veil} style={style ?? { left: PHONE.cx - PHONE.w / 2, top: PHONE.cy - PHONE.h / 2 }}>
      {time !== undefined ? <Video src={src} time={time} dur={dur} {...media} /> : <Still src={src} {...media} />}
      {bar && (band || f.gap > 0) && bandH > 0 && (
        <div style={{ position: "absolute", left: 0, top: 0, width: PHONE.w, height: bandH, background: `linear-gradient(${bar} ${Math.max(0, solid)}px, ${bar}00 ${bandH}px)`, pointerEvents: "none" }} />
      )}
      {children}
    </Screen>
  )
}
