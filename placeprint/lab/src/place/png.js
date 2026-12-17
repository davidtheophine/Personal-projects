// A small PNG decoder, so tile pixels come out exactly as stored (a canvas may colour-manage them,
// and terrain heights are packed into the colour bytes). 8-bit RGB, RGBA, grey and palette PNGs,
// not interlaced: what the terrain tiles and the satellite tiles are. Works in the browser and in
// Node (both have DecompressionStream).

async function inflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

const paeth = (a, b, c) => {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c
}

/** bytes (Uint8Array) → { width, height, data: Uint8Array RGBA } */
export async function decodePNG(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  const sig = [137, 80, 78, 71, 13, 10, 26, 10]
  for (let i = 0; i < 8; i++) if (u8[i] !== sig[i]) throw new Error('not a PNG')
  const view = new DataView(u8.buffer, u8.byteOffset, u8.byteLength)
  let pos = 8
  let width = 0
  let height = 0
  let depth = 0
  let type = 0
  let interlace = 0
  let palette = null
  let alpha = null
  const parts = []
  while (pos < u8.length) {
    const len = view.getUint32(pos)
    const tag = String.fromCharCode(u8[pos + 4], u8[pos + 5], u8[pos + 6], u8[pos + 7])
    const body = u8.subarray(pos + 8, pos + 8 + len)
    if (tag === 'IHDR') {
      width = view.getUint32(pos + 8)
      height = view.getUint32(pos + 12)
      depth = u8[pos + 16]
      type = u8[pos + 17]
      interlace = u8[pos + 20]
    } else if (tag === 'PLTE') palette = body.slice()
    else if (tag === 'tRNS') alpha = body.slice()
    else if (tag === 'IDAT') parts.push(body)
    else if (tag === 'IEND') break
    pos += 12 + len
  }
  if (depth !== 8 || interlace) throw new Error(`unsupported PNG (depth ${depth}, interlace ${interlace})`)
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type]
  if (!channels) throw new Error(`unsupported PNG colour type ${type}`)
  let size = 0
  for (const p of parts) size += p.length
  const joined = new Uint8Array(size)
  let o = 0
  for (const p of parts) {
    joined.set(p, o)
    o += p.length
  }
  const raw = await inflate(joined)
  const stride = width * channels
  const px = new Uint8Array(stride * height)
  let prev = new Uint8Array(stride)
  let r = 0
  for (let y = 0; y < height; y++) {
    const filter = raw[r++]
    const line = px.subarray(y * stride, (y + 1) * stride)
    line.set(raw.subarray(r, r + stride))
    r += stride
    const bpp = channels
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? line[x - bpp] : 0
      const b = prev[x]
      const c = x >= bpp ? prev[x - bpp] : 0
      if (filter === 1) line[x] = (line[x] + a) & 255
      else if (filter === 2) line[x] = (line[x] + b) & 255
      else if (filter === 3) line[x] = (line[x] + ((a + b) >> 1)) & 255
      else if (filter === 4) line[x] = (line[x] + paeth(a, b, c)) & 255
    }
    prev = line
  }
  // to RGBA
  const out = new Uint8Array(width * height * 4)
  for (let i = 0, j = 0; i < width * height; i++, j += 4) {
    if (type === 2) {
      out[j] = px[i * 3]
      out[j + 1] = px[i * 3 + 1]
      out[j + 2] = px[i * 3 + 2]
      out[j + 3] = 255
    } else if (type === 6) {
      out[j] = px[i * 4]
      out[j + 1] = px[i * 4 + 1]
      out[j + 2] = px[i * 4 + 2]
      out[j + 3] = px[i * 4 + 3]
    } else if (type === 3) {
      const k = px[i]
      out[j] = palette[k * 3]
      out[j + 1] = palette[k * 3 + 1]
      out[j + 2] = palette[k * 3 + 2]
      out[j + 3] = alpha && k < alpha.length ? alpha[k] : 255
    } else if (type === 0) {
      out[j] = out[j + 1] = out[j + 2] = px[i]
      out[j + 3] = 255
    } else {
      out[j] = out[j + 1] = out[j + 2] = px[i * 2]
      out[j + 3] = px[i * 2 + 1]
    }
  }
  return { width, height, data: out }
}
