import { useId } from "react"
import { coffeeTone } from "../data"
import type { Coffee, FamilyId, MarkProps } from "../types"
import { leanOf, sharesOf } from "./stack"

/**
 * Orbs, after his specimen plates: a soft circle per family, its area its weight, the strongest the largest, at the
 * back. The smaller ones sit on it, offset the way the coffee leans. Each is a radial gradient of its own stretch of
 * the coffee's gradient (`coffeeTone` round its family's place): deep at its middle, paler at its edge, so where it
 * meets a neighbour it meets it as the gradient does. The softness is a layer blur; the largest blurs most.
 */

export type Orb = { family: FamilyId; x: number; y: number; r: number; inner: string; outer: string; blur: number }

/** Blur as a share of an orb's radius (Figma's layer blur is twice SVG's standard deviation), less on black, where a
 * soft edge would read as light */
export const ORB_BLUR = { base: 0.09, top: 0.035, dark: 0.6 }
/** Where an orb's middle and edge sit in its family's share of the gradient (0 its light end, 1 its deep end). On
 * black its edge stays at its own colour, never paler, so nothing rims it in light */
/** The largest orb's radius, as a share of the box's short side (its blur stays inside the box) */
export const ORB_R = 0.35
export const ORB_AT = { inner: 0.75, outer: 0.1, outerDark: 0.5 }

export function orbsOf(c: Coffee, w: number, h: number, dark = false): Orb[] {
  const fams = [...sharesOf(c, dark)].sort((a, b) => b.weight - a.weight)
  const R = Math.min(w, h) * ORB_R * (w > h * 1.2 ? 1.06 : 1)
  const L = leanOf(c)
  const top = fams[0].weight
  return fams.map((f, i) => {
    const r = R * Math.sqrt(f.weight / top) * (i === 0 ? 1 : 0.78)
    // the largest sits a little against its lean, so the whole stays centred; the others along it
    const along = i === 0 ? -0.12 * R * L.m : (R - r) * (0.55 + 0.25 * i) * L.m
    // a third orb turns off the lean line, so the two smaller ones don't stack on one axis
    const turn = i === 2 ? 0.75 : 0
    const ax = L.x * Math.cos(turn) - L.y * Math.sin(turn)
    const ay = L.x * Math.sin(turn) + L.y * Math.cos(turn)
    const at = (u: number) => coffeeTone(c, f.x0 + (f.x1 - f.x0) * u, dark)
    return {
      family: f.family,
      x: w / 2 + ax * along,
      y: h / 2 + ay * along,
      r,
      inner: at(ORB_AT.inner),
      outer: at(dark ? ORB_AT.outerDark : ORB_AT.outer),
      blur: r * (i === 0 ? ORB_BLUR.base : ORB_BLUR.top) * (dark ? ORB_BLUR.dark : 1),
    }
  })
}

export function OrbsMark({ coffee, w, h, dark }: MarkProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const orbs = orbsOf(coffee, w, h, dark)
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={coffee.name} style={{ display: "block", overflow: "visible" }}>
      <defs>
        {orbs.map((o, i) => (
          <radialGradient key={i} id={`${id}g${i}`} cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
            <stop offset="0" stopColor={o.inner} />
            <stop offset="0.55" stopColor={o.inner} />
            <stop offset="1" stopColor={o.outer} />
          </radialGradient>
        ))}
        {orbs.map((o, i) => (
          <filter key={i} id={`${id}b${i}`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation={o.blur} />
          </filter>
        ))}
      </defs>
      {orbs.map((o, i) => (
        <circle key={i} cx={o.x} cy={o.y} r={o.r} fill={`url(#${id}g${i})`} filter={`url(#${id}b${i})`} />
      ))}
    </svg>
  )
}
