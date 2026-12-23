import { clamp, lerp } from "../../../kit"

const base = import.meta.env.BASE_URL

/**
 * The Wealthsimple coin from his swipe-to-pay prototype: a pre-rendered one-way tumble, $ face (frame 0) to W face
 * (frame 76), ten frames a row, at twice its first size (coin-atlas@2x: Lanczos and a light unsharp, so at about 190 px
 * on the frame it draws at 0.7 of its pixels). The cells are 400 px apart (not 4016 / 10: on that pitch the coin would
 * creep two pixels a column and jump fourteen at every new row); in every frame its centre is at (215, 195.5). Each
 * cell is its own file (coin@2x/<frame>.png, cut from the atlas pixel for pixel).
 */
const ATLAS = { last: 76, pitch: 400, cx: 215, cy: 195.5 }
/** The coin's diameter in each frame (atlas px): it recedes from the atlas's camera as it falls (358 → 269);
    fit to the frames within 2 px */
const diameter = (f: number) => 2 * (129.6 + 50.6 * Math.exp(-f / 30.25))
/** The settle's middle frames (55 to 67) turn the face out of the light, dark enough at full depth (frame 60, half
    the rest's brightness) to read brown: lifted back toward gold so the dip stays short and shallow (its floor about
    0.8 of the rest's brightness, measured frame by frame) */
const lift = (f: number) => 1 + 0.45 * Math.exp(-(((f - 60.5) / 4.2) ** 2))

/** where it comes from and lands (lockup px), when, and how big it lies on the page */
export type CoinPath = {
  /** its first frame, off the frame's edge */
  tIn: number
  /** in the air, from tIn to touchdown */
  flight: number
  /** on the page, the atlas's last frames slowing to a stop (a wobble, the W turning upright) */
  settle: number
  /** how long it slides on after touchdown: its sideways speed falls evenly from its first frame (a toss, slowing as it
      drops toward the page) and runs out this long after it lands */
  slide: number
  from: [number, number]
  to: [number, number]
  /** its diameter lying on the page */
  d: number
  /** the atlas frame it enters on: past the $ face (whose render has a crack), already tumbling */
  fIn: number
}

/** light from the upper left, as on the phones: shadows fall down and to the right */
const DIR = [0.45, 0.89]

function state(p: CoinPath, t: number) {
  const tD = p.tIn + p.flight
  // one tumble rate in the air, slowing evenly to nothing over the settle, ending on the last frame
  const rate = (ATLAS.last - p.fIn) / (p.flight + p.settle / 2)
  const fD = p.fIn + rate * p.flight
  const tau = clamp(t - tD, 0, p.settle)
  const f = t <= tD ? p.fIn + rate * Math.max(0, t - p.tIn) : fD + rate * tau - (rate * tau * tau) / (2 * p.settle)
  // sideways: fastest as it comes in, slowing evenly, the last of it a short slide on the page
  const ul = clamp((t - p.tIn) / (p.flight + p.slide))
  const k = 1 - (1 - ul) * (1 - ul)
  // height, 1 at its first frame (the top of its arc), falling faster and faster to the page
  const u = clamp((t - p.tIn) / p.flight)
  return {
    f: Math.min(ATLAS.last, f),
    x: lerp(p.from[0], p.to[0], k),
    y: lerp(p.from[1], p.to[1], k),
    h: 1 - u * u,
    // the coin: the atlas's own size shows its height until touchdown, then it lies at one size
    s: p.d / diameter(Math.max(f, fD)),
    // its shadow is its own outline at its true size, on the page
    sh: p.d / diameter(f),
  }
}

type Cell = { f: number; x: number; y: number; s: number; w: number; filter?: string }
const lit = (f: number) => (lift(f) > 1.005 ? `brightness(${lift(f).toFixed(3)})` : undefined)
function Frame({ f, x, y, s, w, filter }: Cell) {
  return (
    <div
      style={{
        position: "absolute",
        left: x - ATLAS.cx * s,
        top: y - ATLAS.cy * s,
        width: ATLAS.pitch,
        height: ATLAS.pitch,
        overflow: "hidden",
        transform: `scale(${s})`,
        transformOrigin: "0 0",
        opacity: w,
        mixBlendMode: "plus-lighter",
        filter,
      }}
    >
      <img src={cell(f)} alt="" draggable={false} style={{ position: "absolute", left: 0, top: 0, width: ATLAS.pitch, height: ATLAS.pitch, maxWidth: "none" }} />
    </div>
  )
}

/* Each of its layers is the average of SAMPLES moments across half a frame (a film camera's shutter), added up in
   its own group (plus-lighter, each at 1/SAMPLES): the tumble blurs as a real one would at 30 fps, and between two
   of the atlas's frames it is both, weighted. At rest every sample is the same, so it is one sharp frame. */
const SAMPLES = 8
const SHUTTER = 0.5 / 30

/** The shadows, each its own group so they darken the page together (multiplying), not adding up: a tight contact
    shadow only near the page, the cast shadow moving off and softening with height, and the soft dark of the
    paper around it. In px for a coin 120 across, scaled with it (`u`). */
const SHADOWS = [
  (h: number, u: number) => ({ off: u * (1.2 + 12 * h), blur: u * (0.9 + 5 * h), a: 0.6 * clamp(1 - h / 0.25) }),
  (h: number, u: number) => ({ off: u * (3 + 75 * h), blur: u * (2.2 + 14 * h), a: 0.34 - 0.16 * h }),
  (h: number, u: number) => ({ off: u * (5 + 40 * h), blur: u * (8 + 18 * h), a: 0.1 * (1 - 0.5 * h) }),
]

/* The atlas is 4016 × 3216: decoded whole on the coin's first frame it stalled a player in real time (about 280 ms),
   and kept decoded ahead it cost a 46 ms upload to the GPU at the scene's cut. So the coin draws from its frames cut
   out one by one (coin@2x/<frame>.png, 400 × 400, the atlas's own pixels): each frame decodes and uploads on its
   own (under 2 ms) as the tumble reaches it, one or two a frame. */
const cell = (f: number) => `${base}media/end/coin@2x/${f}.png`
/** the frames the coin enters on, decoded ahead (from the scene's warm-up) so its first frame has nothing to wait for
    (drawn larger than half their size, each uses the decode it was given) */
export const COIN_FIRST = [0, 1, 2, 3].map((i) => cell(14 + i))

export function Coin({ t, path }: { t: number; path: CoinPath }) {
  if (t < path.tIn - SHUTTER) return null
  const still = t >= path.tIn + path.flight + Math.max(path.settle, path.slide)
  const times = still ? [t] : Array.from({ length: SAMPLES }, (_, i) => t + ((i + 0.5) / SAMPLES - 0.5) * SHUTTER)
  const states = times.map((x) => state(path, Math.max(path.tIn, x)))
  const w = 1 / states.length
  const group = { position: "absolute" as const, inset: 0, isolation: "isolate" as const }
  return (
    <>
      {SHADOWS.map((shadow, j) => (
        <div key={j} style={group}>
          {states.map((st, i) => {
            const { off, blur, a } = shadow(st.h, path.d / 120)
            if (a <= 0.002) return null
            return <Frame key={i} f={Math.round(st.f)} x={st.x + DIR[0] * off} y={st.y + DIR[1] * off} s={st.sh} w={a * w} filter={`brightness(0) blur(${blur / st.sh}px)`} />
          })}
        </div>
      ))}
      <div style={group}>
        {states.flatMap((st, i) => {
          const f0 = Math.floor(st.f)
          const q = st.f - f0
          if (q < 0.02 || q > 0.98) {
            const f = Math.min(ATLAS.last, Math.round(st.f))
            return [<Frame key={i} f={f} x={st.x} y={st.y} s={st.s} w={w} filter={lit(f)} />]
          }
          return [
            <Frame key={`${i}a`} f={f0} x={st.x} y={st.y} s={st.s} w={(1 - q) * w} filter={lit(f0)} />,
            <Frame key={`${i}b`} f={f0 + 1} x={st.x} y={st.y} s={st.s} w={q * w} filter={lit(f0 + 1)} />,
          ]
        })}
      </div>
    </>
  )
}
