/**
 * The canvas's camera, Figma's way: the world is one layer moved by a transform (never the page's scroll), so there's
 * room in every direction and nothing stops it.
 *
 * - A trackpad's two-finger scroll and pinch move it directly, frame for frame: the hand is never behind.
 * - A mouse wheel's notches, the zoom buttons and Fit ease toward where they're going (in log space, so zooming in and
 *   out feel the same), keeping the point under the pointer still.
 * - Everything lands in one requestAnimationFrame: `onFrame` runs once per frame after the camera moved.
 */
export type Cam = { x: number; y: number; z: number }
export const Z_MIN = 0.02
export const Z_MAX = 8
const clampZ = (z: number) => Math.min(Z_MAX, Math.max(Z_MIN, z))
/** The ease's time constant: about 90% of the way in 2.3 τ */
const TAU = 55

type Anim = { z: number; anchor?: { px: number; py: number; wx: number; wy: number }; x?: number; y?: number }

export function createCamera(initial: Cam, onFrame: (cam: Cam, moving: boolean) => void, onSettle: (cam: Cam) => void) {
  const cam: Cam = { ...initial, z: clampZ(initial.z) }
  let anim: Anim | null = null
  let raf = 0
  let last = 0
  let settle = 0
  let dirty = true

  const loop = (t: number) => {
    raf = 0
    const dt = last ? Math.min(48, t - last) : 16
    last = t
    if (anim) {
      const k = 1 - Math.exp(-dt / TAU)
      const lz = Math.log(cam.z)
      const tz = Math.log(anim.z)
      const z = Math.exp(lz + (tz - lz) * k)
      const zDone = Math.abs(tz - Math.log(z)) < 0.0015
      cam.z = zDone ? anim.z : z
      if (anim.anchor) {
        cam.x = anim.anchor.px - anim.anchor.wx * cam.z
        cam.y = anim.anchor.py - anim.anchor.wy * cam.z
        if (zDone) anim = null
      } else {
        const tx = anim.x ?? cam.x
        const ty = anim.y ?? cam.y
        cam.x += (tx - cam.x) * k
        cam.y += (ty - cam.y) * k
        if (zDone && Math.abs(tx - cam.x) < 0.4 && Math.abs(ty - cam.y) < 0.4) {
          cam.x = tx
          cam.y = ty
          anim = null
        }
      }
      dirty = true
    }
    if (dirty) {
      dirty = false
      onFrame(cam, true)
      clearTimeout(settle)
      settle = window.setTimeout(() => onSettle(cam), 160)
    }
    if (anim) raf = requestAnimationFrame(loop)
    else last = 0
  }
  const kick = () => {
    dirty = true
    if (!raf) raf = requestAnimationFrame(loop)
  }

  return {
    get: () => cam,
    /** Where it's going (the end of an ease), or where it is */
    target: (): Cam => (anim ? { z: anim.z, x: anim.anchor ? anim.anchor.px - anim.anchor.wx * anim.z : (anim.x ?? cam.x), y: anim.anchor ? anim.anchor.py - anim.anchor.wy * anim.z : (anim.y ?? cam.y) } : { ...cam }),
    panBy(dx: number, dy: number) {
      if (anim?.anchor) {
        anim.anchor.px += dx
        anim.anchor.py += dy
      } else if (anim) {
        if (anim.x !== undefined) anim.x += dx
        if (anim.y !== undefined) anim.y += dy
      }
      cam.x += dx
      cam.y += dy
      kick()
    },
    /** Zoom by `factor` about a screen point: at once (a pinch), or eased (a wheel's notch, a button) */
    zoomAt(factor: number, px: number, py: number, ease = false) {
      if (ease) {
        const base = anim?.z ?? cam.z
        anim = { z: clampZ(base * factor), anchor: { px, py, wx: (px - cam.x) / cam.z, wy: (py - cam.y) / cam.z } }
      } else {
        anim = null
        const z = clampZ(cam.z * factor)
        cam.x = px - (px - cam.x) * (z / cam.z)
        cam.y = py - (py - cam.y) * (z / cam.z)
        cam.z = z
      }
      kick()
    },
    /** Ease to a camera */
    to(next: Cam, instant = false) {
      if (instant) {
        anim = null
        cam.x = next.x
        cam.y = next.y
        cam.z = clampZ(next.z)
      } else anim = { z: clampZ(next.z), x: next.x, y: next.y }
      kick()
    },
    /** The camera that shows a world rectangle in a screen rectangle, with room around it */
    fitting(r: { x: number; y: number; w: number; h: number }, view: { w: number; h: number; top?: number; bottom?: number }, pad = 64, zMax = 1): Cam {
      const top = view.top ?? 0
      const bottom = view.bottom ?? 0
      const z = clampZ(Math.min((view.w - pad * 2) / Math.max(1, r.w), (view.h - top - bottom - pad * 2) / Math.max(1, r.h), zMax))
      return { z, x: (view.w - r.w * z) / 2 - r.x * z, y: top + (view.h - top - bottom - r.h * z) / 2 - r.y * z }
    },
    refresh: kick,
    stop() {
      cancelAnimationFrame(raf)
      clearTimeout(settle)
    },
  }
}
export type Camera = ReturnType<typeof createCamera>
