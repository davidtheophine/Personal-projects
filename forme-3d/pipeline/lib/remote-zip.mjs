// Read a zip that lives on a web server without downloading all of it.
//
// A zip keeps its table of contents (the "central directory") at the very end of
// the file, and every entry records the byte offset of its own data. So two small
// HTTP Range requests list the whole archive, and one more per file pulls just
// that file. The Ten24 scan package is 1.9 GB; the parts we use are a fraction.
//
// Needs only Node built-ins (fetch, zlib, fs). The server must honour Range
// requests; S3 and most static hosts do.

import { createWriteStream } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { createInflateRaw } from 'node:zlib'

const EOCD_SIG = 0x06054b50
const ZIP64_LOCATOR_SIG = 0x07064b50
const ZIP64_EOCD_SIG = 0x06064b50
const CDH_SIG = 0x02014b50
const LFH_SIG = 0x04034b50

async function range(url, start, end) {
  const res = await fetch(url, { headers: { Range: `bytes=${start}-${end}` } })
  if (res.status !== 206) throw new Error(`Range request not honoured (${res.status}) for ${url}`)
  return Buffer.from(await res.arrayBuffer())
}

async function contentLength(url) {
  const res = await fetch(url, { method: 'HEAD' })
  if (!res.ok) throw new Error(`HEAD ${res.status} for ${url}`)
  return Number(res.headers.get('content-length'))
}

// Lists every entry: { name, method, compressedSize, size, localHeaderOffset }.
export async function listRemoteZip(url) {
  const total = await contentLength(url)
  // EOCD is 22 bytes plus an optional comment of up to 64 KB.
  const tailLen = Math.min(total, 22 + 65535 + 20)
  const tail = await range(url, total - tailLen, total - 1)
  let eocd = -1
  for (let i = tail.length - 22; i >= 0; i--) {
    if (tail.readUInt32LE(i) === EOCD_SIG) { eocd = i; break }
  }
  if (eocd < 0) throw new Error('Not a zip: end-of-central-directory record not found')

  let cdSize = tail.readUInt32LE(eocd + 12)
  let cdOffset = tail.readUInt32LE(eocd + 16)

  // Zip64: the 32-bit fields are saturated and the real values live in a
  // Zip64 EOCD record that a locator just before the EOCD points at.
  if (cdOffset === 0xffffffff || cdSize === 0xffffffff) {
    const loc = eocd - 20
    if (loc < 0 || tail.readUInt32LE(loc) !== ZIP64_LOCATOR_SIG) throw new Error('Zip64 locator missing')
    const z64Offset = Number(tail.readBigUInt64LE(loc + 8))
    const z64 = await range(url, z64Offset, z64Offset + 55)
    if (z64.readUInt32LE(0) !== ZIP64_EOCD_SIG) throw new Error('Zip64 EOCD missing')
    cdSize = Number(z64.readBigUInt64LE(40))
    cdOffset = Number(z64.readBigUInt64LE(48))
  }

  const cd = await range(url, cdOffset, cdOffset + cdSize - 1)
  const entries = []
  let p = 0
  while (p + 46 <= cd.length && cd.readUInt32LE(p) === CDH_SIG) {
    const method = cd.readUInt16LE(p + 10)
    let compressedSize = cd.readUInt32LE(p + 20)
    let size = cd.readUInt32LE(p + 24)
    const nameLen = cd.readUInt16LE(p + 28)
    const extraLen = cd.readUInt16LE(p + 30)
    const commentLen = cd.readUInt16LE(p + 32)
    let localHeaderOffset = cd.readUInt32LE(p + 42)
    const name = cd.toString('utf8', p + 46, p + 46 + nameLen)

    // Zip64 extended-information extra field (id 0x0001) carries whichever
    // 32-bit fields were saturated, in this fixed order.
    let e = p + 46 + nameLen
    const extraEnd = e + extraLen
    while (e + 4 <= extraEnd) {
      const id = cd.readUInt16LE(e)
      const len = cd.readUInt16LE(e + 2)
      if (id === 0x0001) {
        let q = e + 4
        if (size === 0xffffffff) { size = Number(cd.readBigUInt64LE(q)); q += 8 }
        if (compressedSize === 0xffffffff) { compressedSize = Number(cd.readBigUInt64LE(q)); q += 8 }
        if (localHeaderOffset === 0xffffffff) { localHeaderOffset = Number(cd.readBigUInt64LE(q)); q += 8 }
      }
      e += 4 + len
    }

    entries.push({ name, method, compressedSize, size, localHeaderOffset })
    p += 46 + nameLen + extraLen + commentLen
  }
  return entries
}

// Streams one entry to `outPath`, decompressing on the fly. Prints progress for
// big files so a long download doesn't look like a hang.
export async function extractRemoteEntry(url, entry, outPath, { log = console.log } = {}) {
  if (entry.method !== 0 && entry.method !== 8) {
    throw new Error(`Unsupported compression method ${entry.method} for ${entry.name}`)
  }
  // The local header repeats the name and may carry a different-length extra
  // field, so read it to find where the data really starts.
  const lfh = await range(url, entry.localHeaderOffset, entry.localHeaderOffset + 29)
  if (lfh.readUInt32LE(0) !== LFH_SIG) throw new Error(`Bad local header for ${entry.name}`)
  const dataStart = entry.localHeaderOffset + 30 + lfh.readUInt16LE(26) + lfh.readUInt16LE(28)

  if (entry.compressedSize === 0) {
    await mkdir(dirname(outPath), { recursive: true })
    await pipeline(Readable.from([]), createWriteStream(outPath))
    return outPath
  }

  const res = await fetch(url, {
    headers: { Range: `bytes=${dataStart}-${dataStart + entry.compressedSize - 1}` },
  })
  if (res.status !== 206) throw new Error(`Range request not honoured (${res.status})`)

  await mkdir(dirname(outPath), { recursive: true })
  let got = 0
  let nextReport = 0
  const progress = new Transform({
    transform(chunk, _enc, cb) {
      got += chunk.length
      if (entry.compressedSize > 20e6 && got >= nextReport) {
        log(`  ${entry.name}: ${Math.round((100 * got) / entry.compressedSize)}%`)
        nextReport += entry.compressedSize / 10
      }
      cb(null, chunk)
    },
  })
  const stages = [Readable.fromWeb(res.body), progress]
  if (entry.method === 8) stages.push(createInflateRaw())
  stages.push(createWriteStream(outPath))
  await pipeline(...stages)
  return outPath
}
