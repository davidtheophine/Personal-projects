// The site's GPU view: the rig's own simulation (RigView) on David's saved template, Bands, drawn on
// the screen's black exactly as the rig draws it (every plate in one exposure, fit 0.92), in the look
// the visitor picked. One per page, made on first use, mounted in the screen.
//
//   const v = getSiteView()
//   v.attach(host)           the Engine's canvas fills host; the figure is centred in it
//   v.detach(host)
//   siteDesign(look)         the pattern: Bands in that look ('inks' | 'silver' | 'night' | 'salt')
//
// It draws into a fixed rectangle, the whole canvas (never a getBoundingClientRect a frame), and only
// once the plates are loaded; until then the canvas is the screen's own black. The first figure comes
// in through the latent figure's fade (patterns/latent.js), already lying on the plate.
import * as THREE from 'three'
import * as Engine from '../render/Engine.js'
import { RigView } from '../patterns/view.js'
import { PRESETS, normalize } from '../patterns/design.js'
import { lookDesign } from '../patterns/look.js'
import { mediumOf } from '../engine/liquid.js'
import { session } from '../patterns/session.js'

/** The colour modes, in the top bar's order (Three inks first: the site opens on it). */
export const SITE_LOOKS = [
  { key: 'inks', label: 'Three inks' },
  { key: 'silver', label: 'Silver' },
  { key: 'night', label: 'Night' },
  { key: 'salt', label: 'Salt' },
]
export const GROUND = '#0b0b0c' // the screen's black (the rig's dark ground)
export const SALT_BLEED = 1.04 // the salt plate's face against the screen's shorter side (> 1: no edge shows)

export const siteDesign = (look) => normalize({ ...PRESETS[0].design, look })

/** A fixed speed tier by device, before the view reads its sizes: phones and tablets 'med' (590k
 * grains, 1.5× pixels), desktops 'high'. ?quality=low|med|high still wins (RigView reads it). */
function pickTier() {
  if (typeof window === 'undefined') return
  const touch = window.matchMedia?.('(pointer: coarse)').matches
  const small = Math.min(window.screen?.width || 9999, window.screen?.height || 9999) < 900
  Engine.setQuality(touch || small ? 'med' : 'high')
}

let view = null
export function getSiteView() {
  if (!view) {
    view = new SiteView()
    if (typeof window !== 'undefined') window.__siteView = view // (for the headless checks)
  }
  return view
}

export class SiteView extends RigView {
  constructor() {
    pickTier()
    super()
    this.ground = GROUND
  }

  attach(host) {
    super.attach(host, {})
  }

  // After the first figure, fresh sand (a preset on another number of plates) settles in view: the
  // rig hides the canvas while the first seconds run unseen, which on the site read as the whole
  // thing resetting. The first figure of the page still comes in already lying there.
  syncPlates() {
    super.syncPlates()
    if (this.presettle > 0 && this.shown) {
      this.presettle = 0
      const c = Engine.getRenderer().domElement
      c.style.transition = 'none'
      c.style.opacity = '1'
    }
    if (session.loaded && !(this.presettle > 0)) this.shown = true
  }

  frame({ dt }) {
    if (!this.host) return
    if (!session.loaded) return this.paintGround()
    const s = this.simulate(dt)
    // the Plates view (Plates.jsx, plates3d.js) takes the canvas while it's open: it's called every
    // frame, with the snapshot when there is one (null on a held or presettling frame)
    if (this.stage) return this.stage.frame(s, dt)
    if (s) this.paintScreen(s, dt)
  }

  paintGround() {
    const r = Engine.getRenderer()
    r.setRenderTarget(null)
    this.clear.setStyle(this.ground, THREE.SRGBColorSpace)
    r.setClearColor(this.clear, 1)
    r.clear(true, false, false)
  }

  // the rig's Sand view (view.js paint), on the whole canvas: the look's grains, or the salt through
  // the camera with its shadow's room round the plate
  paintScreen({ d, beat }, dt) {
    this.paintGround()
    this.time += Math.min(dt, 0.1)
    const { width, height } = Engine.size()
    const el = { x: 0, y: 0, width, height }
    if (d.look !== this.lookKey) {
      this.lookKey = d.look
      this.camera.reset()
    }
    const look = lookDesign(d.look)
    if (look) return this.drawLook(el, d, look, beat, dt)
    this.sand.params.groundPrint = [this.clear.r, this.clear.g, this.clear.b]
    this.sand.params.exposure = 2 ** (d.ev || 0)
    this.sand.params.clarity = d.clarity || 0
    this.sand.params.moveLight = d.moveLight ?? 1
    this.sand.setGrain(mediumOf(d.medium).grain)
    // full-bleed (David, 2026-12-16: the plate's lit edge read as an outline round the salt): the
    // plate's face a touch wider than the screen's shorter side, so its bevel and shadow lie outside
    const rect = el
    const fit = SALT_BLEED
    this.camera.render({ shutter: d.shutter, exposureS: d.exposureS, beat, dt }, (target, rc) => this.drawSand(target, rc, d, fit), rect)
  }
}
