// The Writer's GPU view: the rig's simulation (patterns/view.js RigView.simulate: the plates, the
// sand, the measures, unchanged), its plate's picture drawn each frame into a texture in the
// Writer's look, and the 3D scene round it (scene.js). The head's glass shows that texture, exactly,
// and so does the frame being printed: the figure is the rig's own, in its own look.
//
//   const v = getWriterView()
//   v.attach(host) / v.detach(host)
//   v.scene                         the WriterScene
//   v.livePicture                   the live plate's picture (FRAME_PX square, mipmapped)
//   v.drawPlate(d, target, side)    the plate's picture now, its face edge to edge, into a target side
//                                   px square: Salt as Photograph frames it (one exposure of every
//                                   plate); a look by its dots, drawn at the share that keeps the
//                                   rig's dots per pixel
//   v.keepPicture(target)           a copy of the live picture (a frame's picture is what the glass
//                                   showed), its mips made
//   v.onTick(dt, clock, sim)        once a frame, after the plate is drawn (the recorder, the player)
//   dotShare(sidePx)                that share
import * as THREE from 'three'
import { mediumOf } from '../engine/liquid.js'
import { lookOf } from '../looks/design.js'
import { lookDesign } from '../patterns/look.js'
import { RigView } from '../patterns/view.js'
import * as Engine from '../render/Engine.js'
import { Particles } from '../render/Particles.js'
import { WriterScene } from './scene.js'

export const FRAME_PX = 1024 // the live plate's picture, px square
const RIG_PLATE_PX = 900 // about the rig's plate on the stage, device px: a picture this wide draws every grain of a dot look
const RECESS = new THREE.Color(0x0d0d0e) // what a round plate's corners show: the recess under it

/** Of a dot look's grains, the share a picture `sidePx` wide draws, so its dots stay as dense as the rig's. */
export const dotShare = (sidePx) => Math.min(1, (sidePx / RIG_PLATE_PX) ** 2)

let view = null
export function getWriterView() {
  if (!view) {
    view = new WriterView()
    if (typeof window !== 'undefined') window.__writerView = view // (for the headless checks)
  }
  return view
}

export class WriterView extends RigView {
  constructor() {
    super()
    this.plateTarget = new THREE.WebGLRenderTarget(FRAME_PX, FRAME_PX, {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
    })
    this.plateTarget.texture.anisotropy = 8
    this.scene = new WriterScene({ live: this.plateTarget.texture })
    this.clock = 0
    this.recess = [RECESS.r, RECESS.g, RECESS.b]
    this.onTick = null // (dt, clock) once a frame, before drawing: the recorder and the player hook in here
  }

  get livePicture() {
    return this.plateTarget
  }

  attach(host) {
    super.attach(host, {})
  }

  frame({ dt }) {
    if (!this.host) return
    const step = Math.min(dt, 0.1)
    this.clock += step
    const s = this.simulate(dt)
    if (s) this.drawPlate(s.d, this.plateTarget, FRAME_PX)
    this.onTick?.(step, this.clock, s)
    this.scene.render(Engine.getRenderer())
  }

  keepPicture(target) {
    Engine.getRenderer().copyTextureToTexture(this.plateTarget.texture, target.texture)
  }

  drawPlate(d, target, side) {
    const rect = { x: 0, y: 0, width: side, height: side }
    const design = lookDesign(d.look)
    if (!design) {
      // Salt: the plate's face edge to edge, as Photograph frames it, every plate in one exposure
      const P = this.sand.params
      P.groundPrint = this.recess
      P.exposure = 2 ** (d.ev || 0)
      P.clarity = d.clarity || 0
      P.moveLight = d.moveLight ?? 1
      P.flight = 1
      P.out = 0
      this.sand.setGrain(mediumOf(d.medium).grain)
      this.drawSand(target, rect, { ...d, plateView: 'together' }, this.faceFit())
      return
    }
    // a look: every grain a dot (a share of them, for a picture smaller than the rig's plate)
    this.sand.prepare()
    const P = (this.particles ??= new Particles({ grains: this.grains, sand: this.sand }))
    const look = lookOf({ ...design, ev: design.ev + (d.ev || 0) })
    P.render({ look, target, rect, fit: 1, time: this.clock, plates: Math.max(1, this.nPlates), share: dotShare(side) })
  }

  // the plate's face edge to edge: a hair larger than the picture, so its chamfered edge is just out
  faceFit() {
    return 1 / Math.max(0.9, 1 - (2 * (this.sand.params.bevelMm + 0.25)) / this.sand.plateMm)
  }
}
