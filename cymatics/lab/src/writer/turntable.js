// The machine (v10, 2026-12-14; v11 the 15th): a column that holds a record upright, writes it and reads it, after the
// Sony PS-F9 (David's reference). He was frustrated with v9: seen from the side, the printing wasn't the
// focus; the machine "looks like it's made of plastic"; "the Sony… vertical one… there are buttons on
// there, different material, and a bit of glass. Maybe the vertical glass thing can have a waveform
// happening vertically, but there are also the patterns going on."
//
// So: a narrow column of brushed aluminium standing in front of the record's middle, an arch round a
// round window of glass over the label (a ring of opaque black glass round a clear middle, a polished
// trim between, a polished bezel round it all); under it the tall glass, a display: the sound running
// up its whole height as it comes (scope.js; v11: "we're seeing the pattern twice… the display is a
// better place to have the waveforms", so the pattern is the head's alone); under that three round
// keys of turned metal (v11: "more tasteful buttons"): record (its red light in it), play, eject. Its
// metals take one of a few finishes (materials.js FINISHES, setFinish).
// It stands on a graphite plinth on two rubber feet. The column is two halves with a slot between: a
// record slides down into it from above, a spindle comes out of the hub behind it through its hole, and
// it turns there, held at its middle only.
//
// The head rides a satin aluminium rail out of the column's left side, under the hub, and sits on the
// record (v11b, David: "make the head that prints onto the vinyl actually overlap the vinyl… at one
// point, and then we can focus on that, perhaps to show it being printed"): one graphite body round the
// rail (no carriage), a hair in front of the record's face, its print point (the laser's spot) in the
// middle of its top edge, so at least half of it is over the record from the first turn. The record turns
// clockwise, so at 9 o'clock the strand runs straight up: each frame comes out from under that edge as
// it's printed and rises up the record in full view (the frames trail up and round over the top). Its
// screen (the plate it's printing or reading, live) is on its face straight under the point, and its
// light, a slit as wide as the lane, lit while the laser is, sits in the lip between them. The strand
// ends where the column's side leaves room for the head's right half (groove.js R_IN). (No wordmark, scale, ticks or printed words: the keys carry only their symbols.)
//
// World cm: the felt is y = 0, the spindle on x = 0, the record's back on z = 0, the front +z. The
// record stands upright, its face to the front: its own frame (groove.js) is world (x, y) round the
// hub, and the head's radius line runs straight left from it (HEAD_ANGLE π).
//
//   DECK                        the parts' dimensions, the keys' faces, and the machine's box (a record
//                               standing in it, the boom included)
//   HUB                         the record's middle, seated: { x, y, z } (z: its face)
//   HEAD_PARK                   the head's rest (cm from the hub): off the record's edge
//   const t = buildTurntable(liveTexture)
//   t.group
//   t.platter                   the hub (it turns with the record: t.setSpin)
//   t.setSpin(a)                its turn (counter-clockwise from the front, radians)
//   t.setSpindle(u)             the spindle: in (0) … out through the record's hole (1)
//   t.setHead(r)                the laser's spot at radius r on the head's line (cm from the hub)
//   t.spot                      the spot, in world cm (THREE.Vector3)
//   t.headBox                   the head's box there (THREE.Box3, headBox(spot)): the sparks keep out of it
//   t.setLaser(mode, level)     'write' | 'read' | 'off', and how bright (0 … 1, the sound's loudness)
//   t.setLamp(on), t.lit        the record key's red light
//   t.setPlayLamp(on)           the play key's symbol, lit while a record plays
//   t.setFinish(key), t.finish  the machine's finish (materials.js FINISHES): its metals and the keys' ink
//   t.press(which, now)         'key' | 'play' | 'eject' goes in and comes back (performance time, s)
//   t.key, t.play, t.eject, t.head   their groups (for picking)
//   t.glass                     the head's screen (an image surface that takes the shadows)
//   t.scope                     the waveform up the tall glass (scope.js)
//   t.update(now)
import * as THREE from 'three'
import { HEAD_ANGLE, LANE, RECORD_R, SPINDLE_R, TILE } from './groove.js'
import { RED_ON, contactShadow, exactShadedMaterial, finishOf, flatMaterial, lensMaterial, materials, setFinish, setFlat, tintMaterial } from './materials.js'
import { THICK } from './record.js'
import { Scope } from './scope.js'
import { arched, holedSlab, outlinePlane, profileArc, roundedRect, softSlab, stadium } from './soft.js'

const FEET = { w: 1.6, d: 6.6, h: 0.6, x: 4.4 }
const BASE = { w: 13.4, h: 3.0, z0: -3.6, z1: 4.6, r: 1.1 }
BASE.y0 = FEET.h
BASE.top = FEET.h + BASE.h
BASE.d = BASE.z1 - BASE.z0
BASE.z = (BASE.z0 + BASE.z1) / 2
export const HUB = { x: 0, y: 28.5, z: THICK } // the record's face, seated (its back on z = 0)
// the column: its width, its edges' radius, the slot's room either side of the record, each half's depth
const COL = { w: 11.0, edge: 0.35, gap: 0.3, d: 2.5 }
COL.front0 = HUB.z + COL.gap // the front half's back, inside the slot
COL.front1 = COL.front0 + COL.d // its face
COL.back1 = -COL.gap
COL.back0 = COL.back1 - COL.d
COL.y0 = BASE.top - 0.5 // both halves stand sunk in the plinth
const WIN = { r: 5.05, glass: 4.3 } // the round window: its opening on the face, and the clear middle in its black ring (the label's name and day stay inside it)
WIN.wall = WIN.r - COL.edge
// the keys (v11: "more tasteful buttons"): three round keys of turned metal in a row at the column's
// foot, standing a hair proud of its face (a hairline gap round each foot): record (its red light in
// it), play, eject. Each top is dished a hair, with a polished chamfer round it that catches the light.
// r: a key's radius; face: its rim, over the column's face; base: where it goes into the face; pitch:
// from one key to the next
const KEYS = { r: 1.05, chamfer: 0.06, dish: 0.045, travel: 0.12, face: COL.front1 + 0.16, base: COL.front1 - 0.08, pitch: 3.1 }
KEYS.y = BASE.top + 1.2 + KEYS.r
const STRIP = { w: 4.8, r: 0.6, y0: KEYS.y + KEYS.r + 1.0, y1: HUB.y - WIN.r - 0.75, sink: 0.62 } // the tall glass
const CLEAR = { x: STRIP.w / 2 - COL.edge, y0: STRIP.y0 + COL.edge, y1: STRIP.y1 - COL.edge, r: STRIP.r - COL.edge } // what you see through it
const SHOW = { w: 2 * CLEAR.x - 0.36 } // the display behind it: the waveform, its whole height (the pattern is the head's)
SHOW.scopeY0 = CLEAR.y0 + 0.18
SHOW.scopeY1 = CLEAR.y1 - 0.18
const GLASS_Z = COL.front1 - COL.edge - 0.02
const KEY = { x: -KEYS.pitch, y: KEYS.y, z: KEYS.face } // record
const PLAY = { x: 0, y: KEYS.y, z: KEYS.face }
const EJECT = { x: KEYS.pitch, y: KEYS.y, z: KEYS.face }
const LAMP = { r: 0.22 } // the record key's light: a dot in its middle
const PLAY_LIT = '#5b93ff' // the play key's symbol while a record plays: a clear blue, readable on any key
// the rail the head rides, out of the column's left side under the hub, and the head round it
const BOOM = { y: HUB.y - 2.7, z: HUB.z + 0.98, h: 1.15, d: 1.2, r: 0.4, x0: -21.0, x1: -COL.w / 2 + 0.4 } // z: its middle
// the head (v11b), its edges in cm from its print point, centred on it, so at least half of it is over the
// record from the first turn (groove.js's R_IN ends the strand where the column's side leaves room for its
// right half): top, its top edge, a hair under the point so the spot shows whole; lip, from that edge down
// to the screen's bezel, room for the slit on the face's flat; room, round the screen's sides and foot; its
// back a hair in front of the record's face
const HEAD = { top: -0.1, lip: 0.55, room: 0.3, d: 1.6, z0: HUB.z + 0.22, r: 0.4, fillet: 0.16 }
const SCREEN = { s: 4.0, r: 0.2, bezel: 0.16 } // the head's screen: the pattern, in focus (v11: "the pattern needs to be in focus more")
SCREEN.x = 0 // its middle, from the print point: straight under it
SCREEN.y = HEAD.top - HEAD.lip - SCREEN.bezel - SCREEN.s / 2
HEAD.right = SCREEN.s / 2 + SCREEN.bezel + HEAD.room
HEAD.left = -HEAD.right
HEAD.y1 = HEAD.top
HEAD.y0 = SCREEN.y - SCREEN.s / 2 - SCREEN.bezel - HEAD.room // (the rail runs through it, behind the screen)
HEAD.front = HEAD.z0 + HEAD.d
HEAD.slit = HEAD.top - HEAD.fillet - (HEAD.lip - HEAD.fillet) / 2 // the slit's middle: on the face's flat, between the top edge's fillet and the bezel
const HUB_DISC = { r: WIN.wall + 0.15 } // behind the record, filling the round window when it's empty
const SPINDLE_OUT = HUB.z + 0.3 // its shaft's end, out; its round tip past that
export const HEAD_PARK = 17.8 // off the record's edge, on the boom
// the head's box in world cm for its spot, from the record's face out to the head's front (so the gap
// behind it counts): what the sparks keep out of
export function headBox(spot, box = new THREE.Box3()) {
  box.min.set(spot.x + HEAD.left, spot.y + HEAD.y0, HUB.z)
  box.max.set(spot.x + HEAD.right, spot.y + HEAD.y1, HEAD.front)
  return box
}
export const DECK = {
  feet: FEET,
  base: BASE,
  column: COL,
  window: WIN,
  keys: KEYS,
  strip: STRIP,
  show: SHOW,
  head: HEAD,
  screen: SCREEN,
  boom: BOOM,
  key: KEY,
  play: PLAY,
  eject: EJECT,
  bounds: { x0: BOOM.x0 - 0.4, x1: RECORD_R + 0.5, y0: 0, y1: HUB.y + RECORD_R + 0.5, z0: BASE.z0, z1: BASE.z1 },
}

// a laser's light, added where it falls (alpha left alone: an image surface's colours stay exact)
const ADD_VS = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`
const SPOT_FS = /* glsl */ `
uniform vec3 uColour;
uniform float uLevel;
in vec2 vUv;
out vec4 fragColor;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  float w = fwidth(r);
  float core = 1.0 - smoothstep(0.42 - w, 0.42 + w, r);
  float rim = (1.0 - smoothstep(0.42, 1.0, r)) * 0.18;
  fragColor = vec4(uColour * (core + rim) * uLevel, 0.0);
}
`
// the head's light: a slit on its face, lit while the laser is, as bright as it is
const SLIT_FS = /* glsl */ `
uniform vec3 uColour;
uniform float uLevel;
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec2 d = abs(vUv - 0.5) * 2.0;
  vec2 w = fwidth(d);
  float a = (1.0 - smoothstep(1.0 - 2.0 * w.x, 1.0, d.x)) * (1.0 - smoothstep(1.0 - 2.0 * w.y, 1.0, d.y));
  fragColor = vec4(uColour * a * uLevel, 0.0);
}
`
function additive(fs) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: ADD_VS,
    fragmentShader: fs,
    uniforms: { uColour: { value: new THREE.Color(1, 0.1, 0.14) }, uLevel: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  })
}
export const LASER = {
  write: new THREE.Color(1.0, 0.12, 0.16), // red, a hair toward crimson: never orange
  read: new THREE.Color(0.78, 0.86, 1.0), // pale, cool
}

// a solid of revolution round the z axis (toward the front): profile points (radius, z), from the
// back round to the front, so its faces turn outward
function lathe(points, segs = 96) {
  return new THREE.LatheGeometry(
    points.map((p) => new THREE.Vector2(p.x, p.y)),
    segs,
  ).rotateX(Math.PI / 2)
}

// the pieces of a slab: one material on every face
const all = (m) => [m, m, m, m, m]
const circle = (r, n, cy = 0) => Array.from({ length: n }, (_, i) => ({ x: r * Math.cos((i / n) * 2 * Math.PI), y: cy + r * Math.sin((i / n) * 2 * Math.PI) }))
const lift = (pts, cx, cy) => pts.map((p) => ({ ...p, x: p.x + cx, y: p.y + cy }))
const outlineOf = (pts) => pts.map(([x, y]) => ({ x, y }))

export function buildTurntable(live) {
  const M = materials()
  const group = new THREE.Group()
  group.name = 'turntable'
  const solid = (geo, mat) => {
    const m = new THREE.Mesh(geo, mat)
    m.castShadow = true
    m.receiveShadow = true
    return m
  }
  const glassy = (m, order) => {
    m.renderOrder = order
    m.raycast = () => {}
    return m
  }
  const flat = (geo, hex) => new THREE.Mesh(geo, flatMaterial(hex))

  // the plinth on its two feet
  const base = solid(softSlab(roundedRect(BASE.w, BASE.d, BASE.r, 14), BASE.h, { front: 0.5, back: 0.2 }).rotateX(-Math.PI / 2), all(M.graphite))
  base.position.set(0, BASE.y0, BASE.z)
  base.name = 'base'
  group.add(base)
  for (const sx of [-1, 1]) {
    const foot = solid(softSlab(roundedRect(FEET.w, FEET.d, 0.4, 8), FEET.h + 0.05, { front: 0.02, back: 0.2 }).rotateX(-Math.PI / 2), all(M.rubber))
    foot.position.set(sx * FEET.x, 0, BASE.z)
    const shade = contactShadow({ w: FEET.w, d: FEET.d, r: 0.4, soft: 0.6, strength: 0.6 })
    shade.position.set(sx * FEET.x, 0.004, BASE.z)
    group.add(foot, shade)
  }
  const under = contactShadow({ w: BASE.w - 1.5, d: BASE.d - 1.5, r: BASE.r, soft: 1.8, strength: 0.5 })
  under.position.set(0, 0.003, BASE.z)
  group.add(under)

  // the column: its front half with the round window, the tall glass and the keys' panel cut through it,
  // its back half, and the slot's floor between them under the record
  const outline = arched(COL.w - 2 * COL.edge, COL.y0, HUB.y, 0.4)
  const stripHole = lift(roundedRect(STRIP.w, STRIP.y1 - STRIP.y0, STRIP.r, 10), 0, (STRIP.y0 + STRIP.y1) / 2)
  const front = solid(holedSlab(outline, [circle(WIN.r, 180, HUB.y), stripHole], COL.d, { edge: COL.edge, segs: 6 }), M.brushed)
  front.position.z = COL.front0
  front.name = 'column'
  const back = solid(softSlab(arched(COL.w, COL.y0, HUB.y, 0.5), COL.d, { front: COL.edge, back: COL.edge }), all(M.brushed))
  back.position.z = COL.back0
  const floor = new THREE.Mesh(new THREE.BoxGeometry(COL.w - 1.0, HUB.y - RECORD_R - 0.9 - COL.y0, COL.front0 - COL.back1), flatMaterial('#0c0c0e'))
  floor.position.set(0, (COL.y0 + HUB.y - RECORD_R - 0.9) / 2, (COL.front0 + COL.back1) / 2)
  const colFoot = contactShadow({ w: COL.w, d: COL.front1 - COL.back0, r: 0.4, soft: 0.7, strength: 0.4 })
  colFoot.position.set(0, BASE.top + 0.003, (COL.front1 + COL.back0) / 2)
  group.add(front, back, floor, colFoot)

  // the hub behind the record (it turns with it) and the spindle in it
  const platter = new THREE.Group()
  platter.position.set(HUB.x, HUB.y, 0)
  const hubDisc = solid(lathe([new THREE.Vector2(HUB_DISC.r, COL.back1 + 0.005), ...profileArc(HUB_DISC.r - 0.06, -0.01, 0.06, 0, Math.PI / 2, 3), new THREE.Vector2(0, -0.004)], 128), M.graphite)
  const spindle = solid(lathe([new THREE.Vector2(SPINDLE_R - 0.02, -1.4), ...profileArc(0, SPINDLE_OUT, SPINDLE_R - 0.02, 0, Math.PI / 2, 8)], 48), M.polished)
  platter.add(hubDisc, spindle)
  group.add(platter)

  // the round window: a polished bezel inside its opening, a ring of black glass (opaque, lit: it mirrors
  // the room), a polished hairline trim round the clear middle
  const bezel = solid(new THREE.TorusGeometry(WIN.wall - 0.02, 0.075, 12, 180), M.polished)
  bezel.position.set(HUB.x, HUB.y, COL.front1 - COL.edge - 0.06)
  const ring = new THREE.Mesh(new THREE.RingGeometry(WIN.glass, WIN.wall, 180, 1), M.blackGlass)
  ring.position.set(HUB.x, HUB.y, GLASS_Z - 0.02)
  ring.receiveShadow = true
  const trim = solid(new THREE.TorusGeometry(WIN.glass, 0.035, 8, 180), M.polished)
  trim.position.set(HUB.x, HUB.y, GLASS_Z - 0.02)
  const midTint = glassy(new THREE.Mesh(new THREE.CircleGeometry(WIN.glass + 0.002, 160), tintMaterial(0.9)), 3)
  midTint.position.set(HUB.x, HUB.y, GLASS_Z - 0.02)
  const midLens = glassy(new THREE.Mesh(new THREE.CircleGeometry(WIN.glass + 0.002, 160), lensMaterial(0.6)), 4)
  midLens.position.set(HUB.x, HUB.y, GLASS_Z - 0.02)
  group.add(bezel, ring, trim, midTint, midLens)

  // the tall glass: a black display sunk behind it, the waveform rising up its whole height (the
  // pattern is on the head: v11, "we're seeing the pattern twice")
  const showZ = COL.front1 - STRIP.sink
  const backing = flat(outlinePlane(roundedRect(2 * CLEAR.x + 0.5, CLEAR.y1 - CLEAR.y0 + 0.5, CLEAR.r + 0.2, 8)), '#050506')
  backing.position.set(0, (CLEAR.y0 + CLEAR.y1) / 2, showZ - 0.01)
  const scope = new Scope(SHOW.w, SHOW.scopeY1 - SHOW.scopeY0)
  scope.mesh.position.set(0, (SHOW.scopeY0 + SHOW.scopeY1) / 2, showZ)
  const stripTint = glassy(new THREE.Mesh(outlinePlane(roundedRect(2 * CLEAR.x, CLEAR.y1 - CLEAR.y0, CLEAR.r, 8)), tintMaterial(0.88)), 3)
  stripTint.position.set(0, (CLEAR.y0 + CLEAR.y1) / 2, GLASS_Z)
  const stripLens = glassy(new THREE.Mesh(outlinePlane(roundedRect(2 * CLEAR.x, CLEAR.y1 - CLEAR.y0, CLEAR.r, 8)), lensMaterial(0.7)), 4)
  stripLens.position.set(0, (CLEAR.y0 + CLEAR.y1) / 2, GLASS_Z)
  group.add(backing, scope.mesh, stripTint, stripLens)

  // the keys: each a turned cap standing out of the face (a hairline gap round its foot), its top dished
  // a hair under a polished chamfer, its symbol printed on the dish: record (its light a dot in it),
  // play, eject
  const finish = finishOf()
  const R = KEYS.r
  const Rd = R - KEYS.chamfer
  const zt = KEYS.face
  const zb = KEYS.base
  const dishZ = (r) => zt - KEYS.dish * (1 - Math.min(1, r / Rd) ** 2)
  const onDish = (geo) => {
    const p = geo.getAttribute('position')
    for (let i = 0; i < p.count; i++) p.setZ(i, dishZ(Math.hypot(p.getX(i), p.getY(i))) + 0.003)
    p.needsUpdate = true
    return geo
  }
  const v2 = (x, y) => new THREE.Vector2(x, y)
  const inks = []
  const makeKey = (K, name) => {
    const g = new THREE.Group()
    g.name = name
    const side = solid(lathe([v2(0, zb), v2(R, zb), v2(R, zt - KEYS.chamfer)], 120), M.keys)
    const bevel = solid(lathe([v2(R, zt - KEYS.chamfer), v2(Rd, zt)], 120), M.polished)
    const top = solid(lathe(Array.from({ length: 13 }, (_, i) => v2(Rd * (1 - i / 12), dishZ(Rd * (1 - i / 12)))), 120), M.keys)
    g.add(side, bevel, top)
    g.position.set(K.x, K.y, 0)
    // the hairline gap round its foot
    const gap = flat(new THREE.RingGeometry(R - 0.01, R + 0.035, 120), '#0a0a0b')
    gap.position.set(K.x, K.y, COL.front1 + 0.002)
    gap.raycast = () => {}
    group.add(g, gap)
    return g
  }
  const key = makeKey(KEY, 'key')
  const play = makeKey(PLAY, 'play')
  const eject = makeKey(EJECT, 'eject')
  const ink = (geo) => {
    const m = new THREE.Mesh(onDish(geo), flatMaterial(finish.ink))
    m.userData.ink = m.material // (the play key's symbol lights up over it while a record plays)
    inks.push(m)
    return m
  }
  const lampOff = flatMaterial('#4c0d15')
  const lampOn = flatMaterial(RED_ON)
  const lamp = new THREE.Mesh(onDish(new THREE.CircleGeometry(LAMP.r, 48)), lampOff)
  key.add(lamp)
  const tri = ink(outlinePlane(outlineOf([[-0.14, -0.25], [0.3, 0], [-0.14, 0.25]]))) // (right of the middle by its own weight: it looks centred)
  const playOn = flatMaterial(PLAY_LIT)
  play.add(tri)
  // (outlinePlane fans out from the outline's origin: build each about its own middle, then move it)
  eject.add(ink(outlinePlane(outlineOf([[-0.27, -0.14], [0.27, -0.14], [0, 0.14]])).translate(0, 0.17, 0)), ink(outlinePlane(roundedRect(0.54, 0.08, 0.02, 2)).translate(0, -0.17, 0)))

  // the rail out of the column's left side (satin aluminium), and the head round it: one graphite body
  // that slides along it on the record's face, its print point on its top edge
  const boomLen = BOOM.x1 - BOOM.x0
  const boom = solid(softSlab(roundedRect(boomLen, BOOM.h, BOOM.r, 8), BOOM.d, { front: 0.16, back: 0.16 }).translate((BOOM.x0 + BOOM.x1) / 2, BOOM.y, BOOM.z - BOOM.d / 2), all(M.satin))
  boom.name = 'boom'
  group.add(boom)
  const head = new THREE.Group()
  head.name = 'head'
  // (it casts its shadow down and to the right, away from what it prints: the key light is over its left
  // shoulder, and its top edge is under the point)
  const block = solid(softSlab(roundedRect(HEAD.right - HEAD.left, HEAD.y1 - HEAD.y0, HEAD.r, 10), HEAD.d, { front: HEAD.fillet, back: 0.1 }).translate((HEAD.left + HEAD.right) / 2, (HEAD.y0 + HEAD.y1) / 2, HEAD.z0), all(M.graphite))
  // the screen on its face: the plate it's printing or reading, live, in a black bezel under a lens
  const bez = flat(outlinePlane(roundedRect(SCREEN.s + 2 * SCREEN.bezel, SCREEN.s + 2 * SCREEN.bezel, SCREEN.r + SCREEN.bezel, 8)), '#060607')
  bez.position.set(SCREEN.x, SCREEN.y, HEAD.front + 0.002)
  const glass = new THREE.Mesh(outlinePlane(roundedRect(SCREEN.s, SCREEN.s, SCREEN.r, 8)), exactShadedMaterial(live, 0.45))
  glass.position.set(SCREEN.x, SCREEN.y, HEAD.front + 0.004)
  glass.receiveShadow = true
  glass.name = 'glass'
  const screenLens = glassy(new THREE.Mesh(outlinePlane(roundedRect(SCREEN.s + 2 * SCREEN.bezel, SCREEN.s + 2 * SCREEN.bezel, SCREEN.r + SCREEN.bezel, 8)), lensMaterial(0.8)), 4)
  screenLens.position.set(SCREEN.x, SCREEN.y, HEAD.front + 0.006)
  // the laser's spot on the strand, at the head's top edge (the laser itself is inside the head)
  const spotMesh = glassy(new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), additive(SPOT_FS)), 2)
  spotMesh.position.set(0, 0, HUB.z + 0.004)
  // the slit: a dark light pipe in the face's lip, straight under the print point and as wide as the lane
  // it prints, its light (a frame's width) added over it
  const slot = flat(outlinePlane(stadium(LANE, 0.14, 6)), '#0c0c0d')
  slot.position.set(0, HEAD.slit, HEAD.front + 0.002)
  const slit = glassy(new THREE.Mesh(new THREE.PlaneGeometry(TILE, 0.07), additive(SLIT_FS)), 2)
  slit.position.set(0, HEAD.slit, HEAD.front + 0.003)
  head.add(block, bez, glass, screenLens, spotMesh, slot, slit)
  group.add(head)

  const spot = new THREE.Vector3()
  const pressed = { key: -1e9, play: -1e9, eject: -1e9 }
  const keys = { key, play, eject }
  const t = {
    group,
    platter,
    head,
    key,
    play,
    eject,
    glass,
    scope,
    spot,
    headBox: new THREE.Box3(),
    radius: HEAD_PARK,
    setSpin(a) {
      platter.rotation.z = a
    },
    setSpindle(u) {
      // in: all of it behind the hub's face (a record slides down past it); out: through the record
      spindle.position.z = -(1 - Math.min(1, Math.max(0, u))) * (SPINDLE_OUT + SPINDLE_R + 0.02)
    },
    setHead(r) {
      t.radius = r
      // the head's line from the hub (the record's frame is world x, y; HEAD_ANGLE π: straight left)
      spot.set(HUB.x + r * Math.cos(HEAD_ANGLE), HUB.y + r * Math.sin(HEAD_ANGLE), HUB.z)
      head.position.set(spot.x, spot.y, 0)
      headBox(spot, t.headBox)
    },
    setLaser(mode, level = 1) {
      const on = mode === 'write' || mode === 'read'
      for (const m of [spotMesh, slit]) {
        m.visible = on
        if (!on) continue
        m.material.uniforms.uColour.value.copy(LASER[mode])
      }
      spotMesh.material.uniforms.uLevel.value = on ? 1.0 + 1.4 * level : 0
      slit.material.uniforms.uLevel.value = on ? 0.8 + 1.2 * level : 0
    },
    setLamp(lit) {
      lamp.material = lit ? lampOn : lampOff
    },
    get lit() {
      return lamp.material === lampOn
    },
    setPlayLamp(lit) {
      tri.material = lit ? playOn : tri.userData.ink
    },
    // the machine's finish (materials.js FINISHES): its metals and its keys' symbols
    setFinish(key) {
      const f = setFinish(key)
      for (const m of inks) setFlat(m.userData.ink, f.ink)
      t.finish = f.key
      return f
    },
    finish: finish.key,
    press(which = 'key', now = performance.now() / 1000) {
      if (which in pressed) pressed[which] = now
    },
    update(now) {
      for (const [name, g] of Object.entries(keys)) {
        const u = now - pressed[name]
        const d = u < 0 ? 0 : u < 0.06 ? u / 0.06 : Math.max(0, 1 - (u - 0.06) / 0.2)
        g.position.z = -KEYS.travel * d * d * (3 - 2 * d)
      }
    },
  }
  t.setHead(HEAD_PARK)
  t.setSpindle(0)
  t.setLaser('off')
  return t
}
