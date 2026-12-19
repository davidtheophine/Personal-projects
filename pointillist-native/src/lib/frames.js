// Pure RGBA frame helpers (rows top-down), shared by the clip encoder in App.js
// and scripts/check-orientation.mjs. Kept apart from gif.js, whose encoder
// import Node cannot load by name, so the check runs the app's own code.

/**
 * Cut `rect` ({ x, y, width, height }, whole pixels inside the frame) out of
 * an RGBA frame whose rows run top-down. A clip of a still keeps only the
 * picture, not the bare paper a fitted still leaves round itself.
 */
export function cropFrame(data, width, height, rect) {
  const { x, y, width: w, height: h } = rect
  if (x === 0 && y === 0 && w === width && h === height) return { data, width, height }
  const out = new Uint8Array(w * h * 4)
  for (let row = 0; row < h; row++) {
    const from = ((y + row) * width + x) * 4
    out.set(data.subarray(from, from + w * 4), row * w * 4)
  }
  return { data: out, width: w, height: h }
}

/**
 * Turn an RGBA frame (rows top-down) by a quarter-turn multiple, clockwise
 * positive: 0, 90, -90 or 180. A clip recorded with the phone sideways is a
 * stack of portrait buffers with the world on its side; turning every frame
 * by the way the phone was held stands the clip up.
 *
 * @returns { data, width, height } — width and height swap for ±90
 */
export function rotateFrame(data, width, height, turn) {
  const t = ((turn % 360) + 360) % 360
  if (t === 0) return { data, width, height }
  const swap = t === 90 || t === 270
  const outW = swap ? height : width
  const outH = swap ? width : height
  const out = new Uint8Array(data.length)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let dx
      let dy
      if (t === 90) {
        // Clockwise: the left column becomes the top row.
        dx = height - 1 - y
        dy = x
      } else if (t === 270) {
        dx = y
        dy = width - 1 - x
      } else {
        dx = width - 1 - x
        dy = height - 1 - y
      }
      const from = (y * width + x) * 4
      const to = (dy * outW + dx) * 4
      out[to] = data[from]
      out[to + 1] = data[from + 1]
      out[to + 2] = data[from + 2]
      out[to + 3] = data[from + 3]
    }
  }
  return { data: out, width: outW, height: outH }
}
