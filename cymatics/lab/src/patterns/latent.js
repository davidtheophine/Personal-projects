// The first figure, ready when the picture shows. When the sand is freshly sprinkled under the
// bow (session.bow, engine/bow.js), the bow's first seconds run as sand steps before anything is
// drawn: a few frames of work, then the canvas fades in on a figure already lying there, still
// sharpening. The rig's and the Wall's GPU views both use it.
import * as Engine from '../render/Engine.js'
import { session } from './session.js'

export const PRESETTLE_STEPS = 150 // 2.5 s of sand, at 60 steps a second
const PER_FRAME = 30
const FADE_MS = 700

/** Start hiding the canvas while view.presettle steps run (view: { presettle }). */
export function beginPresettle(view) {
  view.presettle = PRESETTLE_STEPS
  const c = Engine.getRenderer().domElement
  c.style.transition = 'none'
  c.style.opacity = '0'
}

/**
 * Run this frame's share of the hidden steps (view: { field, grains, nPlates, presettle }).
 * Returns true while it is still settling (the frame draws nothing else).
 */
export function runPresettle(view, step) {
  if (!(view.presettle > 0)) return false
  if (!session.bow || session.driven) {
    view.presettle = 0
    reveal()
    return false
  }
  const n = Math.min(view.presettle, PER_FRAME)
  for (let i = 0; i < n; i++) {
    for (let p = 0; p < view.nPlates; p++) {
      const sh = session.takeShapes(p)
      if (sh) {
        view.field.setShapes(p, sh)
        view.shapes[p] = sh
      }
    }
    view.field.update()
    view.grains.step(step)
    session.advanceBow(step)
    if (i % 3 === 2) view.grains.splat()
  }
  view.grains.splat()
  view.presettle -= n
  if (view.presettle <= 0) reveal()
  return view.presettle > 0
}

/** Stop settling and show the canvas (a liquid on the plate: there's no sand to settle). */
export function endPresettle(view) {
  if (!(view.presettle > 0)) return
  view.presettle = 0
  reveal()
}

function reveal() {
  const c = Engine.getRenderer().domElement
  if (c.style.opacity === '1') return
  c.style.transition = `opacity ${FADE_MS}ms ease-out`
  c.style.opacity = '1'
}
