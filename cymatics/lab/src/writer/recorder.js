// Recording a take onto a record (v7). The sound (a file played once, out loud, or the mic) drives the
// plate as in the rig, and sets the clock: the AudioContext's time since the sound started. The record
// turns under the head at a constant surface speed (groove.js), so its strand is written as far as
// the clock has gone, frame by frame: each frame of the strand shows the plate live while the head is
// in it (as the head's glass shows it), and is fixed as the head leaves it, a copy of the live
// picture, read back as a PNG in the background. So the sand's movement and the beats run along the
// strand (David, 2026-12-14: "actively printing frame by frame, and it's a whole list"). The clearest
// frame is kept whole as well, for the label. The sound is whole.
//
//   const R = getRecorder()             one per page, on the Writer's view
//   R.record                            the record it writes on (the deck sets it before start)
//   R.start({ source: 'mic' | 'file', file? }) → Promise<boolean>   false: busy, or it couldn't start
//                                       (R.error says why)
//   R.tick()                            once a frame (the view's onTick), after the plate is drawn
//   R.stop() → Promise<Take | null>     null: under 2 s (R.error says so), or nothing recording
//   R.state                             'idle' | 'starting' | 'recording' | 'stopping'
//   R.time, R.s                         the recording clock (s), and the strand at the head (cm)
//   R.source                            'file' | 'mic' while recording
//   R.error                             why the last start or take came to nothing ('' if it didn't)
//   R.subscribe(fn) → unsubscribe       fn() when the state changes, and four times a second while
//                                       recording (the dock's time)
//   R.onEnd = (take | null) => {}       after every stop, by hand or by itself (a file's end, the
//                                       run-out)
//   R.onPrint = (k, t) => {}            frame k was printed (fixed) at t
//
// Take = { duration, frames, frameT, pictures: Blob[] (each frame, PNG_PX square), figure: Blob (the
//          clearest frame, FRAME_PX), clear: [each frame's legibility], audio: { blob, ext }, look,
//          pattern, name, source, set (the take's own PrintSet) }
import { wavBlob } from '../audio/AudioIn.js'
import { nameOf } from '../patterns/design.js'
import { session } from '../patterns/session.js'
import * as THREE from 'three'
import * as Engine from '../render/Engine.js'
import { AudioClock } from './clock.js'
import { CAPACITY, FRAME_T, TILES, sAt, tileEnd, tilesFor } from './groove.js'
import { PRINT_PX, PrintSet } from './record.js'
import { FRAME_PX, getWriterView } from './WriterView.js'

export const MIN_S = 2 // a take shorter than this is thrown away
export const MAX_S = CAPACITY // the run-out: a recording stops itself there
export const PNG_PX = 256 // a frame's PNG, kept with the take
export const TOO_SHORT = 'That was too short to keep (under 2 seconds).'
const PRINT_LEVEL = Math.round(Math.log2(FRAME_PX / PRINT_PX)) // the live picture's mip that's a print's size
const PNG_LEVEL = Math.round(Math.log2(FRAME_PX / PNG_PX))
const identity = (n) => Int16Array.from({ length: n }, (_, k) => k)
const AUDIO_EXTS = ['wav', 'mp3', 'm4a', 'aac', 'ogg', 'flac', 'webm', 'opus'] // what a roll's audio may be (the rolls route)

let recorder = null
export function getRecorder() {
  recorder ??= new Recorder({ view: getWriterView() })
  return recorder
}

const two = (n) => String(n).padStart(2, '0')
const micName = (d) => `Mic ${two(d.getHours())}:${two(d.getMinutes())}`
const extOf = (file) => {
  const e = /\.([a-z0-9]+)$/i.exec(file?.name || '')?.[1]?.toLowerCase()
  return AUDIO_EXTS.includes(e) ? e : null
}
/** A 2D target a picture is copied into: RGBA8, mipmapped or not. */
function frameTarget(px, { mipmaps = true } = {}) {
  return new THREE.WebGLRenderTarget(px, px, {
    depthBuffer: false,
    type: THREE.UnsignedByteType,
    format: THREE.RGBAFormat,
    generateMipmaps: mipmaps,
    minFilter: mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  })
}

/** A 2D target's pixels (rows bottom-up on the GPU) as a PNG, top-down, opaque. The read is queued at
 * once, so the target can be drawn over straight after. */
async function pngOf(renderer, target, w = target.width, h = target.height) {
  const buf = new Uint8Array(w * h * 4)
  await renderer.readRenderTargetPixelsAsync(target, 0, 0, w, h, buf)
  const rows = new Uint8ClampedArray(w * h * 4)
  const stride = w * 4
  for (let y = 0; y < h; y++) rows.set(buf.subarray((h - 1 - y) * stride, (h - y) * stride), y * stride)
  for (let i = 3; i < rows.length; i += 4) rows[i] = 255 // a picture is opaque (a canvas would premultiply)
  const c = new OffscreenCanvas(w, h)
  c.getContext('2d').putImageData(new ImageData(rows, w, h), 0, 0)
  return c.convertToBlob({ type: 'image/png' })
}

// the look most of the frames were printed in (the last of a tie)
function mostOf(list) {
  const n = new Map()
  let best = null
  for (const k of list) {
    if (k == null) continue
    n.set(k, (n.get(k) || 0) + 1)
    if (best === null || n.get(k) >= n.get(best)) best = k
  }
  return best
}

export class Recorder {
  constructor({ view }) {
    this.view = view
    this.state = 'idle'
    this.time = 0
    this.s = 0
    this.source = null
    this.take = null
    this.error = ''
    this.subs = new Set()
    this.version = 0
    this.onEnd = null
    this.onPrint = null
    this.record = null
    this.picture = null // the plate now, mipmapped (a frame's print is its mip)
    this.subscribe = this.subscribe.bind(this)
  }

  subscribe(fn) {
    this.subs.add(fn)
    return () => this.subs.delete(fn)
  }

  emit() {
    this.version++
    for (const fn of this.subs) fn()
  }

  async start({ source, file } = {}) {
    if (this.state !== 'idle' || (source === 'file' && !file) || !this.record) return false
    this.state = 'starting'
    this.error = ''
    this.take = null
    this.emit()
    try {
      if (source === 'file') {
        await session.play('file', file, { once: true })
        if (!session.playing || session.source.kind !== 'file' || !session.clip?.buffer) throw new Error(session.error || 'That file couldn’t be played.')
        this.t0 = session.audio.clock.when // the file's first sample
        this.file = file
        this.name = session.source.label
        this.duration = Math.min(session.clip.buffer.duration, MAX_S)
      } else {
        await session.play('mic')
        if (!session.playing || session.source.kind !== 'mic') throw new Error(session.error || 'The microphone didn’t start.')
        session.audio.startRecording() // the raw mic, in chunks, for the take's WAV
        this.t0 = session.audio.ctx.currentTime
        this.file = null
        this.name = micName(new Date())
        this.duration = MAX_S
      }
    } catch (e) {
      this.state = 'idle'
      this.error = String(e?.message || e)
      this.emit()
      return false
    }
    this.source = source
    this.begin()
    this.state = 'recording'
    this.emit()
    return true
  }

  // a fresh strand: frame 0 is under the head, live
  begin() {
    const r = Engine.getRenderer()
    if (!this.picture) {
      // on the GPU at once: a copy can't make its target, as drawing into it would
      this.picture = frameTarget(FRAME_PX)
      this.best = frameTarget(FRAME_PX, { mipmaps: false }) // the clearest frame so far, for the label
      this.small = frameTarget(PNG_PX, { mipmaps: false }) // a frame's PNG is read from here
      for (const t of [this.picture, this.best, this.small]) r.initRenderTarget(t)
      this.set = new PrintSet(r, TILES) // the strand's frames as they're printed, take after take
      this.all = identity(this.set.n)
    }
    const rec = this.record
    rec.setFrames(this.set, this.all)
    rec.written = 0
    this.k = 0 // the open frame
    this.pictures = []
    this.looks = []
    this.clear = []
    this.bestClear = -1
    this.time = 0
    this.s = 0
    this.tick4 = 0
    rec.setLive(0, this.view.livePicture.texture, 1)
  }

  // the recording clock: the AudioContext's time since the sound started, run on smoothly between
  // its steps (it moves in audio blocks: clock.js), never backwards
  clock() {
    const ctx = session.audio.ctx
    if (this.audioClock?.ctx !== ctx) this.audioClock = new AudioClock(ctx)
    const t = this.audioClock.now() - this.t0
    return Math.min(this.duration, Math.max(this.time, t))
  }

  tick() {
    if (this.state !== 'recording') return
    const t = (this.time = this.clock())
    this.s = sAt(t)
    this.record.written = this.s
    // every frame the head has left is printed: the plate as it left it
    if (this.k < this.set.n && this.s >= tileEnd(this.k)) {
      this.keep()
      while (this.k < this.set.n && this.s >= tileEnd(this.k)) this.print(this.k++, t)
      this.record.setLive(this.k < this.set.n ? this.k : -1, this.view.livePicture.texture, 1)
    }
    if (Math.floor(t * 4) !== this.tick4) {
      this.tick4 = Math.floor(t * 4)
      this.emit()
    }
    const ended = this.source === 'file' && (session.ended() || t >= this.duration || !session.playing)
    if (ended || t >= MAX_S) this.stop({ ended })
  }

  // the plate's picture now (exactly what the glass shows), its mips made
  keep() {
    this.view.keepPicture(this.picture)
  }

  // frame k is done: the picture kept into its layer, its PNG read back, and the clearest kept whole
  print(k, t) {
    const r = Engine.getRenderer()
    this.set.print(k, this.picture.texture, PRINT_LEVEL)
    r.copyTextureToTexture(this.picture.texture, this.small.texture, null, null, PNG_LEVEL, 0)
    this.pictures[k] = pngOf(r, this.small)
    this.looks[k] = session.design?.look ?? null
    const c = Number.isFinite(session.legibility) ? session.legibility : 0
    this.clear[k] = c
    if (c > this.bestClear) {
      this.bestClear = c
      r.copyTextureToTexture(this.picture.texture, this.best.texture)
    }
    this.onPrint?.(k, t)
  }

  async stop({ ended = false } = {}) {
    if (this.state !== 'recording') return null
    this.state = 'stopping'
    this.emit()
    const rec = this.record
    const t = (this.time = ended && this.source === 'file' ? this.duration : Math.min(this.clock(), MAX_S))
    this.s = sAt(t)
    rec.written = this.s
    // the open frame, as far as the head got into it
    const frames = Math.min(tilesFor(t), this.set.n)
    if (t >= MIN_S && this.k < frames) {
      this.keep()
      while (this.k < frames) this.print(this.k++, t)
    }
    rec.setLive(-1, null, 0)
    let audio
    if (this.source === 'mic') {
      const { blob } = await session.audio.stopRecording()
      session.pause()
      audio = { blob, ext: 'wav' }
    } else {
      session.pause()
      const ext = extOf(this.file)
      audio = ext ? { blob: this.file, ext } : { blob: wavBlob(session.clip.x, session.clip.fs), ext: 'wav' }
    }
    let take = null
    if (t < MIN_S) this.error = TOO_SHORT
    else {
      try {
        // the take's own frames (the recorder's set is the next take's)
        const set = PrintSet.copyOf(this.set, frames)
        rec.setFrames(set, identity(frames))
        const [pictures, figure] = await Promise.all([Promise.all(this.pictures.slice(0, frames)), pngOf(Engine.getRenderer(), this.best)])
        take = {
          duration: t,
          frames,
          frameT: FRAME_T,
          pictures,
          figure,
          clear: this.clear.slice(0, frames),
          audio,
          look: mostOf(this.looks),
          pattern: session.design ? nameOf(session.design) : '',
          name: this.name,
          source: this.source,
          set,
        }
      } catch (e) {
        this.error = `The prints couldn’t be read back (${e?.message || e}).`
      }
    }
    if (!take) {
      // nothing kept: the record is blank again (the recorder's own set stays, for the next take)
      if (rec.prints && rec.prints !== this.set) rec.prints.dispose()
      rec.setFrames(null, null)
      rec.written = 0
    }
    this.take = take
    this.state = 'idle'
    this.source = null
    this.emit()
    this.onEnd?.(take)
    return take
  }
}
