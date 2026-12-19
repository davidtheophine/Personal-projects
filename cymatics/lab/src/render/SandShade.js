// SandShade: the rig's "Sand" view. A top-down photograph of salt on a black steel plate, shaded
// in plate space from the grains' trail.
//
//   const sand = new SandShade({ grains })
//   sand.params                       see DEFAULTS (light, exposure, materials, the bolt); uniforms
//                                     only, so any look can change them per frame
//   sand.render({ plate = 0, target = null, rect, fit = 0.82, zoom = 1, center = [0, 0], blend })
//                                     draw one plate into the canvas (rect in CSS px, origin
//                                     bottom-left, as Engine.rectOf gives) or a target (rect in its
//                                     px). The plate square is fit × min(width, height) wide, times
//                                     zoom, centred on `center` (plate units); the rest of the rect
//                                     is the ground. Several plates: one render per plate, each in
//                                     its own rect (side by side), or all in one rect with
//                                     blend: 'lighten' after the first (one exposure: the salt of
//                                     every plate on one picture).
//                                     wall: tile the rect instead (fit and zoom are ignored):
//                                       { kind: 'sheet', cells, offset }   plate is a sheet: its
//                                         squares edge to edge, each with its own grains on the
//                                         same figure and its own post
//                                       { kind: 'print', cells, rule, plates, turn, offset,
//                                         together }  the photo of plates 0…plates−1 (taking
//                                         turns square by square, or together: all of them in one
//                                         exposure in every square), cropped to a square plate's
//                                         face, placed by rule: 'repeat' | 'mirror' | 'turn' |
//                                         'scatter'
//                                       cells: squares across the rect's width; turn: degrees
//                                       (45 sets the lattice on its corner); offset: where the
//                                       rect's centre falls, in squares (default [0.5, 0.5]: a
//                                       corner, the centre of a mirrored block)
//   sand.prepare()                    the plate-space passes (height, relief) for every plate: once
//                                     per frame, called by render() when the grains or light changed
//   sand.setPlateShape(p, shape)      = field.setPlateShape ('square' | 'circle': a turned disc)
//   sand.setDrive(x, y)               plate 0's bolt (kept for convenience: the bolt of plate p is
//                                     drawn where grains.setDrive(p, { x, y, boltMm }) put it, when
//                                     boltMm > 0 and params.bolt)
//   sand.dispose()
//
//   params.groundPrint                [r, g, b] linear, or null: the table then prints as exactly this
//                                     (the lab's ground), whatever the light and exposure, so the
//                                     canvas cleared to it meets the view without an edge; null:
//                                     params.ground is the table's albedo
//   sand.shadowReach()                how far the plate's shadow reaches past its edge (plate units,
//                                     along x or y): room to leave round a plate so it isn't cut
//   sand.setGrain(name)               the grains: 'salt' (white cubes) or 'sand' (tan and quartz), GRAINS
//   params.flight                     the salt in flight: 1 shown (live), 0 left out (a photograph)
//   params.moveLight                  moving salt's brightness against still salt's: 1 the same; lower
//                                     dims the hopping grains, and the salt round them where it keeps
//                                     hopping (a marked liberty of the picture)
//   params.out                        0 the picture; 1 a mask for prints: R the grains' coverage, G the
//                                     plate, B powder (no light, exposure or tone; the noise cap applies)
//   params.medium                     what's on the plate (engine/liquid.js MEDIA[…].shader): 0 salt;
//                                     a liquid layer instead (1 mercury, 2 water under a ring light,
//                                     3 caustics), with params.faraday = per plate [k rad/mm, Γ_c g,
//                                     steepness, capillary length mm], liquidMm, time (s)
//
// Light: one key light (a softbox, angular radius lightSize) at azimuth / elevation, plus a dim fill,
// the dim room a mirror sees with the camera's black flag straight up, and a white bounce card
// opposite the key. The plate floats standMm above a plain dark surface, so its shadow falls there.
// HDR → exposure → AgX → sRGB, in the shader. No glows, no vignette.
import * as THREE from 'three'
import { Pass, makeTarget, devicePixels, timed } from './Engine.js'
import { HEIGHT_FS, RELIEF_FS, SAND_FS, SAND_LIQUID_FS } from './shaders/sand.glsl.js'
import { sceneFor } from './tone.js'

// the print's rules (shaders/sand.glsl.js tilePlate)
const RULES = { repeat: 0, mirror: 1, turn: 2, scatter: 3 }

export const DEFAULTS = {
  azimuth: 135, // degrees, from +x toward +y: the key light comes from the upper left
  elevation: 30, // degrees above the plate: a raking light
  lightSize: 8, // degrees, the softbox's angular radius (shadow softness)
  key: 3.6, // key irradiance
  ambient: 0.14, // the room's fill
  envTop: 0.16, // the overhead diffuser, as a mirror sees it
  card: 0.5, // the white bounce card opposite the key, as a mirror sees it
  exposure: 1,
  salt: [0.86, 0.865, 0.87], // albedo, linear
  saltB: null, // a second albedo: each grain takes its own mix of the two (null: all the first)
  powder: [0.8, 0.8, 0.79],
  ground: [0.0065, 0.0065, 0.0068], // the dark surface under the plate
  groundPrint: null, // or what that surface should print as (linear): its albedo is then worked out
  standMm: 14, // the plate's height above it
  bevelMm: 0.55, // the turned chamfer on the edge
  cornerMm: 1.0,
  glint: 10, // glint strength
  glintSharp: 240, // glint lobe exponent (higher = rarer, smaller)
  powderMm: 0.06, // powder pile height per grain per texel
  grainRelief: 0.5, // how far a grain's top tilts from the pile's surface (tan)
  bolt: false, // the nut and bolt on top of the drive point (off: the plate is driven from below)
  clarity: 0, // the noise cap, 0 … 1: salt lying no thicker than an even sprinkle (not yet in a line) fades from the picture
  flight: 1, // how much of the salt in flight shows (0: none, for a photograph that leaves the dancing grains out)
  moveLight: 1, // moving salt's brightness against still salt's (1: the same; lower dims the dance, a marked liberty)
  out: 0, // 0 the picture; 1 a mask for prints (R: the grains' coverage, G: the plate, B: powder)
  // a liquid instead of the salt (engine/liquid.js)
  medium: 0,
  faraday: [
    [3, 3, 0.25, 2],
    [3, 3, 0.25, 2],
    [3, 3, 0.25, 2],
    [3, 3, 0.25, 2],
  ],
  liquidMm: 4,
  time: 0,
  disperse: [1 - 1 / 1.331, 1 - 1 / 1.334, 1 - 1 / 1.338],
  order: [0.3, 1.5],
}

/**
 * What the grains are (MEDIA[…].grain): their colours (linear albedo; each grain takes its own mix
 * of the two) and their faces' glints. Salt: clear cubes with flat faces, so bright, sharp glints.
 * Sand: quartz, rounded and frosted by the sea, grains of several tones and duller, broader
 * glints. The grains move the same either way (the Sand unit's dials).
 */
export const GRAINS = {
  salt: { salt: [0.86, 0.865, 0.87], saltB: null, glint: 10, glintSharp: 240 },
  // beach sand through AgX: a mix of tan grains and pale quartz ones, lit at about (196, 180, 150)
  // and (200, 194, 176), hue 39–44° at HSL saturation 0.18–0.33 (David, 2026-12-07: the gold was
  // "too yellow… make it lighter and more like the colour of actual sand"); well under the lab's
  // orange line (hue 15–45° at saturation over 0.45)
  sand: { salt: [0.84, 0.6, 0.25], saltB: [0.95, 0.84, 0.5], glint: 4, glintSharp: 110 },
}

export class SandShade {
  constructor({ grains }) {
    this.grains = grains
    this.params = { ...DEFAULTS }
    this.light = new THREE.Vector3()
    this.preparedFor = ''
    this.height = null
    this.relief = null
    const layout = grains.layoutUniform

    this.heightPass = new Pass({
      fragmentShader: HEIGHT_FS,
      uniforms: {
        uSplatLayout: layout,
        uTrail: { value: null },
        uHGrainMm: { value: 0.1 },
        uHPowderMm: { value: 0.05 },
      },
    })
    this.reliefPass = new Pass({
      fragmentShader: RELIEF_FS,
      uniforms: {
        uSplatLayout: layout,
        uHeight: { value: null },
        uPlateMm: { value: 240 },
        uLight: { value: this.light },
        uLightSize: { value: 0.04 },
        uMaxH: { value: 8 },
      },
    })
    this.sandPass = new Pass({
      fragmentShader: SAND_FS,
      uniforms: {
        ...grains.field.uniforms,
        uSplatLayout: layout,
        uTrail: { value: null },
        uMove: { value: null },
        uStepSalt: { value: 0 },
        uHeight: { value: null },
        uRelief: { value: null },
        uPlate: { value: 0 },
        uShapes: { value: grains.field.shapeFlags },
        uTiling: { value: 0 },
        uRule: { value: 0 },
        uTilePlates: { value: 1 },
        uTogether: { value: 0 },
        uWallTurn: { value: new THREE.Vector4(1, 0, 0, 1) },
        uCrop: { value: 1 },
        uView: { value: new THREE.Vector4() },
        uPlateMm: { value: 240 },
        uLight: { value: this.light },
        uLightSize: { value: 0.04 },
        uKey: { value: 2 },
        uAmbient: { value: 0.1 },
        uEnvTop: { value: 0.05 },
        uCard: { value: 0.3 },
        uExposure: { value: 1 },
        uGrainArea: { value: 0.4 },
        uPowderArea: { value: 0.2 },
        uSalt: { value: new THREE.Vector3() },
        uSaltB: { value: new THREE.Vector3() },
        uPowder: { value: new THREE.Vector3() },
        uGround: { value: new THREE.Vector3() },
        uStandMm: { value: 30 },
        uBevelMm: { value: 0.5 },
        uCornerMm: { value: 1 },
        uGlint: { value: 6 },
        uGlintSharp: { value: 240 },
        uGrainCell: { value: 0.0006 },
        uGrainRelief: { value: 0.5 },
        uPosts: { value: grains.posts },
        uBlocks: { value: grains.blocks },
        uBolts: { value: new Int32Array(4) },
        uMedium: { value: 0 },
        uFaraday: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(3, 3, 0.25, 2)) },
        uLiquidMm: { value: 4 },
        uTime: { value: 0 },
        uDisperse: { value: new THREE.Vector3() },
        uOrder: { value: new THREE.Vector2() },
        uClarity: { value: 0 },
        uMeanH: { value: new THREE.Vector4(1, 1, 1, 1) },
        uFlight: { value: 1 },
        uMoveLight: { value: 1 },
        uOut: { value: 0 },
      },
    })
    // the liquids' program: the same uniforms
    this.liquidPass = new Pass({ fragmentShader: SAND_LIQUID_FS, uniforms: this.sandPass.uniforms })
    this.fitTargets()
  }

  // the height and relief targets follow the grains' splat atlas
  fitTargets() {
    const { width, height } = this.grains.splatLayout
    if (this.height && this.height.width === width && this.height.height === height) return
    this.height?.dispose()
    this.relief?.dispose()
    this.height = makeTarget(width, height, { type: THREE.HalfFloatType, format: THREE.RedFormat, filter: THREE.LinearFilter })
    this.relief = makeTarget(width, height, { type: THREE.HalfFloatType, filter: THREE.LinearFilter })
    this.reliefPass.uniforms.uHeight.value = this.height.texture
    this.sandPass.uniforms.uHeight.value = this.height.texture
    this.sandPass.uniforms.uRelief.value = this.relief.texture
    this.preparedFor = ''
  }

  setDrive(x, y) {
    const d = this.grains.drive[0]
    this.grains.setDrive(0, { ...d, x, y })
  }

  /** The grains' colours and glints (GRAINS: 'salt' | 'sand'). */
  setGrain(name) {
    Object.assign(this.params, GRAINS[name] ?? GRAINS.salt)
  }

  setPlateShape(p, shape, bloch) {
    this.grains.setPlateShape(p, shape, bloch)
  }

  get plateMm() {
    return this.grains.plateMeters * 1000
  }

  updateLight() {
    const P = this.params
    const az = (P.azimuth * Math.PI) / 180
    const el = (P.elevation * Math.PI) / 180
    this.light.set(Math.cos(az) * Math.cos(el), Math.sin(az) * Math.cos(el), Math.sin(el)).normalize()
  }

  // the key's shadow is the plate moved away from the light by stand·cot(elevation), softened by the
  // light's size; the room's light it hides reaches 2.5 stands (shaders/sand.glsl.js onePlate)
  shadowReach() {
    const P = this.params
    this.updateLight()
    const L = this.light
    const stand = P.standMm / this.plateMm
    const lz = Math.max(L.z, 0.05)
    const key = (Math.max(Math.abs(L.x), Math.abs(L.y)) / lz) * stand + (stand * Math.tan((P.lightSize * Math.PI) / 180)) / lz
    return Math.max(key, 2.5 * stand)
  }

  // the table's albedo that prints as params.groundPrint: unshadowed, the shader lights it by
  // key·L.z + 4·ambient, then the exposure and AgX
  groundAlbedo() {
    const P = this.params
    if (!P.groundPrint) return P.ground
    const lit = (P.key * this.light.z + P.ambient * 4) * P.exposure
    const key = `${P.groundPrint.join(',')}|${lit}`
    if (key !== this.groundKey) {
      this.groundKey = key
      this.groundValue = sceneFor(P.groundPrint).map((x) => x / Math.max(lit, 1e-6))
    }
    return this.groundValue
  }

  prepare() {
    const P = this.params
    const g = this.grains
    this.fitTargets()
    this.updateLight()
    const key = `${g.splats}:${g.splatLayout.width}x${g.splatLayout.height}:${P.azimuth}:${P.elevation}:${P.lightSize}:${g.params.grainMm}:${P.powderMm}:${g.plateMeters}`
    if (key === this.preparedFor) return
    this.preparedFor = key
    timed('sand.prepare', () => {
      const h = this.heightPass.uniforms
      h.uTrail.value = g.textures.trail
      h.uHGrainMm.value = g.heightPerGrain * this.plateMm
      h.uHPowderMm.value = P.powderMm
      this.heightPass.render(this.height)
      const r = this.reliefPass.uniforms
      r.uPlateMm.value = this.plateMm
      r.uLightSize.value = (P.lightSize * Math.PI) / 180
      this.reliefPass.render(this.relief)
    })
  }

  render({ plate = 0, target = null, rect = null, fit = 0.82, zoom = 1, center = [0, 0], blend = 'none', wall = null } = {}) {
    if (!this.params.medium) this.prepare()
    else this.updateLight()
    const P = this.params
    const g = this.grains
    const dev = devicePixels(target, rect)
    const u = this.sandPass.uniforms
    u.uTrail.value = g.textures.trail
    u.uMove.value = g.textures.density
    u.uStepSalt.value = g.frame >>> 0
    u.uPlate.value = plate
    if (wall) {
      // one square is one plate unit; the rect's centre sits at `offset` squares
      const side = dev.width / Math.max(0.5, wall.cells ?? 6)
      const [ox, oy] = wall.offset ?? [0.5, 0.5]
      const a = ((wall.turn ?? 0) * Math.PI) / 180
      const c = Math.cos(a)
      const s = Math.sin(a)
      // view → lattice: turn the view by −a, then shift so the centre lands on the offset
      u.uView.value.set(dev.x + dev.width / 2, dev.y + dev.height / 2, side, 0)
      u.uWallTurn.value.set(c, -s, s, c)
      u.uTiling.value = wall.kind === 'sheet' ? 1 : 2
      u.uRule.value = RULES[wall.rule] ?? 0
      u.uTilePlates.value = Math.max(1, Math.min(4, wall.plates ?? 1))
      u.uTogether.value = wall.together ? 1 : 0
      u.uCrop.value = 1 - (2 * (P.bevelMm + 0.25)) / this.plateMm
      // the lattice point `offset` lands on the rect's centre: v = R(−a)·w, so w = R(a)·offset
      u.uView.value.x -= (c * ox - s * oy) * side
      u.uView.value.y -= (s * ox + c * oy) * side
    } else {
      const side = Math.min(dev.width, dev.height) * fit * zoom
      u.uView.value.set(dev.x + dev.width / 2 - center[0] * side, dev.y + dev.height / 2 - center[1] * side, side, 0)
      u.uTiling.value = 0
      u.uWallTurn.value.set(1, 0, 0, 1)
    }
    for (let p = 0; p < 4; p++) u.uBolts.value[p] = P.bolt && g.drive[p].boltMm > 0 ? 1 : 0
    u.uPlateMm.value = this.plateMm
    u.uLightSize.value = (P.lightSize * Math.PI) / 180
    u.uKey.value = P.key
    u.uAmbient.value = P.ambient
    u.uEnvTop.value = P.envTop
    u.uCard.value = P.card
    u.uExposure.value = P.exposure
    u.uGrainArea.value = g.grainArea
    u.uPowderArea.value = g.grainArea * 0.6
    u.uSalt.value.fromArray(P.salt)
    u.uSaltB.value.fromArray(P.saltB ?? P.salt)
    u.uPowder.value.fromArray(P.powder)
    u.uGround.value.fromArray(this.groundAlbedo())
    u.uStandMm.value = P.standMm
    u.uBevelMm.value = P.bevelMm
    u.uCornerMm.value = P.cornerMm
    u.uGlint.value = P.glint
    u.uGlintSharp.value = P.glintSharp
    u.uGrainCell.value = g.grainPlate
    u.uGrainRelief.value = P.grainRelief
    u.uMedium.value = P.medium | 0
    for (let p = 0; p < 4; p++) u.uFaraday.value[p].fromArray(P.faraday[p] ?? P.faraday[0])
    u.uLiquidMm.value = P.liquidMm
    u.uTime.value = P.time
    u.uDisperse.value.fromArray(P.disperse)
    u.uOrder.value.fromArray(P.order)
    u.uClarity.value = Math.max(0, Math.min(1, P.clarity || 0))
    if (u.uClarity.value > 0) this.meanHeights(u.uMeanH.value)
    u.uFlight.value = Math.max(0, Math.min(1, P.flight ?? 1))
    u.uMoveLight.value = Math.max(0, Math.min(1, P.moveLight ?? 1))
    u.uOut.value = P.out | 0
    // blend 'lighten': each pixel keeps the brighter of this plate and what is there (several plates
    // in one exposure: the ground and the plates are the same in each, so only the salt adds)
    const pass = P.medium ? this.liquidPass : this.sandPass
    const m = pass.material
    if (blend === 'lighten') {
      m.blending = THREE.CustomBlending
      m.blendEquation = THREE.MaxEquation
      m.blendEquationAlpha = THREE.MaxEquation
    } else m.blending = THREE.NoBlending
    timed('sand.view', () => pass.render(target, rect))
    m.blending = THREE.NoBlending
  }

  // each plate's pile height under an even sprinkle, mm (the height pass's units): its grains over
  // its tile's texels on the plate (a disc covers π/4 of its square)
  meanHeights(out) {
    const g = this.grains
    const T = g.splatLayout.T
    const hSand = g.heightPerGrain * this.plateMm
    const hPowder = this.params.powderMm
    const flags = g.field.shapeFlags
    for (let p = 0; p < 4; p++) {
      const pl = g.plates?.[p]
      const n = pl ? pl.end - pl.start : 0
      const powder = Math.min(1, Math.max(0, pl?.powder ?? 0))
      const texels = T * T * (flags[p] === 1 ? Math.PI / 4 : 1)
      const h = (n * ((1 - powder) * hSand + powder * hPowder)) / texels
      out.setComponent(p, h > 0 ? h : 1)
    }
  }

  dispose() {
    this.height.dispose()
    this.relief.dispose()
    this.heightPass.dispose()
    this.reliefPass.dispose()
    this.sandPass.dispose()
    this.liquidPass.dispose()
  }
}
