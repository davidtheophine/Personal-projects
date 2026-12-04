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

export async function initSkia() {
  // (hosted, CanvasKit is a static file: npm run build:host copies it)
  const hosted = import.meta.env.VITE_HOSTED === '1'
  await script(hosted ? '/host/canvaskit/canvaskit.js' : '/__studio/canvaskit.js')
  const CK = await window.CanvasKitInit({ locateFile: () => (hosted ? '/host/canvaskit/canvaskit.wasm' : '/__studio/canvaskit.wasm') })
  const Skia = JsiSkApi(CK)
  const loaded = await Promise.all(
    fontFiles().map(async ([id, style, file]) => {
      const url = fontUrls[`../../assets/fonts/${file}`]
      const tf = url ? Skia.Typeface.MakeFreeTypeFaceFromData(Skia.Data.fromBytes(await bytes(url))) : null
      return [id, style, tf]
    }),
  )
  const kit = fontKit(Skia, loaded)
  const material = compileMaterial(Skia)
  const portraitEffect = compilePortrait(Skia)
  const artEffect = compileArtPrint(Skia)
  // an offscreen GPU surface in the same context as `main` (its images draw on main directly)
  const gpuSurface = (main, w, h) => {
    const s = main.makeSurface({ width: w, height: h, colorType: CK.ColorType.RGBA_8888, alphaType: CK.AlphaType.Premul, colorSpace: CK.ColorSpace.SRGB })
    return s ? new JsiSkSurface(CK, s) : null
  }
  return { CK, Skia, kit, material, portraitEffect, artEffect, gpuSurface, wrapCanvas: (ck) => new JsiSkCanvas(CK, ck) }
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
