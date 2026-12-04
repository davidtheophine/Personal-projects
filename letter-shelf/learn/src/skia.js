// The browser's Skia, got the way the studio gets it (studio/src/skia.js): the app's own CanvasKit
// build, wrapped in React Native Skia's web API, so the app's modules draw here with exactly the
// calls they make on the phone. Loaded once, when a figure first asks; fonts only as figures need.
import { JsiSkApi } from '@app/node_modules/@shopify/react-native-skia/lib/module/skia/web/JsiSkia.js'
import { JsiSkCanvas } from '@app/node_modules/@shopify/react-native-skia/lib/module/skia/web/JsiSkCanvas.js'
import { JsiSkSurface } from '@app/node_modules/@shopify/react-native-skia/lib/module/skia/web/JsiSkSurface.js'
import { fontFiles, fontKit } from '@app/src/look/fonts.js'

const BASE = import.meta.env.BASE_URL
// only the faces the figures set type in (the dial's Inter, Amara's stationery, the stamps' words),
// so the other files never ship
const fontUrls = import.meta.glob('../../assets/fonts/{inter-variable,instrumentserif-regular,instrumentserif-italic,fraunces-variable,librecaslontext-variable,spacegrotesk-variable,dmserifdisplay-regular,ebgaramond-variable,mrssaintdelafield-regular}.ttf', { query: '?url', import: 'default' })

function script(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = src
    s.onload = resolve
    s.onerror = () => reject(new Error(`couldn't load ${src}`))
    document.head.appendChild(s)
  })
}

async function bytes(url) {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`${url}: ${r.status}`)
  return new Uint8Array(await r.arrayBuffer())
}

let ready = null
/** CanvasKit and the Skia API over it. */
export function skia() {
  if (!ready)
    ready = (async () => {
      await script(`${BASE}canvaskit/canvaskit.js`)
      const CK = await window.CanvasKitInit({ locateFile: (f) => `${BASE}canvaskit/${f}` })
      const Skia = JsiSkApi(CK)
      return { CK, Skia, wrapCanvas: (ck) => new JsiSkCanvas(CK, ck) }
    })()
  return ready
}

// fonts, loaded once each and shared by every figure's kit
const faces = new Map() // `${id}|${style}` -> Promise<SkTypeface>
/** A font kit (src/look/fonts.js fontKit) with these families, always with Inter. */
export async function fonts(ids) {
  const { Skia } = await skia()
  const want = new Set(['inter', ...ids])
  const jobs = fontFiles()
    .filter(([id]) => want.has(id))
    .map(([id, style, file]) => {
      const key = `${id}|${style}`
      if (!faces.has(key)) {
        const load = fontUrls[`../../assets/fonts/${file}`]
        faces.set(key, load ? load().then(bytes).then((b) => Skia.Typeface.MakeFreeTypeFaceFromData(Skia.Data.fromBytes(b))) : Promise.resolve(null))
      }
      return faces.get(key).then((tf) => [id, style, tf])
    })
  return fontKit(Skia, await Promise.all(jobs))
}

/**
 * A figure's own WebGL surface on its canvas, sized to the canvas's box at dpr (≤ 2), plus an
 * offscreen GPU surface maker in the same context (for the layers it bakes). Call resize() when
 * the box changes; draw(fn) runs fn(canvas, w, h) in CSS pixels and flushes.
 */
export async function surfaceFor(canvas) {
  const env = await skia()
  const { CK, Skia } = env
  let surface = null
  let w = 0
  let h = 0
  let dpr = 1
  const resize = () => {
    const r = canvas.getBoundingClientRect()
    dpr = Math.min(2, window.devicePixelRatio || 1)
    const W = Math.max(1, Math.round(r.width * dpr))
    const H = Math.max(1, Math.round(r.height * dpr))
    if (surface && canvas.width === W && canvas.height === H) return false
    canvas.width = W
    canvas.height = H
    w = r.width
    h = r.height
    surface?.delete?.()
    surface = CK.MakeWebGLCanvasSurface(canvas)
    return true
  }
  resize()
  const offscreen = (pw, ph) => {
    const s = surface?.makeSurface({ width: pw, height: ph, colorType: CK.ColorType.RGBA_8888, alphaType: CK.AlphaType.Premul, colorSpace: CK.ColorSpace.SRGB })
    return s ? new JsiSkSurface(CK, s) : null
  }
  const draw = (fn) => {
    if (!surface) return
    const c = env.wrapCanvas(surface.getCanvas())
    c.save()
    c.scale(dpr, dpr)
    fn(c, w, h, dpr)
    c.restore()
    surface.flush()
  }
  return { ...env, Skia, resize, draw, offscreen, get w() { return w }, get h() { return h }, get dpr() { return dpr } }
}
