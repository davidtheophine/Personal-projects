import { useEffect, useId, useImperativeHandle, useRef, useState, type Ref } from "react"
import type { BagId } from "../../brew/types"
import { STAGES } from "../../brew/data"
import { CUP_FRAG, CUP_VERT } from "./cupShader"
import { toneOf } from "./tone"

/**
 * The cup: the same shader as a live canvas (one at a time) or as its offline stills (assets/, render-cups.mjs).
 * Every cup canvas spans ±1.5 rim radii, so the rim's radius is a third of the canvas's width.
 */
export const EXTENT = 1.5
export const rimOf = (canvas: number) => canvas / 2 / EXTENT

const PNGS = import.meta.glob("./assets/*.png", { eager: true, import: "default" }) as Record<string, string>
export const png = (name: string) => PNGS[`./assets/${name}.png`]

/** The still nearest a live cup: a full cup at the taste's quarter, the brew part-filled, or the empty cup */
export function stillOf({ bag, strength = 0.5, level = 1, small, touch }: { bag: BagId; strength?: number; level?: number; small?: boolean; touch?: boolean }) {
  if (level <= 0) return png(small ? "small-empty" : "empty")
  if (small) return png(`small-${bag}`)
  if (level < 0.95) return png(`brewing-${bag}`)
  if (touch) return png(`touch-${bag}`)
  return png(`cup-${bag}-${Math.round(strength * 4) * 25}`)
}

/** How full the cup is at a point in the brew: nothing while it heats, then rising with the water poured */
export const levelAt = (progress: number) => {
  const heat = STAGES[0].seconds / STAGES.reduce((s, x) => s + x.seconds, 0)
  return Math.max(0, Math.min(1, (progress - heat) / (1 - heat)))
}

/** The bloom and the four pours as five rings: each 0–1, how far it has drawn */
export function ringsAt(progress: number): number[] {
  const total = STAGES.reduce((s, x) => s + x.seconds, 0)
  let t = progress * total
  const [heat, bloom, pour] = STAGES
  t -= heat.seconds
  const out = [Math.max(0, Math.min(1, t / bloom.seconds))]
  t -= bloom.seconds
  for (let i = 0; i < 4; i++) out.push(Math.max(0, Math.min(1, (t - (i * pour.seconds) / 4) / (pour.seconds / 4))))
  return out
}

export type CupHandle = { ripple: (x: number, y: number, amp?: number) => void }

const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

/**
 * The live cup. Draws only while something moves (a ripple, the tone easing to a new taste, the coffee rising), and
 * not at all while it's off-screen. Ripples are in rim units, from the cup's centre, y up.
 */
export function CupCanvas({ size, bag, strength, level, bubbles = 0.8, seed = 1.3, handle, className }: { size: number; bag: BagId; strength: number; level: number; bubbles?: number; seed?: number; handle?: Ref<CupHandle>; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)
  const target = useRef({ strength, level, bag })
  target.current = { strength, level, bag }
  const api = useRef<{ kick: () => void; ripple: (x: number, y: number, a: number) => void } | null>(null)

  useImperativeHandle(handle, () => ({ ripple: (x, y, a = 0.0005) => api.current?.ripple(x, y, a) }), [])

  useEffect(() => {
    const c = ref.current
    if (!c) return
    const gl = c.getContext("webgl2", { premultipliedAlpha: true, alpha: true, antialias: false })
    if (!gl) return setFailed(true)
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      return s
    }
    const prog = gl.createProgram()!
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, CUP_VERT))
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, CUP_FRAG))
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return setFailed(true)
    gl.useProgram(prog)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, "aPos")
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const u = (n: string) => gl.getUniformLocation(prog, n)
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const px = Math.round(size * dpr)
    c.width = px
    c.height = px
    gl.viewport(0, 0, px, px)
    gl.uniform2f(u("uRes"), px, px)
    gl.uniform1f(u("uExtent"), EXTENT)
    gl.uniform1f(u("uCalm"), 1)
    gl.uniform1f(u("uBubbles"), bubbles)
    gl.uniform1f(u("uSeed"), seed)
    gl.uniform1i(u("uSamples"), 2)
    gl.uniform1f(u("uShadow"), 1)

    const t0 = performance.now()
    const now = () => (performance.now() - t0) / 1000
    const ripples = new Float32Array(16)
    let next = 0
    const cur = { ...target.current }
    let raf = 0
    let visible = true
    let lastRipple = -10
    const draw = () => {
      const t = now()
      const sig = toneOf(cur.bag, cur.strength).sigma
      gl.uniform3f(u("uSigma"), sig[0], sig[1], sig[2])
      gl.uniform1f(u("uLevel"), cur.level)
      gl.uniform1f(u("uTime"), t)
      gl.uniform4fv(u("uRipple[0]"), ripples)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    const frame = () => {
      raf = 0
      const tg = target.current
      const still = reduced()
      cur.bag = tg.bag
      // the tone and the level ease toward the hand, quickly (a 120 ms feel)
      const ease = still ? 1 : 0.22
      cur.strength += (tg.strength - cur.strength) * ease
      cur.level += (tg.level - cur.level) * (still ? 1 : 0.08)
      const moving = Math.abs(tg.strength - cur.strength) > 0.002 || Math.abs(tg.level - cur.level) > 0.002
      if (!moving) {
        cur.strength = tg.strength
        cur.level = tg.level
      }
      draw()
      if (visible && (moving || now() - lastRipple < 4.5)) raf = requestAnimationFrame(frame)
    }
    const kick = () => {
      if (!raf && visible) raf = requestAnimationFrame(frame)
    }
    api.current = {
      kick,
      ripple: (x, y, a) => {
        if (reduced()) return
        ripples.set([x, y, now(), a], next * 4)
        next = (next + 1) % 4
        lastRipple = now()
        kick()
      },
    }
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible) kick()
      else if (raf) cancelAnimationFrame(raf), (raf = 0)
    })
    io.observe(c)
    draw()
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
      api.current = null
      gl.getExtension("WEBGL_lose_context")?.loseContext()
    }
  }, [size, bubbles, seed])

  useEffect(() => {
    api.current?.kick()
  }, [strength, level, bag])

  if (failed) return <img className={className} src={stillOf({ bag, strength, level })} width={size} height={size} alt="" draggable={false} />
  return <canvas ref={ref} className={className} style={{ width: size, height: size }} aria-hidden />
}

/** A cup still (the PNG@2x), or the live canvas when `live` */
export function Cup({ size, bag, strength = 0.5, level = 1, live, small, touch, handle, className, seed }: { size: number; bag: BagId; strength?: number; level?: number; live?: boolean; small?: boolean; touch?: boolean; handle?: Ref<CupHandle>; className?: string; seed?: number }) {
  if (live) return <CupCanvas size={size} bag={bag} strength={strength} level={level} handle={handle} className={className} seed={seed} />
  return <img className={className} src={stillOf({ bag, strength, level, small, touch })} width={size} height={size} alt="" draggable={false} style={{ width: size, height: size }} />
}

/** Type set on a circle, glyph by glyph: across the top (reading outward) or along the bottom (reading inward) */
export function ArcText({ cx, cy, r, span = 0, side, children, className, anchor = "middle", at, range }: { cx: number; cy: number; r: number; span?: number; side: "top" | "bottom"; children: string; className?: string; anchor?: "start" | "middle" | "end"; at?: number; range?: [number, number] }) {
  const id = useId().replace(/:/g, "")
  const rad = (d: number) => (d * Math.PI) / 180
  const pt = (d: number) => `${cx + r * Math.cos(rad(d))} ${cy + r * Math.sin(rad(d))}`
  const mid = side === "top" ? 270 : 90
  const [a, b] = range ?? (side === "top" ? [mid - span / 2, mid + span / 2] : [mid + span / 2, mid - span / 2])
  const d = `M ${pt(a)} A ${r} ${r} 0 ${Math.abs(b - a) > 180 ? 1 : 0} ${side === "top" ? 1 : 0} ${pt(b)}`
  const offset = at ?? (anchor === "start" ? 0 : anchor === "end" ? 100 : 50)
  return (
    <>
      <path id={id} d={d} fill="none" />
      <text className={className} textAnchor={anchor}>
        <textPath href={`#${id}`} startOffset={`${offset}%`}>
          {children}
        </textPath>
      </text>
    </>
  )
}

/** The bloom rings: a hairline per stage round the cup, drawn as it goes, a pin at the head of the one drawing */
export function BloomRings({ size, rim, rings, gap = 7, first = 15, className }: { size: number; rim: number; rings: number[]; gap?: number; first?: number; className?: string }) {
  const c = size / 2
  return (
    <svg className={className} width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
      {rings.map((f, i) => {
        const r = rim + first + i * gap
        if (f <= 0) return null
        if (f >= 1) return <circle key={i} cx={c} cy={c} r={r} fill="none" stroke="var(--ring-done)" strokeWidth={1} />
        const a = -Math.PI / 2 + f * Math.PI * 2
        const x = c + r * Math.cos(a)
        const y = c + r * Math.sin(a)
        return (
          <g key={i}>
            <path d={`M ${c} ${c - r} A ${r} ${r} 0 ${f > 0.5 ? 1 : 0} 1 ${x} ${y}`} fill="none" stroke="var(--ring-now)" strokeWidth={1.25} strokeLinecap="round" />
            <circle cx={x} cy={y} r={2.75} fill="var(--ring-now)" />
          </g>
        )
      })}
    </svg>
  )
}
