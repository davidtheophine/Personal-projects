// Cut the person out of a studio-grey background so the product rows can pass
// *behind* their silhouette.
//
// Only background that is connected to the image border is removed (a flood
// fill from the edges), so a grey hoodie or white sneaker is never punched
// out. The fill runs on a small copy; the mask is then blurred and stretched
// back to full size for a soft edge. Shadows on the floor are only partly
// different from the backdrop, so they fade to a soft translucent shadow.

const WORK = 240 // flood-fill resolution (width)

// step: if set, the fill only crosses between neighbouring pixels that differ
// by less than this. It follows a backdrop's gentle gradient but stops at a
// garment's edge, even when the garment is nearly the backdrop's colour (a
// white shirt on light grey).
// trim: crop the result to the opaque content (plus a margin), so small things
// like caps and shoes fill their card instead of floating in empty space.
export async function keyOut(blob, { tolerance = 15, soft = 26, step = Infinity, trim = false } = {}) {
  const bitmap = await createImageBitmap(blob)
  const W = bitmap.width, H = bitmap.height
  const w = WORK, h = Math.round((H / W) * WORK)

  const small = new OffscreenCanvas(w, h)
  const sg = small.getContext('2d', { willReadFrequently: true })
  sg.drawImage(bitmap, 0, 0, w, h)
  const px = sg.getImageData(0, 0, w, h).data

  // Backdrop colour: median of the border pixels, per channel.
  const border = []
  for (let x = 0; x < w; x++) border.push(x, x + (h - 1) * w)
  for (let y = 0; y < h; y++) border.push(y * w, y * w + w - 1)
  const median = (k) => { const v = border.map((i) => px[4 * i + k]).sort((a, b) => a - b); return v[v.length >> 1] }
  const bg = [median(0), median(1), median(2)]
  const dist = (i) => Math.hypot(px[4 * i] - bg[0], px[4 * i + 1] - bg[1], px[4 * i + 2] - bg[2])

  // Flood fill from the border through pixels close to the backdrop.
  const alpha = new Float32Array(w * h).fill(1)
  const seen = new Uint8Array(w * h)
  const stack = []
  for (const i of border) if (dist(i) < tolerance + soft) { stack.push(i); seen[i] = 1 }
  while (stack.length) {
    const i = stack.pop()
    const d = dist(i)
    // 0 at the backdrop, rising to 1 by tolerance+soft: shadows stay translucent.
    alpha[i] = Math.min(1, Math.max(0, (d - tolerance) / soft))
    const x = i % w, y = (i / w) | 0
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) {
      if (j < 0 || seen[j]) continue
      if (dist(j) >= tolerance + soft) continue
      if (step < Infinity && Math.hypot(px[4 * j] - px[4 * i], px[4 * j + 1] - px[4 * i + 1], px[4 * j + 2] - px[4 * i + 2]) >= step) continue
      seen[j] = 1
      stack.push(j)
    }
  }

  // Mask -> small alpha image -> blurred, full-size mask.
  const maskSmall = new OffscreenCanvas(w, h)
  const mg = maskSmall.getContext('2d')
  const mi = mg.createImageData(w, h)
  for (let i = 0; i < w * h; i++) { mi.data[4 * i + 3] = Math.round(alpha[i] * 255) }
  mg.putImageData(mi, 0, 0)

  const out = new OffscreenCanvas(W, H)
  const og = out.getContext('2d')
  og.drawImage(bitmap, 0, 0)
  og.globalCompositeOperation = 'destination-in'
  og.filter = `blur(${Math.max(1, Math.round(W / w))}px)`
  og.drawImage(maskSmall, 0, 0, W, H)
  if (!trim) return out.convertToBlob({ type: 'image/png' })

  // Bounding box of what's clearly opaque, on the small mask.
  let x0 = w, y0 = h, x1 = -1, y1 = -1
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (alpha[y * w + x] < 0.5) continue
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
  }
  if (x1 < 0) return out.convertToBlob({ type: 'image/png' })
  const sx = W / w, sy = H / h, pad = 0.04 * Math.max(x1 - x0, y1 - y0)
  const cx0 = Math.max(0, (x0 - pad) * sx), cy0 = Math.max(0, (y0 - pad) * sy)
  const cw = Math.min(W, (x1 + 1 + pad) * sx) - cx0, ch = Math.min(H, (y1 + 1 + pad) * sy) - cy0
  const cropped = new OffscreenCanvas(Math.round(cw), Math.round(ch))
  cropped.getContext('2d').drawImage(out, cx0, cy0, cw, ch, 0, 0, cropped.width, cropped.height)
  return cropped.convertToBlob({ type: 'image/png' })
}
