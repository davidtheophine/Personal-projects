// Particles: the Look Lab's way of showing the salt, grain by grain (shaders/particles.glsl.js).
// Each grain is a spark of light, a dot of paint or a glass bead; its colour follows where it lies
// (how gathered it is, how near the middle, its angle round it, its plate) and so does its glint
// (a facet per grain, a light overhead, to one side or circling). No plate is drawn: the particles
// lie on the look's ground.
//
//   const P = new Particles({ grains, sand })   sand: the SandShade whose height pass says how
//                                               thick the salt lies under each grain
//   P.render({ look, target = null, rect = null, plate = null, fit = 0.82, time = 0, plates = 1, share = 1 })
//                                               draw into the canvas (rect in CSS px, origin
//                                               bottom-left; null: all of it) or a target; the
//                                               plate square is `plate` (CSS px in the canvas) or
//                                               fit × the rect's shorter side, centred, and the
//                                               picture fills the whole rect (a star's rays reach
//                                               past the plate); share: of a dot or bead look's
//                                               grains, the share drawn (the Writer's frames, drawn
//                                               smaller than the rig's plate, keep its dots per px)
//                                               only: one plate's grains alone (its index), or -1
//                                               (the default) every plate's
//   P.counts                                    { body, glints, spikes }: what the last render drew
//   P.dispose()
//
// look (shaders' units; looks/design.js makes one from a design):
//   form 'spark' | 'dot' | 'bead';  place 'grains' | 'painted' | 'rings'
//   size (px on a plate REF_SIDE px wide), stride (one grain in stride), spacing (px, painted)
//   colourBy 'lines' | 'middle' | 'around' | 'plates', palette [[r,g,b] linear…], paint (swatches
//   or blended), accent [[r,g,b]…], accents (share), bands, mix, loose, moveDim, edge (plate units),
//   vary, smear, ev
//   shine 0…1, light 'overhead' | 'side' | 'circling', star 'none' | 'cross' | 'six' | 'rays',
//   starLen (px), starTurn (degrees), prism 0…1, beadShine, ground [r,g,b] linear
import * as THREE from 'three'
import { Pass, rawMaterial, makeTarget, clearTarget, getRenderer, devicePixels, renderObject, timed, size as canvasSize } from './Engine.js'
import { BODY_VS, BODY_FS, CORE_VS, CORE_FS, SPIKE_VS, SPIKE_FS, RESOLVE_FS } from './shaders/particles.glsl.js'

export const REF_SIDE = 600 // a look's sizes are px on a plate this many px wide
const FORMS = { spark: 0, dot: 1, bead: 2 }
const PLACES = { grains: 0, painted: 1, rings: 2 }
const COLOUR_BY = { lines: 0, middle: 1, around: 2, plates: 3 }
const STARS = { none: 0, cross: 1, six: 2, rays: 3 }
const FACET = 0.35 // the facets' tilt spread (slope σ, about 19°)
const GLINT_MIN = 0.05
// Sparks are points of light, never a density: a line is brighter for holding more points, and
// they never blur into one another. Where the salt lies as an even sprinkle there are POINTS_PER_PX
// of them per device px² (fewer, the bigger they are); where it lies thicker, a smaller share of
// its grains is drawn (share ∝ height^−CROWD), so a line is denser but every point stays a point.
const POINT_PEAK = 1 // an average spark's peak in a line (linear), at 0 EV
const POINT_SIGMA = 0.6 // px: the size those counts are for
const POINTS_PER_PX = 0.045
const CROWD = 0.41
// so many glints in the picture, about, at full Glints: as many whatever the count of grains
const GLINTS_LOW = 120
const GLINTS_HIGH = 2400
// rays: a point brighter than RAY_FROM (its peak, linear, at 0 EV: the brightest sixth of a line's
// sparks, and every glint) has them, their root RAY_LIGHT × its light, so the points outshine them
const RAY_FROM = 1.5
const RAY_LIGHT = 0.07

function blend(m, kind) {
  m.blending = THREE.CustomBlending
  m.blendEquation = THREE.AddEquation
  m.blendEquationAlpha = THREE.AddEquation
  if (kind === 'over') {
    m.blendSrc = THREE.OneFactor
    m.blendDst = THREE.OneMinusSrcAlphaFactor
    m.blendSrcAlpha = THREE.OneFactor
    m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor
  } else {
    // light: added to the colour; the paint's coverage (alpha) kept
    m.blendSrc = THREE.OneFactor
    m.blendDst = THREE.OneFactor
    m.blendSrcAlpha = THREE.ZeroFactor
    m.blendDstAlpha = THREE.OneFactor
  }
}

function drawable(material, kind) {
  const g = new THREE.BufferGeometry()
  g.setDrawRange(0, 0)
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity)
  const obj = kind === 'points' ? new THREE.Points(g, material) : new THREE.Mesh(g, material)
  obj.frustumCulled = false
  const scene = new THREE.Scene()
  scene.matrixWorldAutoUpdate = false
  scene.add(obj)
  return { scene, geometry: g, material }
}

export class Particles {
  constructor({ grains, sand }) {
    this.grains = grains
    this.sand = sand
    const r = getRenderer()
    const gl = r.getContext()
    const range = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)
    this.maxPoint = Math.max(1, Math.min(range?.[1] ?? 64, 511))
    this.meanH = new THREE.Vector4(1, 1, 1, 1)
    this.counts = { body: 0, glints: 0, spikes: 0 }
    this.hdr = null
    const layout = grains.layoutUniform
    const palette = Array.from({ length: 8 }, () => new THREE.Vector3())
    const accent = Array.from({ length: 4 }, () => new THREE.Vector3())
    this.u = {
      uSplatLayout: layout,
      uPos: { value: null },
      uVel: { value: null },
      uHeight: { value: null },
      uGrainSize: { value: new Int32Array([grains.size, grains.size]) },
      uGrains: { value: grains.count },
      uStride: { value: 1 },
      uPlace: { value: 0 },
      uLattice: { value: new Int32Array([1, 1]) },
      uSpacing: { value: 0.015 },
      uPlates: { value: 1 },
      uOnlyPlate: { value: -1 },
      uPlateShape: { value: grains.field.shapeFlags },
      uMeanH: { value: this.meanH },
      uGather: { value: new THREE.Vector2(1.2, 4) },
      uMoveRef: { value: grains.params.moveRef },
      uEdge: { value: 0 },
      uLoose: { value: 0.3 },
      uMoveDim: { value: 1 },
      uView: { value: new THREE.Vector4() },
      uTarget: { value: new THREE.Vector2(1, 1) },
      uColourBy: { value: 0 },
      uPalette: { value: palette },
      uPaletteN: { value: 2 },
      uPaint: { value: 0 },
      uAccent: { value: accent },
      uAccentN: { value: 0 },
      uAccents: { value: 0 },
      uBands: { value: 1 },
      uMix: { value: 0 },
      uLightMode: { value: 0 },
      uLamp: { value: new THREE.Vector3(0, 0, 1) },
      uFacet: { value: FACET },
      uShine: { value: 0.02 },
      uGlintMin: { value: GLINT_MIN },
      uGlints: { value: 0 },
      uPrism: { value: 0 },
      uForm: { value: 0 },
      uSizePx: { value: 1 },
      uSparkLight: { value: 1 },
      uPointShare: { value: 1 },
      uDotShare: { value: 1 },
      uCrowd: { value: CROWD },
      uVary: { value: 0 },
      uSmear: { value: 0 },
      uMaxPoint: { value: this.maxPoint },
      uBeadShine: { value: 0.8 },
      uGlintLight: { value: 2 },
      uCorePx: { value: 0.7 },
      uFringePx: { value: 1 },
      uStarPx: { value: 20 },
      uStar: { value: 0 },
      uSpikeStride: { value: 1 },
      uStarTurn: { value: 0 },
      uSpikePx: { value: 0.55 },
      uRayFrom: { value: RAY_FROM },
      uRayLight: { value: RAY_LIGHT },
    }
    this.body = drawable(rawMaterial({ vertexShader: BODY_VS, fragmentShader: BODY_FS, uniforms: this.u }), 'points')
    this.core = drawable(rawMaterial({ vertexShader: CORE_VS, fragmentShader: CORE_FS, uniforms: this.u }), 'points')
    this.spike = drawable(rawMaterial({ vertexShader: SPIKE_VS, fragmentShader: SPIKE_FS, uniforms: this.u }), 'mesh')
    blend(this.core.material, 'light')
    blend(this.spike.material, 'light')
    this.resolve = new Pass({
      fragmentShader: RESOLVE_FS,
      uniforms: { uHdr: { value: null }, uOrigin: { value: new Int32Array([0, 0]) }, uGround: { value: new THREE.Vector3() } },
    })
  }

  // the half-float picture, grown in steps so a resize doesn't rebuild it every frame
  fitHdr(w, h) {
    const W = Math.ceil(w / 256) * 256
    const H = Math.ceil(h / 256) * 256
    if (this.hdr && this.hdr.width >= w && this.hdr.height >= h && this.hdr.width <= W + 512 && this.hdr.height <= H + 512) return
    this.hdr?.dispose()
    this.hdr = makeTarget(W, H, { type: THREE.HalfFloatType })
  }

  render({ look, target = null, rect = null, plate = null, fit = 0.82, time = 0, plates = 1, share = 1, only = -1 } = {}) {
    const L = look
    const g = this.grains
    const u = this.u
    const dev = devicePixels(target, rect)
    if (dev.width < 2 || dev.height < 2) return
    this.fitHdr(dev.width, dev.height)
    // the plate's square: given (CSS px in the canvas, like rect), or fit × the rect, centred
    let side = Math.min(dev.width, dev.height) * fit
    let cx = dev.width / 2
    let cy = dev.height / 2
    if (plate) {
      const dpr = target ? 1 : getRenderer().getPixelRatio()
      side = plate.width * dpr
      cx = (plate.x + plate.width / 2) * dpr - dev.x
      cy = (plate.y + plate.height / 2) * dpr - dev.y
    }
    const s = side / REF_SIDE // device px per look px
    u.uView.value.set(cx, cy, side, 0)
    u.uTarget.value.set(dev.width, dev.height)
    u.uPos.value = g.textures.pos
    u.uVel.value = g.textures.vel
    u.uHeight.value = this.sand.height.texture
    u.uGrainSize.value[0] = g.size
    u.uGrainSize.value[1] = g.size
    u.uGrains.value = g.count
    u.uPlates.value = Math.max(1, Math.min(4, plates))
    u.uOnlyPlate.value = only >= 0 && only < u.uPlates.value ? only | 0 : -1
    u.uMoveRef.value = g.params.moveRef
    this.sand.meanHeights(this.meanH)

    // where the spots are
    const form = FORMS[L.form] ?? 0
    const place = form === 0 ? 0 : (PLACES[L.place] ?? 0)
    u.uForm.value = form
    u.uPlace.value = place
    // sparks thin themselves (uPointShare); dots and beads where the grains lie, one in stride
    const stride = place === 0 && form !== 0 ? Math.max(1, Math.round(L.stride || 1)) : 1
    u.uStride.value = stride
    u.uDotShare.value = Math.max(0, Math.min(1, share))
    let spots
    if (place === 0) spots = Math.ceil(g.count / stride)
    else {
      const sp = Math.max(2, L.spacing) / REF_SIDE
      u.uSpacing.value = sp
      if (place === 1) {
        const cols = Math.ceil(1 / sp) + 2
        const rows = Math.ceil(1 / (sp * 0.8660254)) + 2
        u.uLattice.value[0] = cols
        u.uLattice.value[1] = rows
        spots = cols * rows
      } else {
        const K = Math.ceil(0.72 / sp)
        const M = Math.floor(2 * Math.PI * (K - 0.5)) + 1
        u.uLattice.value[0] = K
        u.uLattice.value[1] = M
        spots = K * M
      }
    }
    const sizePx = Math.max(form === 0 ? 0.6 : 1, (place === 0 ? L.size : Math.min(L.size, L.spacing * 0.96)) * s)
    u.uSizePx.value = sizePx

    // colour by position
    u.uColourBy.value = COLOUR_BY[L.colourBy] ?? 0
    const pal = L.palette?.length ? L.palette : [[0.2, 0.2, 0.2], [1, 1, 1]]
    u.uPaletteN.value = Math.min(8, pal.length)
    for (let i = 0; i < 8; i++) u.uPalette.value[i].fromArray(pal[Math.min(i, pal.length - 1)])
    const acc = L.accent || []
    u.uAccentN.value = Math.min(4, acc.length)
    for (let i = 0; i < 4; i++) u.uAccent.value[i].fromArray(acc[Math.min(i, Math.max(0, acc.length - 1))] ?? [1, 1, 1])
    u.uAccents.value = acc.length ? L.accents || 0 : 0
    u.uPaint.value = form === 0 ? 0 : 1
    u.uBands.value = Math.max(1, L.bands || 1)
    u.uMix.value = L.mix || 0
    u.uLoose.value = L.loose ?? 0.3
    u.uMoveDim.value = L.moveDim ?? 1
    u.uEdge.value = L.edge || 0
    u.uGather.value.fromArray(L.gather || [1.2, 4])
    u.uVary.value = form === 0 ? (L.vary ?? 0) : 0
    u.uSmear.value = form === 0 ? (L.smear ?? 0) : 0
    u.uBeadShine.value = L.beadShine ?? 0.8

    // a spark's light is its peak; how many there are is set per px² (POINTS_PER_PX, CROWD), the
    // grains spread over the plate's square (all plates in one)
    const exposure = 2 ** (L.ev || 0)
    const sigma = Math.max(0.42, sizePx / 2.5)
    const d0 = spots / (side * side) // grains per px² of an even sprinkle
    u.uPointShare.value = Math.min(1, (POINTS_PER_PX / Math.max(1e-9, d0)) * (POINT_SIGMA / sigma) ** 2)
    u.uCrowd.value = CROWD
    u.uSparkLight.value = POINT_PEAK * exposure * Math.min(1, POINT_SIGMA / sigma)

    // the light and the glints
    const light = L.light || 'overhead'
    u.uLightMode.value = light === 'overhead' ? 0 : 1
    if (light === 'side') u.uLamp.value.set(-0.85, 0.85, 0.5)
    else if (light === 'circling') {
      const a = (time * 2 * Math.PI) / 16 + 2.4
      u.uLamp.value.set(0.62 * Math.cos(a), 0.62 * Math.sin(a), 0.42)
    }
    const shine = Math.max(0, Math.min(1, L.shine || 0))
    // the share of the spots that glint, for so many in the picture
    let glintShare = Math.min(0.25 * shine, (GLINTS_LOW + GLINTS_HIGH * shine * shine) / Math.max(1, spots))
    if (light !== 'overhead') {
      // a lamp off to one side catches fewer facets: as many glints, gathered toward it
      const l = u.uLamp.value
      const n = Math.hypot(l.x, l.y, l.z)
      const hz = l.z / n + 1
      const need2 = ((l.x / n) ** 2 + (l.y / n) ** 2) / (hz * hz)
      glintShare = Math.min(0.25, glintShare / Math.exp(-need2 / (2 * FACET * FACET)))
    }
    u.uShine.value = FACET * Math.sqrt(glintShare / 3)
    u.uPrism.value = L.prism || 0
    u.uGlintLight.value = 2.2 * exposure
    u.uCorePx.value = Math.min(0.9, Math.max(0.5, 0.3 * s))
    u.uFringePx.value = 0.5 * s
    const star = STARS[L.star] ?? 0
    u.uStar.value = star
    u.uStarPx.value = (L.starLen || 0) * s
    u.uStarTurn.value = (((L.starTurn ?? 12) * Math.PI) / 180) % Math.PI
    u.uSpikePx.value = Math.min(0.6, Math.max(0.42, 0.2 * s))
    // rays from the middle on every point bright enough; a cross or six on the brightest only
    u.uRayFrom.value = star === 3 ? RAY_FROM : RAY_FROM * 2
    u.uRayLight.value = RAY_LIGHT
    const lines = star === 1 ? 2 : star === 2 ? 3 : 1
    // every spot is a candidate (the ones too dim for a spike are culled in the vertex stage), one in
    // a few only past a few million vertices
    const spikeStride = star === 0 ? 1 : Math.max(1, Math.round((spots * lines) / 3000000))
    u.uSpikeStride.value = spikeStride

    const glints = shine > 0
    u.uGlints.value = glints ? 1 : 0
    this.body.geometry.setDrawRange(0, spots)
    this.core.geometry.setDrawRange(0, glints ? spots : 0)
    // sparks have rays of their own light; paint only where it glints
    const cand = star > 0 && (form === 0 || glints) ? Math.ceil(spots / spikeStride) : 0
    this.spike.geometry.setDrawRange(0, cand * lines * 6)
    this.counts = { body: spots, glints: glints ? spots : 0, spikes: cand * lines }

    blend(this.body.material, form === 0 ? 'light' : 'over')
    const vp = { x: 0, y: 0, width: dev.width, height: dev.height }
    timed('looks.particles', () => {
      clearTarget(this.hdr)
      renderObject(this.body.scene, this.hdr, vp)
      if (glints) renderObject(this.core.scene, this.hdr, vp)
      if (cand) renderObject(this.spike.scene, this.hdr, vp)
    })
    const R = this.resolve.uniforms
    R.uHdr.value = this.hdr.texture
    R.uOrigin.value[0] = dev.x
    R.uOrigin.value[1] = dev.y
    R.uGround.value.fromArray(L.ground || [0, 0, 0])
    this.resolve.render(target, rect)
  }

  /** The whole canvas, in CSS px (origin bottom-left), for render({ rect }). */
  static canvasRect() {
    const c = canvasSize()
    return { x: 0, y: 0, width: c.width, height: c.height }
  }

  dispose() {
    this.hdr?.dispose()
    for (const d of [this.body, this.core, this.spike]) {
      d.geometry.dispose()
      d.material.dispose()
    }
    this.resolve.dispose()
  }
}
