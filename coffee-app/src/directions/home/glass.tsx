import { useId, type CSSProperties, type ReactNode } from "react"
import s from "./home.module.css"

/**
 * Liquid Glass for the web: the backdrop refracted at the edges by an SVG displacement map made for this shape's own
 * size (a lens: the middle stays true, the rim bends), then frosted and saturated. In Figma: Glass (light -45°,
 * refraction, depth, frost). Only for controls that float over content.
 */
function lensMap(w: number, h: number, r: number, edge: number) {
  const e = Math.min(edge, w / 2 - 1, h / 2 - 1)
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>` +
    `<defs><linearGradient id='x' x1='0' x2='1' y1='0' y2='0'><stop offset='0' stop-color='#000'/><stop offset='1' stop-color='#f00'/></linearGradient>` +
    `<linearGradient id='y' x1='0' x2='0' y1='0' y2='1'><stop offset='0' stop-color='#000'/><stop offset='1' stop-color='#0f0'/></linearGradient>` +
    `<filter id='b' x='-50%' y='-50%' width='200%' height='200%'><feGaussianBlur stdDeviation='${(e * 0.55).toFixed(1)}'/></filter></defs>` +
    `<rect width='${w}' height='${h}' fill='url(#x)'/>` +
    `<rect width='${w}' height='${h}' fill='url(#y)' style='mix-blend-mode:screen'/>` +
    `<rect x='${e}' y='${e}' width='${w - 2 * e}' height='${h - 2 * e}' rx='${Math.max(0, Math.min(r, h / 2) - e)}' fill='rgb(128,128,0)' filter='url(#b)'/>` +
    `</svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

export type GlassTone = "regular" | "clear" | "dark" | "ruby"

export function Glass({
  w,
  h,
  r,
  depth = 14,
  frost = 6,
  tone = "regular",
  className = "",
  style,
  children,
  as = "div",
  ...rest
}: {
  w: number
  h: number
  r?: number
  depth?: number
  frost?: number
  tone?: GlassTone
  className?: string
  style?: CSSProperties
  children?: ReactNode
  as?: "div" | "button"
} & Record<string, unknown>) {
  const raw = useId()
  const id = "lens" + raw.replace(/[^a-zA-Z0-9]/g, "")
  const radius = r ?? h / 2
  const Tag = as as "div"
  return (
    <Tag
      className={`${s.glass} ${s[`glass_${tone}`]} ${className}`}
      style={{
        width: w,
        height: h,
        borderRadius: radius,
        ["--lens" as string]: `url(#${id}) blur(${frost}px) saturate(1.8)`,
        ...style,
      }}
      {...rest}
    >
      <svg className={s.lensDefs} width="0" height="0" aria-hidden>
        <filter id={id} x="0" y="0" width={w} height={h} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feImage href={lensMap(w, h, radius, Math.min(18, h * 0.32))} x="0" y="0" width={w} height={h} preserveAspectRatio="none" result="map" />
          <feDisplacementMap in="SourceGraphic" in2="map" scale={-depth} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      {children}
    </Tag>
  )
}

/** Figma's progressive background blur: stacked blurs, each masked a step further in, so the edge melts rather than cuts */
export function ProgressiveBlur({ side, height, max = 20, tint }: { side: "top" | "bottom"; height: number; max?: number; tint?: string }) {
  const n = 4
  const dir = side === "top" ? "to bottom" : "to top"
  return (
    <div className={s.pblur} style={{ height, [side]: 0 }} aria-hidden>
      {Array.from({ length: n }, (_, k) => {
        const blur = max / 2 ** (n - 1 - k)
        const solid = (1 - (k + 1) / n) * 100
        const clear = (1 - k / n) * 100
        return (
          <div
            key={k}
            style={{
              backdropFilter: `blur(${blur}px)`,
              WebkitBackdropFilter: `blur(${blur}px)`,
              maskImage: `linear-gradient(${dir}, #000 0%, #000 ${solid}%, transparent ${clear}%)`,
              WebkitMaskImage: `linear-gradient(${dir}, #000 0%, #000 ${solid}%, transparent ${clear}%)`,
            }}
          />
        )
      })}
      {tint && <div style={{ background: `linear-gradient(${dir}, ${tint}, transparent)` }} />}
    </div>
  )
}
