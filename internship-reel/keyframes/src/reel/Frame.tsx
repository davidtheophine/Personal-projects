import type { CSSProperties } from "react"
import { Calendar } from "./dirs/Calendar"
import { Changelog } from "./dirs/Changelog"
import { Fields } from "./dirs/Fields"
import { frameProps } from "./kit"
import type { Aspect, Audience, Dir, Moment, Shot } from "./types"

const DRAW = { calendar: Calendar, fields: Fields, changelog: Changelog }

/**
 * One frame of the film: the shot at a moment, in a direction, drawn at its own size (1920 × 1080 or 1080 × 1350)
 * and scaled to `scale`. A keyframe is the film at that instant, so the video renders the same components.
 */
export function Frame({
  shot,
  dir,
  moment,
  aspect,
  audience,
  scale,
  style,
}: {
  shot: Shot
  dir: Dir
  moment: Moment
  aspect: Aspect
  audience: Audience
  scale: number
  style?: CSSProperties
}) {
  const fp = frameProps(shot, moment, aspect, audience)
  const Draw = DRAW[dir]
  return (
    <div className="frame-box" style={{ width: fp.W * scale, height: fp.H * scale, ...style }}>
      <div style={{ width: fp.W, height: fp.H, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
        <Draw {...fp} />
      </div>
    </div>
  )
}
