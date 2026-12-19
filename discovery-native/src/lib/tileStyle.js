import { COLS, ROWS, ROW_STEP, wrap, wrapNear } from './board.js'
import { fishRadius, fishScale } from './fisheye.js'
import { RHO, FADE_FROM, FADE_TO } from './globe.js'
import { GRID, EDGE, FOCUS } from '../config.js'

const BASE = GRID.base

// One shared style for every hidden cover. Reanimated skips a view's update only when its
// new style is shallow-equal to the last one, so a fresh object per frame would push every
// cover to native on every frame instead of just the visible ones. Same transform shape as
// a live cover.
export const PARKED = {
  opacity: 0,
  transform: [
    { translateX: -2 * BASE },
    { translateY: -2 * BASE },
    { rotate: '0rad' },
    { scaleX: 1 },
    { rotate: '0rad' },
    { scale: 0.1 },
  ],
  shadowOpacity: 0,
  zIndex: 0,
}

// Screen metrics the styles need, computed once per screen size.
export function makeView(w, h) {
  return { w, h, cx: w / 2, cy: h / 2 }
}

function smoothstep(a, b, x) {
  'worklet'
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// Where the flat board point (fx, fy), in tiles, lands on screen this frame, through the
// fisheye and, zoomed out, the globe: its offset (sx, sy) in points from the screen centre,
// `facing` (cos of its angle round the globe, 1 on the flat grid), `fit` (the globe's narrower
// rings), its flat distance d from the centre and `seam` (its fade toward the board's wrap
// seam). Null when it's behind the globe. The covers and the map's region labels both use it.
export function pointGeometry(fx, fy, panX, panY, view, t, zs) {
  'worklet'
  const dx = wrapNear(fx - panX, COLS)
  const dy = wrapNear(fy - panY, ROWS * ROW_STEP)
  const d = Math.sqrt(dx * dx + dy * dy)
  const s = fishRadius(d, t.falloff, zs.posMin) // distance along the surface, in tiles
  let r = s
  let facing = 1 // cos of the angle round the sphere
  let fit = 1 // shrink to fit the sphere's shorter rings
  if (zs.g > 1e-6) {
    const rho = RHO / zs.g
    const a = s / rho
    if (a >= Math.PI / 2) return null // behind the globe
    r = rho * Math.sin(a)
    facing = Math.cos(a)
    fit = a > 1e-6 ? Math.sin(a) / a : 1
  }
  const k = d > 1e-9 ? (r / d) * (t.focus + t.spacing) * zs.k : 0
  return { sx: dx * k, sy: dy * k, d, facing, fit, seam: 1 - smoothstep(FADE_FROM, FADE_TO, d) }
}

// Where and how the cover at cell (col, row) is drawn this frame, or null when it isn't (off
// screen, behind the globe, or faded out). `panX/panY` (in tiles) is the flat point under the
// screen centre, `t` the live TUNING and `zs` the zoom shape (globe.js zoomShape).
//
// The cover's flat distance d from the centre goes through the fisheye (size and spacing fall
// off), then onto the sphere when zoomed out: it sits at angle a = s / rho round the globe,
// drawn at rho·sin(a), squashed edge-on by cos(a) along its ray, shrunk to fit the sphere's
// narrower rings and shaded toward the horizon. Past the horizon it's hidden. On the flat
// grid, covers shrink and fade further toward the screen corners. Covers far enough out to
// near the board's wrap seam fade away first, so the seam never shows at any zoom. Plus the
// radial intro; `hideCentre` (0..1) fades the centre cover while the player's copy of it
// flies out.
//
// Returns the centre (x, y) and radius r in points, `facing` (the squash along the ray from the
// screen centre, whose angle is `ray`), opacity, the focus shadow's opacity, and whether this
// is the cover in focus (drawn on top).
export function tileGeometry(col, row, panX, panY, intro, hideCentre, view, t, zs) {
  'worklet'
  const p = pointGeometry(col + wrap(row, 2) * 0.5, row * ROW_STEP, panX, panY, view, t, zs)
  if (p === null) return null
  const { sx, sy, d, facing, fit, seam } = p
  // 1 at the middle of each screen edge, about 1.41 in the corners
  const ex = sx / view.cx
  const ey = sy / view.cy
  const er = Math.sqrt(ex * ex + ey * ey)
  const edge = smoothstep(EDGE.start, EDGE.end, er)
  const size = t.focus * zs.k * fishScale(d, t.falloff, zs.min) * (1 - zs.corners * edge) * fit
  if (Math.abs(sx) - size / 2 > view.cx || Math.abs(sy) - size / 2 > view.cy) return null
  const shade = 1 - zs.g * 0.7 * (1 - facing)
  const appear = Math.min(1, Math.max(0, (intro - er / Math.SQRT2) / 0.35)) // radial reveal
  const centre = d < 0.5
  const opacity = appear * (1 - 0.9 * zs.corners * edge) * seam * shade * (1 - (centre ? hideCentre : 0))
  if (opacity < 0.004) return null
  return {
    x: view.cx + sx,
    y: view.cy + sy,
    r: (size / 2) * (0.6 + 0.4 * appear),
    facing,
    ray: Math.atan2(sy, sx),
    opacity,
    shadow: d < 0.6 ? FOCUS.shadow * (1 - d / 0.6) * (1 - zs.g) : 0,
    centre,
  }
}

// The same cover as a React Native style for a BASE-sized round view (used by the tests and
// any view-based drawing); hidden covers all share PARKED.
export function tileStyle(col, row, panX, panY, intro, hideCentre, view, t, zs) {
  'worklet'
  const g = tileGeometry(col, row, panX, panY, intro, hideCentre, view, t, zs)
  if (g === null) return PARKED
  return {
    opacity: g.opacity,
    transform: [
      { translateX: g.x - BASE / 2 },
      { translateY: g.y - BASE / 2 },
      { rotate: `${g.ray}rad` }, // squash along the ray from the centre
      { scaleX: g.facing },
      { rotate: `${-g.ray}rad` },
      { scale: (2 * g.r) / BASE },
    ],
    shadowOpacity: g.shadow,
    zIndex: g.centre ? 1 : 0,
  }
}
