// The Gallery's work off the page's thread (printer.js keeps a few of these): a photograph's mask PNG
// in, and out either a print PNG or, for the Looks, the photograph's grains rebuilt from it.
//   postMessage({ key, url, kind })                     →  { key, blob } or { key, error }
//   postMessage({ key, blob, kind })                    →  the same, the mask given as a Blob
//   postMessage({ key, url, kind: 'grains', opts })     →  { key, q } (x and y per grain as Uint16
//                                                         pairs, (x + ½) × 65535, as grains.bin keeps them)
import { printOf } from './prints.js'
import { grainsOf } from './print/grains.js'

self.onmessage = async (e) => {
  const { key, url, blob, kind, opts } = e.data
  try {
    let src = blob
    if (!src) {
      const r = await fetch(url, { cache: 'no-store' })
      if (!r.ok) throw new Error(`mask: ${r.status}`)
      src = await r.blob()
    }
    const bmp = await createImageBitmap(src, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
    const c = new OffscreenCanvas(bmp.width, bmp.height)
    const ctx = c.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(bmp, 0, 0)
    bmp.close()
    const mask = ctx.getImageData(0, 0, c.width, c.height)
    if (kind === 'grains') {
      const xy = grainsOf(mask, opts)
      const q = new Uint16Array(xy.length)
      for (let i = 0; i < xy.length; i++) q[i] = Math.max(0, Math.min(65535, Math.round((xy[i] + 0.5) * 65535)))
      self.postMessage({ key, q }, [q.buffer])
      return
    }
    ctx.putImageData(printOf(mask, kind), 0, 0)
    self.postMessage({ key, blob: await c.convertToBlob({ type: 'image/png' }) })
  } catch (err) {
    self.postMessage({ key, error: String(err?.message || err) })
  }
}
