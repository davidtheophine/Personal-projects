// A record: a black disc whose one strand (groove.js) carries the take. Blank, it's a mirror of black
// lacquer with a bare black label. Written, its strand is grooved (a satin sheen stretched along the
// radius, as a record's is) as far in as the take went, and printed frame by frame: every PITCH cm a
// print of the plate as the head passed it (TILE cm square), so the sand's movement runs along it;
// and its label printed: the figure round in the middle, the name on the arc above, its length and
// day on the arc below.
//
// Two layers on one face: the print (an image surface: its colours exactly, darkened where a shadow
// falls, alpha 0) and the lacquer over it (a physical material that adds only what it reflects, tone
// mapped in place, alpha left alone; materials.js lensMaterial's way). Its origin is its middle, its
// face up (+y); the record's own frame (groove.js) is (x, −z).
//
//   const r = new Record()
//   r.group                       (r.group.userData.record === r, for picking)
//   r.setFrames(set, layers)      its frames: a PrintSet (a picture a layer) and the picture each
//                                 frame of the strand shows (groove.js layersFor; −1 none)
//   r.written                     the strand is written this far (cm); 0 for a blank
//   r.setLive(k, texture, mix)    frame k shows a live picture (the plate now) mixed over its own
//   r.setLabel(info, figure)      { name, duration, recordedAt } and the figure's ImageBitmap/canvas,
//                                 or (null) a bare label
//   r.update()
//   r.dispose()
//
//   const set = new PrintSet(renderer, n, px)   n layers px square, RGBA8, each with its mips (n at
//                                 most the GPU's layers)
//   set.load(urls) → Promise<{ loaded, failed }>   PNGs (any size), shrunk to px, layers 0…
//   set.print(k, texture, level)  copy a mipmapped 2D texture into layer k from its mip `level` down
//                                 (the live plate's 1024 px picture, level 3, is 128 px)
//   PrintSet.copyOf(set, n)       a new set of the first n layers of another (a take's own, cut from
//                                 the recorder's)
import * as THREE from 'three'
import { TONEMAP } from '../render/shaders/common.glsl.js'
import { LABEL_R, LANE, LENGTH, PITCH, RECORD_R, R_IN, R_OUT, SPINDLE_R, STRAND_START, TILE } from './groove.js'
import { SHADOW_FS_PARS, SHADOW_VS_MAIN, SHADOW_VS_PARS } from './materials.js'

export const THICK = 0.2 // the disc, cm
// its edge (v11: "be 3D objects"): a bead that rises a hair out of each face just past the strand and
// rounds over the edge, so the light runs round every record: where it leaves the faces (cm), how far
// it stands proud of them, and how far in from the edge its round part reaches
export const RIM = { r0: 14.75, lip: 0.035, round: 0.11 }
export const PRINT_PX = 128 // a frame on the GPU: the close view shows one ~120–140 device px, where the live picture's own mip is this one
const SEGS = 256
const VINYL = new THREE.Color(0.018, 0.018, 0.02) // display values: the black of a record
const GROOVED = new THREE.Color(0.034, 0.034, 0.037) // a written strand between its frames
const LABEL_PX = 1024
const LABEL_PAPER = '#0d0d0e'
const INK = '#ecebe7'
const DIM = 'rgba(236, 235, 231, 0.62)'
const EXPOSURE = 1.0

export const GROOVE_GLSL = /* glsl */ `
const float G_PI = 3.14159265358979;
const float G_TAU = 6.28318530717959;
const float R_OUT = ${R_OUT.toFixed(6)};
const float R_IN = ${R_IN.toFixed(6)};
const float LANE = ${LANE.toFixed(6)};
const float TILE = ${TILE.toFixed(6)};
const float LABEL_R = ${LABEL_R.toFixed(6)};
const float LENGTH = ${LENGTH.toFixed(6)};
const float PITCH = ${PITCH.toFixed(6)};
const float STRAND_START = ${STRAND_START.toFixed(9)};
// the strand at a point of the record: (s, across, its centre radius); s < 0 or past LENGTH: none
vec3 strandAt(vec2 p) {
  float rho = length(p);
  float psi = mod(atan(p.y, p.x) - STRAND_START, G_TAU);
  float turn = floor((R_OUT - rho) / LANE - psi / G_TAU + 0.5);
  float rc = R_OUT - LANE * (psi / G_TAU + turn);
  return vec3(G_PI * (R_OUT * R_OUT - rc * rc) / LANE, rho - rc, rc);
}
`

// --- the print: an image surface ------------------------------------------------------------------
const FACE_VS = /* glsl */ `
${SHADOW_VS_PARS}
out vec2 vRec;
void main() {
  vRec = vec2(position.x, -position.z);
  vec3 objectNormal = normal;
  vec3 transformed = position;
  ${SHADOW_VS_MAIN}
}
`
const FACE_FS = /* glsl */ `
precision highp sampler2D;
precision highp sampler2DArray;
${SHADOW_FS_PARS}
${GROOVE_GLSL}
uniform sampler2DArray uPrints;
uniform sampler2D uTiles; // the picture each frame shows (its layer; −1 none), a texel a frame
uniform int uTileCount;
uniform float uWritten;
uniform int uLive;
uniform float uLiveMix;
uniform sampler2D uLiveTex;
uniform sampler2D uLabel;
uniform float uBack;
uniform float uShade;
uniform vec3 uVinyl;
uniform vec3 uGrooved;
uniform float uScanS; // the strand under the head (cm)
uniform int uScanMode; // 0 no head on it, 1 writing (a hot trail from the spot), 2 reading (a scan line)
uniform float uScanLevel; // the laser's level, 0 … 1
uniform vec3 uScanColour;
in vec2 vRec;
out vec4 fragColor;

const float LAND_W = 0.016; // the land between two turns, each side (cm)
const float HOT = 1.5; // how far the strand stays hot behind the writing spot (cm): the frame just printed
const int TILES_W = 1024;

void main() {
  // the derivatives first, in uniform flow: along the strand (round) and across it (out)
  vec2 dx = dFdx(vRec);
  vec2 dy = dFdy(vRec);
  float rho = max(length(vRec), 1e-4);
  vec2 out_ = vRec / rho;
  vec2 round_ = vec2(-out_.y, out_.x);
  vec2 gx = vec2(dot(dx, round_), dot(dx, out_)) / TILE;
  vec2 gy = vec2(dot(dy, round_), dot(dy, out_)) / TILE;
  float fwAcross = abs(dot(dx, out_)) + abs(dot(dy, out_));
  float fwAlong = abs(dot(dx, round_)) + abs(dot(dy, round_));

  vec3 st = strandAt(vRec);
  float s = st.x;
  float across = st.y;
  vec3 col = uVinyl;
  if (uBack < 0.5) {
    // the written strand: from its start to how far the take went (soft at that end), within its lane
    float onLane = step(R_IN - 0.001, st.z) * step(0.0, s);
    float done = clamp((uWritten - s) / max(fwAlong, 1e-4) + 0.5, 0.0, 1.0) * onLane;
    float fwA = max(fwAcross, 1e-5);
    float fwL = max(fwAlong, 1e-5);
    // its frames: a print every PITCH cm, TILE square, each its picture, or the live plate (the frame
    // being printed, or read)
    int k = int(floor(s / PITCH));
    float along = s - float(k) * PITCH - 0.5 * (PITCH - TILE);
    float layer = k >= 0 && k < uTileCount ? texelFetch(uTiles, ivec2(k % TILES_W, k / TILES_W), 0).r : -1.0;
    vec2 uv = vec2(along / TILE, across / TILE + 0.5);
    float has = layer >= 0.0 ? 1.0 : 0.0;
    vec3 p = textureGrad(uPrints, vec3(uv, max(layer, 0.0)), gx, gy).rgb * has;
    if (k == uLive) {
      p = mix(p, textureGrad(uLiveTex, uv, gx, gy).rgb, uLiveMix);
      has = max(has, uLiveMix);
    }
    float inside = clamp((0.5 * TILE - abs(across)) / fwA + 0.5, 0.0, 1.0);
    inside *= clamp(min(along, TILE - along) / fwL + 0.5, 0.0, 1.0);
    vec3 w = mix(uGrooved, p, inside * has);
    // writing: what the laser has just burned is hot, its ink the laser's colour, cooling to its own
    // over HOT cm; the strand under it faintly lit
    float inLane = clamp((0.5 * TILE - abs(across)) / fwA + 0.5, 0.0, 1.0) * onLane;
    float lift = 0.3 + 0.7 * uScanLevel;
    if (uScanMode == 1) {
      float back = uScanS - s;
      float heat = back >= 0.0 && back < HOT ? 1.0 - back / HOT : 0.0;
      heat *= heat;
      float ink = clamp(max(w.r, max(w.g, w.b)) * 1.6, 0.0, 1.0);
      w = mix(w, uScanColour * (0.9 + 0.5 * lift), heat * ink) + uScanColour * heat * 0.09 * lift * inLane;
    }
    col = mix(col, w, done);

    // the lanes: a fine land between each turn and the next, catching a little light (fainter where a
    // blank is only pre-grooved); once a lane is a few pixels, its average, so it never shimmers
    float band = step(R_IN - 0.5 * LANE, rho) * step(rho, R_OUT + 0.5 * LANE);
    float edgeD = 0.5 * LANE - abs(across);
    float lineW = max(LAND_W, fwA);
    float land = (1.0 - smoothstep(0.0, lineW, edgeD)) * (LAND_W / lineW);
    float far = smoothstep(0.12 * LANE, 0.45 * LANE, fwA);
    land = mix(land, 2.0 * LAND_W / LANE, far) * band;
    col = mix(col, mix(uVinyl * 2.2, uGrooved * 2.4, done), land);

    // reading: a crisp line across the strand where the head scans
    if (uScanMode == 2) {
      float lw = max(0.035, fwL);
      float line = (1.0 - smoothstep(0.0, lw, abs(s - uScanS))) * (0.035 / lw);
      col += uScanColour * line * inLane * lift;
    }
  }
  // the label
  float onLabel = clamp((LABEL_R - rho) / max(fwAcross, 1e-4) + 0.5, 0.0, 1.0);
  vec3 lab = texture(uLabel, vRec / (2.0 * LABEL_R) + 0.5).rgb;
  col = mix(col, lab, onLabel);
  fragColor = vec4(col * (1.0 - uShade * (1.0 - getShadowMask())), 0.0);
}
`

// --- the lacquer: what the black surface reflects, added over the print ----------------------------
// a satin sheen along the radius on the written strand (rings round the middle), a mirror where it's
// blank, the label matte paper; each turn's lane a shallow channel, so the light catches every turn
// the studio the records reflect (space.js vinylStudio), made by the scene on its first frame
let vinylEnv = null
export function setVinylEnv(texture) {
  vinylEnv = texture
}

function lacquerMaterial() {
  const m = new THREE.MeshPhysicalMaterial({
    envMap: vinylEnv,
    color: 0x000000,
    metalness: 0,
    roughness: 0.06,
    anisotropy: 1,
    anisotropyMap: FLAT_ONE,
    normalMap: FLAT_NORMAL,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  })
  const uniforms = { uWritten: { value: 0 }, uExposure: { value: EXPOSURE }, uBack: { value: 0 } }
  m.userData.uniforms = uniforms
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nout vec2 vRec;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRec = vec2(position.x, -position.z);')
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
in vec2 vRec;
uniform float uWritten;
uniform float uExposure;
uniform float uBack;
${GROOVE_GLSL}
${TONEMAP}
float writtenAt(vec3 st) {
  return uBack > 0.5 ? 0.0 : step(0.0, st.x) * step(st.x, uWritten) * step(R_IN - 0.001, st.z);
}
// the strand's path, written or not: a blank is pre-grooved, as a CD-R is, for the head to follow
float bandAt(vec2 p) {
  float rho = length(p);
  return uBack > 0.5 ? 0.0 : step(R_IN - 0.5 * LANE, rho) * step(rho, R_OUT + 0.5 * LANE);
}`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
vec3 stR = strandAt(vRec);
float wR = writtenAt(stR);
float paperR = 1.0 - smoothstep(LABEL_R - 0.02, LABEL_R + 0.02, length(vRec));
roughnessFactor = mix(mix(mix(0.05, 0.16, bandAt(vRec)), 0.22, wR), 0.75, paperR);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `{
  // each lane a shallow channel: the surface tilts out on its inner half, in on its outer
  vec3 stN = strandAt(vRec);
  float wN = writtenAt(stN);
  float rhoN = max(length(vRec), 1e-4);
  vec2 outN = vRec / rhoN;
  float a = clamp(stN.y / (0.5 * LANE), -1.0, 1.0);
  float lanePx = LANE / max(fwidth(rhoN), 1e-5);
  float tilt = (0.07 * bandAt(vRec) + 0.05 * wN) * a * (1.0 - step(rhoN, LABEL_R)) * smoothstep(4.0, 10.0, lanePx);
  normal = normalize(tbn * normalize(vec3(-tilt * outN.x, -tilt * outN.y, 1.0)));
}`,
      )
      // (the chunk that reads the anisotropy map is still an #include here: open it first)
      .replace('#include <lights_physical_fragment>', THREE.ShaderChunk.lights_physical_fragment)
      .replace(
        'vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;',
        `vec3 stA = strandAt(vRec);
vec2 outA = normalize(vRec + 1e-5);
vec3 anisotropyPolar = vec3(0.5 + 0.5 * outA, bandAt(vRec) * mix(0.72, 0.88, writtenAt(stA)));`,
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
float paperO = 1.0 - smoothstep(LABEL_R - 0.02, LABEL_R + 0.02, length(vRec));
gl_FragColor = vec4(srgbEncode(agx(max(gl_FragColor.rgb, 0.0) * uExposure)) * (1.0 - 0.7 * paperO), 0.0);`,
      )
    // a patch whose target three renamed would miss without a word: say so
    const missed = ['in vec2 vRec;', 'roughnessFactor = mix(mix(mix(', 'float tilt = (0.07', 'mix(0.72, 0.88, writtenAt(stA))', 'float paperO'].filter((w) => !sh.fragmentShader.includes(w))
    if (!sh.vertexShader.includes('vRec = vec2(')) missed.push('vRec (vertex)')
    if (missed.length) console.error(`The record's lacquer: a shader patch missed (${missed.join(', ')})`)
  }
  return m
}

const FLAT_ONE = (() => {
  const t = new THREE.DataTexture(new Uint8Array([255, 128, 255, 255]), 1, 1)
  t.needsUpdate = true
  return t
})()
const FLAT_NORMAL = (() => {
  const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1)
  t.needsUpdate = true
  return t
})()
const EMPTY_PRINTS = (() => {
  const t = new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1)
  t.needsUpdate = true
  return t
})()
const BLACK = (() => {
  const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)
  t.needsUpdate = true
  return t
})()

// a disc's face in the record's frame: a ring from the spindle hole out to the bead, up (+y) or down
export function faceGeometry(down) {
  const g = new THREE.RingGeometry(SPINDLE_R, RIM.r0, SEGS, 8)
  g.rotateX(down ? Math.PI / 2 : -Math.PI / 2)
  if (down) g.translate(0, -THICK, 0)
  return g
}

// --- the label --------------------------------------------------------------------------------------
const two = (n) => String(n).padStart(2, '0')
// the edge: the bead, revolved round the record's axis (+y). Its profile runs from the back round to
// the face (three's lathe faces outward that way): out of the back, rising a hair; round the edge (half
// an ellipse); back into the face. Its normals are the profile's own, exact, so the light runs round it
// without a facet
export function rimGeometry(segs = SEGS) {
  const half = THICK / 2
  const a = RIM.round
  const b = half + RIM.lip
  const c = RECORD_R - a // the round part's middle
  const run = c - RIM.r0
  const smooth = (t) => t * t * (3 - 2 * t)
  const dsmooth = (t) => 6 * t * (1 - t)
  const prof = []
  const add = (r, y, tr, ty) => {
    const l = Math.hypot(tr, ty) || 1
    prof.push({ r, y, nr: ty / l, ny: -tr / l }) // the tangent turned a quarter clockwise: outward
  }
  const N = 8
  const M = 24
  for (let i = 0; i < N; i++) {
    const t = i / N
    add(RIM.r0 + run * t, -THICK - RIM.lip * smooth(t), run, -RIM.lip * dsmooth(t))
  }
  for (let i = 0; i <= M; i++) {
    const th = -Math.PI / 2 + (i / M) * Math.PI
    add(c + a * Math.cos(th), -half + b * Math.sin(th), -a * Math.sin(th), b * Math.cos(th))
  }
  for (let i = 1; i <= N; i++) {
    const t = i / N
    add(c - run * t, RIM.lip * (1 - smooth(t)), -run, -RIM.lip * dsmooth(t))
  }
  const g = new THREE.LatheGeometry(
    prof.map((p) => new THREE.Vector2(p.r, p.y)),
    segs,
  )
  const nor = g.getAttribute('normal')
  const n = prof.length
  for (let i = 0; i <= segs; i++) {
    const phi = (i / segs) * 2 * Math.PI
    for (let j = 0; j < n; j++) nor.setXYZ(i * n + j, prof[j].nr * Math.sin(phi), prof[j].ny, prof[j].nr * Math.cos(phi))
  }
  nor.needsUpdate = true
  return g
}

export const lengthOf = (s) => {
  if (!Number.isFinite(s)) return ''
  const t = Math.round(s)
  return `${Math.floor(t / 60)}:${two(t % 60)}`
}
export function dayOf(d) {
  const t = d ? new Date(d) : null
  if (!t || Number.isNaN(t.getTime())) return ''
  return `${t.getDate()} ${t.toLocaleString('en', { month: 'short' })} · ${two(t.getHours())}:${two(t.getMinutes())}`
}
export const nameFace = (size) => `600 ${size}px "Instrument Sans", system-ui, sans-serif`
const monoFace = (size) => `500 ${size}px "IBM Plex Mono", ui-monospace, monospace`

// type set on an arc glyph by glyph, centred on angle `at` (canvas angles: y down); on the top arc its
// tops point out, on the bottom arc in, so both read left to right
function arcText(g, text, { cx, cy, r, at, top, font, fill, track = 0 }) {
  g.font = font
  g.fillStyle = fill
  g.textAlign = 'center'
  g.textBaseline = top ? 'alphabetic' : 'top'
  const glyphs = [...text]
  const widths = glyphs.map((c) => g.measureText(c).width + track)
  const total = widths.reduce((a, b) => a + b, 0) - track
  let a = top ? at - total / 2 / r : at + total / 2 / r
  for (let i = 0; i < glyphs.length; i++) {
    const half = widths[i] / 2 / r
    a += top ? half : -half
    g.save()
    g.translate(cx + r * Math.cos(a), cy + r * Math.sin(a))
    g.rotate(top ? a + Math.PI / 2 : a - Math.PI / 2)
    g.fillText(glyphs[i], 0, 0)
    g.restore()
    a += top ? half : -half
  }
  return total / r // the arc it took (radians)
}

// the biggest size (down to `min`) at which the text fits `arc` radians at radius r
// the label's name on the arc above its figure (cm, radians): as big as fits, down to min
export const LABEL_NAME = { r: 3.62, arc: (150 * Math.PI) / 180, big: 0.62, min: 0.3 }

/** The biggest size (px, from big down) at which text fits arc radians at radius r px; a name too long
 * for min still fits, smaller (a word is never cut off). */
export function fitArc(g, text, faceOf, r, arc, big, min) {
  for (let size = big; size > min; size -= 2) {
    g.font = faceOf(size)
    if (g.measureText(text).width <= arc * r) return size
  }
  g.font = faceOf(min)
  const w = g.measureText(text).width
  return w <= arc * r ? min : Math.max(4, Math.floor((min * arc * r) / w))
}

export function drawLabel(canvas, info, figure) {
  const W = canvas.width
  const g = canvas.getContext('2d')
  const c = W / 2
  const pxcm = W / (2 * LABEL_R)
  g.fillStyle = LABEL_PAPER
  g.fillRect(0, 0, W, W)
  if (!info) return
  // the figure, round, in the middle
  if (figure) {
    g.save()
    g.beginPath()
    g.arc(c, c, 2.55 * pxcm, 0, 2 * Math.PI)
    g.clip()
    const s = 5.1 * pxcm
    g.drawImage(figure, c - s / 2, c - s / 2, s, s)
    g.restore()
  }
  const r = LABEL_NAME.r * pxcm
  const name = info.name || 'Untitled'
  const size = fitArc(g, name, nameFace, r, LABEL_NAME.arc, LABEL_NAME.big * pxcm, LABEL_NAME.min * pxcm)
  arcText(g, name, { cx: c, cy: c, r: r + 0.04 * pxcm, at: -Math.PI / 2, top: true, font: nameFace(size), fill: INK })
  const below = [lengthOf(info.duration), dayOf(info.recordedAt)].filter(Boolean).join('  ·  ')
  const small = fitArc(g, below, monoFace, r, (130 * Math.PI) / 180, 0.4 * pxcm, 0.24 * pxcm)
  arcText(g, below, { cx: c, cy: c, r: r + 0.08 * pxcm, at: Math.PI / 2, top: false, font: monoFace(small), fill: DIM })
}

// --- a record's prints on the GPU -------------------------------------------------------------------
const levelsOf = (px) => Math.floor(Math.log2(px)) + 1
export class PrintSet {
  constructor(renderer, n, px = PRINT_PX) {
    this.renderer = renderer
    this.px = px
    this.levels = levelsOf(px)
    const gl = renderer.getContext()
    this.n = Math.max(1, Math.min(n, gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS)))
    this.target = new THREE.WebGLArrayRenderTarget(px, px, this.n, {
      depthBuffer: false,
      type: THREE.UnsignedByteType,
      format: THREE.RGBAFormat,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
    })
    this.target.texture.anisotropy = 8
    this.target.texture.mipmapsAutoUpdate = false
    renderer.initRenderTarget(this.target)
    this.at = new THREE.Vector3()
  }

  get texture() {
    return this.target.texture
  }

  async load(urls) {
    const got = await Promise.all(
      urls.slice(0, this.n).map(async (u) => {
        try {
          const res = await fetch(u)
          if (!res.ok) return null
          return await createImageBitmap(await res.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: this.px, resizeHeight: this.px, resizeQuality: 'high' })
        } catch {
          return null
        }
      }),
    )
    if (this.disposed) {
      for (const b of got) b?.close()
      return { loaded: 0, failed: [] }
    }
    const failed = []
    let last = -1
    got.forEach((b, k) => (b ? (last = k) : failed.push(k)))
    got.forEach((b, k) => {
      if (!b) return
      this.target.texture.mipmapsAutoUpdate = k === last // the last upload makes every layer's mips
      this.at.set(0, 0, k)
      this.renderer.copyTextureToTexture(new THREE.Texture(b), this.target.texture, null, this.at, 0, 0)
    })
    this.target.texture.mipmapsAutoUpdate = false
    for (const b of got) b?.close()
    return { loaded: got.length - failed.length, failed }
  }

  print(k, texture, level = 0) {
    if (k < 0 || k >= this.n) return
    for (let m = 0; m < this.levels; m++) {
      this.at.set(0, 0, k)
      this.renderer.copyTextureToTexture(texture, this.target.texture, null, this.at, level + m, m)
    }
  }

  static copyOf(src, n) {
    const set = new PrintSet(src.renderer, n, src.px)
    const box = new THREE.Box3()
    const at = new THREE.Vector3()
    const k = Math.min(set.n, src.n)
    for (let m = 0; m < set.levels; m++) {
      const w = Math.max(1, src.px >> m)
      box.min.set(0, 0, 0)
      box.max.set(w, w, k)
      set.renderer.copyTextureToTexture(src.texture, set.texture, box, at, m, m)
    }
    return set
  }

  dispose() {
    this.disposed = true
    this.target.dispose()
  }
}

// --- the record ---------------------------------------------------------------------------------------
export class Record {
  constructor() {
    this.group = new THREE.Group()
    this.group.userData.record = this
    this.written = 0
    this.layers = null
    this.layersTex = null
    this.count = 0

    this.faceMat = this.imageMaterial(0)
    this.backMat = this.imageMaterial(1)
    this.face = new THREE.Mesh(faceGeometry(false), this.faceMat)
    this.back = new THREE.Mesh(faceGeometry(true), this.backMat)
    this.lacquer = new THREE.Mesh(this.face.geometry, lacquerMaterial())
    this.backLacquer = new THREE.Mesh(this.back.geometry, lacquerMaterial())
    this.backLacquer.material.userData.uniforms.uBack.value = 1
    // the bead round the edge: polished black, so the key and the studio's strips run round it as a line
    this.edge = new THREE.Mesh(rimGeometry(), new THREE.MeshPhysicalMaterial({ color: 0x050506, roughness: 0.2, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, envMap: vinylEnv }))
    for (const m of [this.face, this.back, this.edge]) {
      m.castShadow = true
      m.receiveShadow = true
    }
    this.lacquer.raycast = () => {}
    this.backLacquer.raycast = () => {}
    this.lacquer.renderOrder = 1
    this.backLacquer.renderOrder = 1
    this.group.add(this.face, this.back, this.edge, this.lacquer, this.backLacquer)

    this.labelCanvas = document.createElement('canvas')
    this.labelCanvas.width = this.labelCanvas.height = LABEL_PX
    this.labelTex = new THREE.CanvasTexture(this.labelCanvas)
    this.labelTex.anisotropy = 8
    this.labelTex.generateMipmaps = true
    this.labelTex.minFilter = THREE.LinearMipmapLinearFilter
    drawLabel(this.labelCanvas, null)
    this.labelTex.needsUpdate = true
    this.faceMat.uniforms.uLabel.value = this.labelTex
    this.backMat.uniforms.uLabel.value = this.labelTex
  }

  imageMaterial(back) {
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      lights: true,
      vertexShader: FACE_VS,
      fragmentShader: FACE_FS,
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.lights,
        {
          uPrints: { value: null },
          uTiles: { value: null },
          uTileCount: { value: 0 },
          uWritten: { value: 0 },
          uLive: { value: -1 },
          uLiveMix: { value: 0 },
          uLiveTex: { value: null },
          uLabel: { value: null },
          uBack: { value: back },
          uShade: { value: 0.6 },
          uVinyl: { value: VINYL.clone() },
          uGrooved: { value: GROOVED.clone() },
          uScanS: { value: 0 },
          uScanMode: { value: 0 },
          uScanLevel: { value: 0 },
          uScanColour: { value: new THREE.Color(1, 0.12, 0.16) },
        },
      ]),
    })
    // (merge clones textures: set them after)
    m.uniforms.uPrints.value = EMPTY_PRINTS
    m.uniforms.uTiles.value = BLACK
    m.uniforms.uLiveTex.value = BLACK
    return m
  }

  setFrames(set, layers) {
    this.prints = set
    const n = layers ? layers.length : 0
    const rows = Math.max(1, Math.ceil(n / 1024))
    if (!this.layersTex || this.layersTex.image.height !== rows) {
      this.layersTex?.dispose()
      this.layers = new Float32Array(1024 * rows)
      this.layersTex = new THREE.DataTexture(this.layers, 1024, rows, THREE.RedFormat, THREE.FloatType)
    }
    this.layers.fill(-1)
    if (layers) this.layers.set(layers)
    this.count = n
    this.layersTex.needsUpdate = true
    const u = this.faceMat.uniforms
    u.uPrints.value = set ? set.texture : EMPTY_PRINTS
    u.uTiles.value = this.layersTex
    u.uTileCount.value = n
  }

  setLive(k, texture, mix = 1) {
    const u = this.faceMat.uniforms
    u.uLive.value = k ?? -1
    u.uLiveTex.value = texture || BLACK
    u.uLiveMix.value = mix
  }

  /** The head on it: mode 'write' | 'read' | 'off', the strand under it (cm), the laser's level and colour. */
  setScan(mode, s = 0, level = 0, colour = null) {
    const u = this.faceMat.uniforms
    u.uScanMode.value = mode === 'write' ? 1 : mode === 'read' ? 2 : 0
    u.uScanS.value = s
    u.uScanLevel.value = level
    if (colour) u.uScanColour.value.copy(colour)
  }

  setLabel(info, figure) {
    drawLabel(this.labelCanvas, info, figure)
    this.labelTex.needsUpdate = true
  }

  update() {
    const w = Math.max(0, this.written)
    this.faceMat.uniforms.uWritten.value = w
    this.lacquer.material.userData.uniforms.uWritten.value = w
  }

  // the studio it reflects (a record made before the scene had made it)
  setEnv(texture) {
    for (const m of [this.lacquer, this.backLacquer, this.edge]) {
      if (m.material.envMap === texture) continue
      m.material.envMap = texture
      m.material.needsUpdate = true
    }
  }

  dispose() {
    this.disposed = true
    this.layersTex?.dispose()
    this.labelTex.dispose()
    for (const m of [this.face, this.back, this.edge, this.lacquer, this.backLacquer]) m.material.dispose()
    this.face.geometry.dispose()
    this.back.geometry.dispose()
    this.edge.geometry.dispose()
  }
}
