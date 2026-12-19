// A photograph's pictures encoded off the page's thread (encodeWorker.js), so the screen stays smooth
// while it's kept: the mask as PNG (exact values, for the prints), the rest as JPEG, each with a small
// copy for the Gallery's grid. One canvas of each size is reused across the jobs.
//
//   const blobs = await encodeAll(images, jobs)
//     images  { name: ImageData }
//     jobs    [{ out: 'salt.jpg', src: 'salt', type: 'image/jpeg', quality: 0.92, long: 0 | px }]
//   → { out: Blob }
// Falls back to the page's thread where module workers or OffscreenCanvas are missing.

export async function encodeJobs(images, jobs) {
  const full = new Map() // src → canvas holding it at its own size
  const canvasOf = (w, h) => (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }))
  const blobOf = (c, type, quality) =>
    c.convertToBlob ? c.convertToBlob({ type, quality }) : new Promise((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('encode failed'))), type, quality))
  const out = {}
  let small = null
  for (const j of jobs) {
    const img = images[j.src]
    if (!img) continue
    let c = full.get(j.src)
    if (!c) {
      c = canvasOf(img.width, img.height)
      c.getContext('2d').putImageData(img, 0, 0)
      full.set(j.src, c)
    }
    if (j.long && j.long < Math.max(img.width, img.height)) {
      const k = j.long / Math.max(img.width, img.height)
      const w = Math.round(img.width * k)
      const h = Math.round(img.height * k)
      if (!small || small.width !== w || small.height !== h) small = canvasOf(w, h)
      const ctx = small.getContext('2d')
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.clearRect(0, 0, w, h)
      ctx.drawImage(c, 0, 0, w, h)
      out[j.out] = await blobOf(small, j.type, j.quality)
    } else out[j.out] = await blobOf(c, j.type, j.quality)
  }
  return out
}

let worker = null
let seq = 0
const waiting = new Map()
function getWorker() {
  if (worker !== null) return worker
  try {
    worker = new Worker(new URL('./encodeWorker.js', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => {
      const w = waiting.get(data.seq)
      waiting.delete(data.seq)
      if (!w) return
      if (data.error) w.fail(new Error(data.error))
      else w.ok(data.blobs)
    }
    worker.onerror = () => {
      for (const w of waiting.values()) w.fail(new Error('encode worker failed'))
      waiting.clear()
      worker = false
    }
  } catch {
    worker = false
  }
  return worker
}

export async function encodeAll(images, jobs) {
  const w = typeof OffscreenCanvas !== 'undefined' ? getWorker() : false
  if (!w) return encodeJobs(images, jobs)
  const id = ++seq
  const plain = {}
  const transfer = []
  for (const [k, img] of Object.entries(images)) {
    if (!img) continue
    plain[k] = { width: img.width, height: img.height, buf: img.data.buffer }
    transfer.push(img.data.buffer)
  }
  // (the buffers go to the worker: the images can't be used here afterwards)
  return new Promise((ok, fail) => {
    waiting.set(id, { ok, fail })
    w.postMessage({ seq: id, images: plain, jobs }, transfer)
  })
}
