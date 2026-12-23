import type { CSSProperties } from "react"
import { camera, lerp, Picture, sizeOf, stillsAt } from "./kit"
import type { FrameProps } from "./kit"
import type { Shot } from "./types"

/** How many pictures the shot holds side by side */
export const countOf = (shot: Shot) => (shot.kind === "trio" ? 3 : shot.kind === "pair" ? 2 : 1)

/** The subject's width at a height, its pictures side by side */
export const widthAt = (shot: Shot, h: number, gap: number) => {
  const n = countOf(shot)
  return n * h * (shot.box ?? 1) + gap * (n - 1)
}
/** The subject's height at a width */
export const heightAt = (shot: Shot, w: number, gap: number) => {
  const n = countOf(shot)
  return (w - gap * (n - 1)) / n / (shot.box ?? 1)
}

/** A screen's corner: a whole phone screen's is its own (about an eighth of its width); a crop gets `r` */
export const cornerOf = (shot: Shot, itemW: number, r: number) => ((shot.box ?? 1) < 0.7 ? Math.round(itemW * 0.12) : r)

/**
 * The work itself, drawn into a box: one picture, or a row of them (trio, pair), or a raw recording becoming its
 * mockup (morph). The camera moves it; `stagger` drops each picture of a row by its own amount (a waterfall).
 */
export function Subject({
  fp,
  x,
  y,
  w,
  h,
  r = 24,
  gap = 24,
  stagger = [],
  still = false,
  style,
  itemStyle,
}: {
  fp: FrameProps
  x: number
  y: number
  w: number
  h: number
  /** the corner of a cropped screen */
  r?: number
  gap?: number
  stagger?: number[]
  /** ignore the camera (a direction that moves the board instead) */
  still?: boolean
  style?: CSSProperties
  itemStyle?: CSSProperties
}) {
  const { shot, moment, audience } = fp
  const stills = stillsAt(shot, moment)
  const cam = camera(shot, fp.t)
  const wrap: CSSProperties = {
    position: "absolute",
    left: x,
    top: y,
    width: w,
    height: h,
    transform: still ? undefined : `translate(${cam.x}px, ${cam.y}px) scale(${cam.s})`,
    transformOrigin: "50% 50%",
    ...style,
  }

  if (shot.kind === "morph") {
    // the raw recording, full height, shrinking into the mockup's phone
    const raw = stills.find((s) => s.src.startsWith("raw"))
    const mock = stills.find((s) => s.src.startsWith("mock"))
    const [rw, rh] = raw ? sizeOf(raw.src) : [1, 2]
    const k = moment === "in" ? 1 : moment === "hold" ? 0.62 : 0
    const rawH = lerp(h * 0.9, h * 1.0, k)
    const rawW = (rawH * rw) / rh
    return (
      <div style={wrap}>
        {mock && <Picture still={mock} w={w} h={h} radius={r} audience={audience} style={{ position: "absolute", inset: 0, ...itemStyle }} />}
        {raw && (
          <Picture
            still={raw}
            w={rawW}
            h={rawH}
            radius={rawW * 0.12}
            audience={audience}
            style={{
              position: "absolute",
              left: (w - rawW) / 2,
              top: (h - rawH) / 2,
              boxShadow: mock ? "0 2px 4px rgb(0 0 0 / 0.25), 0 30px 60px -20px rgb(0 0 0 / 0.35)" : undefined,
              ...itemStyle,
            }}
          />
        )}
      </div>
    )
  }

  const n = countOf(shot)
  const itemW = (w - gap * (n - 1)) / n
  return (
    <div style={wrap}>
      {stills.slice(0, n).map((st, i) => (
        <Picture
          key={i}
          still={st}
          w={itemW}
          h={h}
          radius={cornerOf(shot, itemW, r)}
          audience={audience}
          style={{ position: "absolute", left: i * (itemW + gap), top: stagger[i] ?? 0, ...itemStyle }}
        />
      ))}
    </div>
  )
}
