// The browser's Skia: the app's own CanvasKit build, wrapped in React Native Skia's web API,
// so the look module draws here with exactly the calls it makes on the phone.
import { JsiSkApi } from '@app/node_modules/@shopify/react-native-skia/lib/module/skia/web/JsiSkia.js'
import { JsiSkCanvas } from '@app/node_modules/@shopify/react-native-skia/lib/module/skia/web/JsiSkCanvas.js'
import { JsiSkSurface } from '@app/node_modules/@shopify/react-native-skia/lib/module/skia/web/JsiSkSurface.js'
import { fontFiles, fontKit } from '@app/src/look/fonts.js'
import { compileMaterial } from '@app/src/look/material.js'
import { compilePortrait } from '@app/src/look/portrait.js'
import { compileArtPrint } from '@app/src/look/artPrint.js'
import { MAIL } from '@app/src/data/mail.js'

const fontUrls = import.meta.glob('../../assets/fonts/*.ttf', { eager: true, query: '?url', import: 'default' })

function script(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = src
    s.onload = resolve
    s.onerror = reject
    document.head.appendChild(s)
  })
}

async function bytes(url) {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`${url}: ${r.status}`)
  return new Uint8Array(await r.arrayBuffer())
}

/**
 * Skia in the browser. `defer`: the type comes face by face instead of all twenty up front (three
 * megabytes), so the board can start on the two every stamp uses and fetch the rest as the stamps
 * on screen ask for them (`fonts.want`). Without it every face is in before this resolves, as it
 * always was.
 */
export async function initSkia({ defer = false } = {}) {
  // (hosted, CanvasKit is a static file: npm run build:host copies it)
  const hosted = import.meta.env.VITE_HOSTED === '1'
  await script(hosted ? '/host/canvaskit/canvaskit.js' : '/__studio/canvaskit.js')
  const CK = await window.CanvasKitInit({ locateFile: () => (hosted ? '/host/canvaskit/canvaskit.wasm' : '/__studio/canvaskit.wasm') })
  const Skia = JsiSkApi(CK)
  const FIRST = ['inter', 'instrumentserif'] // the faces every stamp's type uses
  const files = fontFiles()
  const first = defer ? files.filter(([id]) => FIRST.includes(id)) : files
  const face = async ([id, style, file]) => {
    const url = fontUrls[`../../assets/fonts/${file}`]
    const tf = url ? Skia.Typeface.MakeFreeTypeFaceFromData(Skia.Data.fromBytes(await bytes(url))) : null
    return [id, style, tf]
  }
  const loaded = await Promise.all(first.map(face))
  const kit = fontKit(Skia, loaded)
  kit.fonts = fontLoader(files, first, face, kit)
  const material = compileMaterial(Skia)
  const portraitEffect = compilePortrait(Skia)
  const artEffect = compileArtPrint(Skia)
  // an offscreen GPU surface in the same context as `main` (its images draw on main directly)
  const gpuSurface = (main, w, h) => {
    const s = main.makeSurface({ width: w, height: h, colorType: CK.ColorType.RGBA_8888, alphaType: CK.AlphaType.Premul, colorSpace: CK.ColorSpace.SRGB })
    return s ? new JsiSkSurface(CK, s) : null
  }
  return { CK, Skia, kit, fonts: kit.fonts, material, portraitEffect, artEffect, gpuSurface, wrapCanvas: (ck) => new JsiSkCanvas(CK, ck) }
}

/**
 * The faces still to come: `want(ids)` says whether they're all here and starts fetching any that
 * aren't ('all' for every face); `onFont` fires as each arrives, so what drew without it redraws.
 */
function fontLoader(files, already, face, kit) {
  const here = new Set(already.map(([id]) => id))
  const pending = new Map()
  const listeners = new Set()
  let version = 0
  const fetchFamily = (id) => {
    if (here.has(id) || pending.has(id)) return
    const mine = files.filter(([fid]) => fid === id)
    if (!mine.length) return
    pending.set(
      id,
      Promise.all(mine.map(face))
        .then((loaded) => {
          for (const [fid, style, tf] of loaded) kit.add(fid, style, tf)
          here.add(id)
          version++
          for (const f of listeners) f(id)
        })
        .catch((e) => {
          // a face that won't come: counted as here, so what wants it prints in the fallback
          // rather than waiting for ever (and nothing asks for it again)
          console.warn('[lab] typeface', id, e)
          here.add(id)
          version++
          for (const f of listeners) f(id)
        })
        .finally(() => pending.delete(id)),
    )
  }
  return {
    want(ids) {
      const list = ids === 'all' ? [...new Set(files.map(([id]) => id))] : Array.isArray(ids) ? ids : [ids]
      let all = true
      for (const id of list) {
        if (here.has(id)) continue
        all = false
        fetchFamily(id)
      }
      return all
    },
    onFont(f) {
      listeners.add(f)
      return () => listeners.delete(f)
    },
    version: () => version,
  }
}

/** The senders' photos, through the dev server's cache. Resolves as they arrive. */
export function loadPortraits(Skia, onImage) {
  for (const m of MAIL) {
    const n = m.portrait?.match(/img=(\d+)/)?.[1]
    if (!n) continue // an organisation: its stamp carries its initials
    bytes(`/__studio/portrait/${n}`)
      .then((b) => {
        const img = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBytes(b))
        if (img) onImage(m.id, img)
      })
      .catch(() => {})
  }
}
