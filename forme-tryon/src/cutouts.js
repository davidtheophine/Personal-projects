// Product photos with Zara's light backdrop removed, so garments float on the
// page instead of sitting on white tiles. Made in the browser (Zara's CDN
// allows cross-origin reads) and cached in IndexedDB, four at a time.
// The try-on model still gets the original photo: it expects a flat lay.

import { CONFIG } from './config.js'
import { keyOut } from './keyer.js'
import { getBlob, setBlob } from './store.js'

const urls = new Map()
const pending = new Map()
const queue = []
let active = 0

function pump() {
  while (active < 4 && queue.length) {
    const job = queue.shift()
    active++
    job().finally(() => { active--; pump() })
  }
}

export function cutout(product) {
  if (urls.has(product.id)) return Promise.resolve(urls.get(product.id))
  if (!pending.has(product.id)) {
    pending.set(product.id, new Promise((resolve) => {
      queue.push(async () => {
        try {
          const key = `cutout:v2:${product.id}` // v2: trimmed to the garment
          let blob = await getBlob(key)
          if (!blob) {
            const photo = await (await fetch(product.thumb)).blob()
            blob = await keyOut(photo, CONFIG.cutout)
            await setBlob(key, blob)
          }
          const url = URL.createObjectURL(blob)
          urls.set(product.id, url)
          resolve(url)
        } catch {
          resolve(product.thumb) // fall back to the plain photo
        }
      })
      pump()
    }))
  }
  return pending.get(product.id)
}

export const cutoutNow = (product) => urls.get(product.id) ?? product.thumb
