// encode.js's worker: { seq, images: { name: { width, height, buf } }, jobs } → { seq, blobs } or { seq, error }
import { encodeJobs } from './encode.js'

self.onmessage = async ({ data }) => {
  const { seq, images, jobs } = data
  try {
    const imgs = {}
    for (const [k, v] of Object.entries(images)) imgs[k] = new ImageData(new Uint8ClampedArray(v.buf), v.width, v.height)
    self.postMessage({ seq, blobs: await encodeJobs(imgs, jobs) })
  } catch (e) {
    self.postMessage({ seq, error: String(e?.message || e) })
  }
}
