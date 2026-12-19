// Save to Photos, web edition: the last frame as a JPEG download. The engine reads it back from
// its render target (rows already top first), so it works between frames without
// preserveDrawingBuffer.
export async function savePhoto(engine) {
  const img = engine.readImage()
  if (!img) throw new Error('Nothing drawn yet')
  const canvas = document.createElement('canvas')
  canvas.width = img.w
  canvas.height = img.h
  canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(img.data.buffer), img.w, img.h), 0, 0)
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92))
  if (!blob) throw new Error('Could not encode the image')
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `sand-${stamp}.jpg`
  document.body.appendChild(a)
  a.click()
  a.remove()
  // (dev: what was saved, for scripts/shot.mjs --save)
  if (typeof window !== 'undefined') window.__sandLastSave = { w: img.w, h: img.h, bytes: blob.size, url: a.href }
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  return { width: img.w, height: img.h }
}
