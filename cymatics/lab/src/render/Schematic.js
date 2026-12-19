// Schematic: the rig's "Schematic" view of a plate's vibration.
//
//   const schematic = new Schematic({ field })
//   schematic.params              see DEFAULTS; style 'phase' (diverging colour + nodal lines) or
//                                 'engraving' (black hairlines on warm white paper); phase is the
//                                 strobe phase φ in radians (the caller advances it, slowly)
//   schematic.setDrive(p, x, y)   plate p's drive point, plate units (the marker)
//   schematic.setPosts(p, [[x, y], …], C)   a post in every square of a C×C block (as Grains)
//   schematic.setPlateShape(p, s) = field.setPlateShape ('square' | 'circle'): the colour and the
//                                 lines are clipped to the disc, with a circular outline
//   schematic.render({ target = null, rect, fit = 0.82, zoom = 1, center = [0, 0], dpr, wall })
//                                 same placement rules as SandShade.render (wall too: a sheet's
//                                 squares, or the print); line widths are CSS px × dpr (the
//                                 canvas's pixel ratio, or 1 for a target unless given)
//   schematic.dispose()
//
// What it shows: u(φ) = √2 (u0 cos φ + u1 sin φ), coloured blue (−) ↔ white (0) ↔ crimson (+),
// scaled by the plate's peak √(2 max V); the nodal lines u(φ) = 0 as isolines of constant width
// (|u| / |∇u| from analytic gradients, so they stay crisp at any zoom with exact: true). With one
// shape the lines are u0's and only the colour breathes. Several plates: the first gives the
// colour, each draws its nodal lines in its own ink.
import * as THREE from 'three'
import { Pass, devicePixels, getRenderer, timed } from './Engine.js'
import { SCHEMATIC_FS } from './shaders/schematic.glsl.js'

export const DEFAULTS = {
  style: 'phase',
  phase: 0,
  plates: [0],
  exact: false,
  line: 1.15, // nodal lines, CSS px
  outline: 1, // the plate's outline, CSS px
  marker: 5, // the drive ring's radius, CSS px
  ground: '#121212',
  outlineInk: '#7d7d7d',
  inks: ['#111111', '#0e2a6b', '#6a0d22', '#3a3a3a'],
  cold: '#1b45a7', // hue ~222°
  warm: '#b81430', // hue ~350°: crimson, never orange
  zero: '#f7f7f6',
  paper: '#f3f1eb',
  ink: '#151515',
}

const srgb = (hex) => new THREE.Color().setStyle(hex, THREE.SRGBColorSpace)

export class Schematic {
  constructor({ field }) {
    this.field = field
    this.params = { ...DEFAULTS, inks: DEFAULTS.inks.slice(), plates: DEFAULTS.plates.slice() }
    this.posts = new Float32Array(128)
    this.blocks = new Int32Array([1, 1, 1, 1])
    this.pass = new Pass({
      fragmentShader: SCHEMATIC_FS,
      uniforms: {
        ...field.uniforms,
        uView: { value: new THREE.Vector4() },
        uStyle: { value: 0 },
        uCount: { value: 1 },
        uList: { value: new Int32Array([0, 1, 2, 3]) },
        uPosts: { value: this.posts },
        uBlocks: { value: this.blocks },
        uPhase: { value: 0 },
        uExact: { value: 0 },
        uLine: { value: 2 },
        uOutline: { value: 2 },
        uMarker: { value: 10 },
        uGround: { value: new THREE.Vector3() },
        uOutlineInk: { value: new THREE.Vector3() },
        uInks: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
        uCold: { value: new THREE.Vector3() },
        uWarm: { value: new THREE.Vector3() },
        uZero: { value: new THREE.Vector3() },
        uPaper: { value: new THREE.Vector3() },
        uInk: { value: new THREE.Vector3() },
        uTiling: { value: 0 },
        uRule: { value: 0 },
        uTilePlates: { value: 1 },
        uWallTurn: { value: new THREE.Vector4(1, 0, 0, 1) },
        uCrop: { value: 1 },
      },
    })
  }

  setDrive(p, x, y) {
    this.setPosts(p, [[x, y]], 1)
  }

  setPosts(p, list, C = 1) {
    const n = Math.max(1, Math.min(4, Math.round(C)))
    for (let k = 0; k < 16; k++) {
      const at = list[k] ?? list[0] ?? [0, 0]
      this.posts[(p * 16 + k) * 2] = at[0]
      this.posts[(p * 16 + k) * 2 + 1] = at[1]
    }
    this.blocks[p] = n * n <= list.length ? n : 1
  }

  setPlateShape(p, shape, bloch) {
    this.field.setPlateShape(p, shape, bloch)
  }

  render({ target = null, rect = null, fit = 0.82, zoom = 1, center = [0, 0], dpr, wall = null, crop = 1 } = {}) {
    const P = this.params
    const u = this.pass.uniforms
    const dev = devicePixels(target, rect)
    const scale = dpr ?? (target ? 1 : getRenderer().getPixelRatio())
    if (wall) {
      const side = dev.width / Math.max(0.5, wall.cells ?? 6)
      const [ox, oy] = wall.offset ?? [0.5, 0.5]
      const a = ((wall.turn ?? 0) * Math.PI) / 180
      const c = Math.cos(a)
      const s = Math.sin(a)
      u.uView.value.set(dev.x + dev.width / 2 - (c * ox - s * oy) * side, dev.y + dev.height / 2 - (s * ox + c * oy) * side, side, 0)
      u.uWallTurn.value.set(c, -s, s, c)
      u.uTiling.value = wall.kind === 'sheet' ? 1 : 2
      u.uRule.value = { repeat: 0, mirror: 1, turn: 2, scatter: 3 }[wall.rule] ?? 0
      u.uTilePlates.value = Math.max(1, Math.min(4, wall.plates ?? 1))
      u.uCrop.value = crop
    } else {
      const side = Math.min(dev.width, dev.height) * fit * zoom
      u.uView.value.set(dev.x + dev.width / 2 - center[0] * side, dev.y + dev.height / 2 - center[1] * side, side, 0)
      u.uTiling.value = 0
      u.uWallTurn.value.set(1, 0, 0, 1)
    }
    u.uStyle.value = P.style === 'engraving' ? 1 : 0
    const list = P.plates.slice(0, 4)
    u.uCount.value = list.length
    for (let i = 0; i < 4; i++) u.uList.value[i] = list[i] ?? 0
    u.uPhase.value = P.phase
    u.uExact.value = P.exact ? 1 : 0
    u.uLine.value = P.line * scale
    u.uOutline.value = P.outline * scale
    u.uMarker.value = P.marker * scale
    const put = (v, hex, linear = false) => {
      const c = srgb(hex)
      // THREE.Color holds linear values; the shader wants sRGB unless `linear`
      if (linear) v.set(c.r, c.g, c.b)
      else {
        const s = c.clone().convertLinearToSRGB()
        v.set(s.r, s.g, s.b)
      }
    }
    put(u.uGround.value, P.ground)
    put(u.uOutlineInk.value, P.outlineInk)
    P.inks.forEach((ink, i) => i < 4 && put(u.uInks.value[i], ink))
    put(u.uCold.value, P.cold, true)
    put(u.uWarm.value, P.warm, true)
    put(u.uZero.value, P.zero, true)
    put(u.uPaper.value, P.paper)
    put(u.uInk.value, P.ink)
    timed('schematic', () => this.pass.render(target, rect))
  }

  dispose() {
    this.pass.dispose()
  }
}
