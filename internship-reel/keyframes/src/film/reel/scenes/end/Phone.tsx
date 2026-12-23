import { Screen, Still, Video } from "../../kit"
import { fitShot } from "../../shot"
import type { Shot } from "../../shot"
import { PHONE } from "../../shared"

/** The band over the recording's own status bar and pill, as shot.tsx has it: solid to 52 pt, feathered to 58 pt */
const SOLID = 52 / 393
const FEATHER = 58 / 393
const R = PHONE.w * 0.14
const O = PHONE.w * 0.034 + Math.max(2, PHONE.w * 0.016)

/**
 * shot.tsx's ShotPhone (the film's one phone, the recording fitted the same way), with the strength of its shadow as a
 * setting, 0 to 1: the wall's outer rows lose theirs as they slide under the middle row, so no shadow is left hanging
 * below it, cut off at its edge.
 */
export function Phone({ shadow = 1, src, w, h, time, dur, bar, light = false, band = false, tone, veil = false, children, style }: Shot & { shadow?: number }) {
  const f = fitShot(w, h)
  const media = { w: f.vw, h: f.vh, fit: "cover" as const, style: { left: f.left, top: f.top, right: "auto", bottom: "auto", ...(tone ? { filter: tone } : {}) } }
  const solid = f.top + SOLID * f.vw
  const bandH = f.top + FEATHER * f.vw
  const at = style ?? { left: PHONE.cx - PHONE.w / 2, top: PHONE.cy - PHONE.h / 2 }
  return (
    <>
      {shadow > 0.001 && (
        <div
          style={{
            position: "absolute",
            ...at,
            width: PHONE.w,
            height: PHONE.h,
            boxShadow: `0 2px 3px rgb(0 0 0 / ${0.22 * shadow}), 0 24px 48px -12px rgb(0 0 0 / ${0.34 * shadow}), 0 60px 120px -40px rgb(0 0 0 / ${0.38 * shadow})`,
            borderRadius: R + O,
            outline: "none",
            margin: -O,
            padding: O,
            boxSizing: "content-box",
          }}
        />
      )}
      <Screen w={PHONE.w} h={PHONE.h} dark={!light} bar={bar} veil={veil} shadow={false} style={at}>
        {time !== undefined ? <Video src={src} time={time} dur={dur} {...media} /> : <Still src={src} {...media} />}
        {bar && (band || f.gap > 0) && bandH > 0 && (
          <div style={{ position: "absolute", left: 0, top: 0, width: PHONE.w, height: bandH, background: `linear-gradient(${bar} ${Math.max(0, solid)}px, ${bar}00 ${bandH}px)`, pointerEvents: "none" }} />
        )}
        {children}
      </Screen>
    </>
  )
}
