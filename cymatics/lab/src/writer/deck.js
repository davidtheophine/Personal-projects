// The deck (v10): what the Writer is doing, and the moves between. The records float in a row over the
// column turntable, the blank first, the written ones newest first (carousel.js): a cover flow, the one
// in focus square to you, the rest stacked either side, turned toward it. The recorder writes
// (recorder.js); the deck runs the row, the flights and the machine.
//   - Open a record (a click on the one in focus, or Record / Play): it drops straight down out of the
//     row into the column's slot, a hair in front of its seat, square to you (the strand starts where
//     the head is, so a record seated at its start stands as it did in the row; a record still turning
//     in the row comes down square), the spindle comes out of the hub behind it through its hole, and
//     it settles back onto it, as the camera comes round to the machine.
//   - Record (a blank): the camera comes in straight on at the head, the head glides along its rail onto
//     the first turn, its laser turns red and the strand is written frame by frame as the record turns:
//     each frame comes out from under the head's top edge, over its screen, and rises up the record; each
//     is burned in with a spark, and every beat throws a bigger one. The waveform runs up the tall glass:
//     a scroll or a pinch out (or the dock's Whole machine) shows it, and one back in (Close in) returns
//     to the head.
//   - Stop: the laser goes out, the head goes home, the spindle goes in, and the record, written now,
//     rises straight back up into the row as the newest, while the camera pulls out; a fresh blank
//     drops in first.
//   - Play (a written record): the head comes onto its strand, its laser pale; the record turns as it
//     was written, the head reads it, and the plate re-performs the record's sound live: the screen
//     and the frame the head is in move with it. Back: it goes home to its place in the row.
//   - Delete (a written record in focus): it lifts away and the row closes up; Undo (10 s, or ⌘Z) puts
//     it back.
//
//   const D = getDeck()
//   D.state        'row' | 'loading' | 'ready' | 'arming' | 'recording' | 'stopping' | 'opening' |
//                  'playing' | 'paused' | 'ended' | 'unloading'
//   D.row          (carousel.js Row)    D.items: [{ entry | null (the blank), record, … }]
//   D.focused      the item in focus;  D.deckItem: the one in the machine (or on its way)
//   D.time         the open record's time (s)
//   D.error, D.loaded, D.subscribe(fn), D.version
//   D.open(item)   bring it into the machine (and a written one plays)
//   D.record({ source, file? }) → Promise<boolean>   onto the blank (from the row, or in the machine)
//   D.stop()
//   D.toggle()     play / pause (from the start once it has ended)
//   D.back()       the record in the machine home
//   D.frame('close' | 'deck')   in a take (TAKE), the camera in at the head or out on the whole machine
//   D.framing      where the camera is ('row' | 'deck' | 'close'); D.view is the WriterView
//   D.remove(item), D.undo(), D.trash
//   D.dragRow(d, dt), D.releaseRow()   a hand on the row (records since the last move, over dt s)
//   D.tick()       once a frame (the view's onTick)
//   D.screen()     what the dock shows: { time, rec, status }
import * as THREE from 'three'
import { LOOK_KEYS } from '../patterns/look.js'
import { session } from '../patterns/session.js'
import * as Engine from '../render/Engine.js'
import { Row } from './carousel.js'
import { HEAD_ANGLE, R_OUT, layersFor, platterAngle, radiusAt, sAt, tileAt } from './groove.js'
import { PrintSet, Record } from './record.js'
import { PNG_PX, getRecorder } from './recorder.js'
import { addRoll, deleteRoll, frameFile, listRolls, putRollFile, restoreRoll, rollFileUrl } from './rolls.js'
import { SLIDE, platterPose, rowPose } from './scene.js'
import { Tape } from './tape.js'
import { HEAD_PARK, LASER } from './turntable.js'
import { getWriterView } from './WriterView.js'

const HEAD_S = 0.7 // the head's glide into place
const LOAD_S = 1.8 // a record from the row down into the machine
const HOME_S = 1.7 // and back up
const DROP_S = 0.32 // its last millimetres onto the mat, as the spindle comes out
const UNDO_S = 10
const LIFT = 46 // the row rises this far out of the picture while the camera is on the machine (cm)
const LIFT_TAU = 0.42
const PLAYING = ['playing', 'paused', 'ended']
export const TAKE = ['recording', ...PLAYING] // the states where the camera can go in at the head or out to the whole machine
const FRAME_S = 0.9 // that move
const ON_DECK = ['ready', 'arming', 'recording', 'stopping', 'opening', 'playing', 'paused', 'ended']
const TAU = Math.PI * 2
const ALONG = new THREE.Vector3(Math.sin(HEAD_ANGLE), -Math.cos(HEAD_ANGLE), 0) // the way the strand runs under the head (the record turns clockwise: at 9 o'clock, straight up)
const FACE = new THREE.Vector3(0, 0, 1) // the record's face looks to the front: the sparks fly out of it
const OLD_FRAME_S = 1.5 // an older roll's frame on the paper, when it kept no cuts
// sparks: a frame printed throws a few (more the louder it is), a beat a burst; reading, fewer
const SPARK = { write: [7, 16], read: [3, 4], beat: { write: 30, read: 12 } }

const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const inOut = (u) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2)
const outCubic = (u) => 1 - (1 - u) ** 3
const inCubic = (u) => u * u * u
const now = () => performance.now() / 1000

let deck = null
export function getDeck() {
  deck ??= new Deck({ view: getWriterView(), recorder: getRecorder() })
  return deck
}

const pad = (n, w = 2) => String(n).padStart(w, '0')
function rollId(d) {
  return `r-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}-${Math.random().toString(36).slice(2, 6)}`
}
function hash(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619)
  return (h >>> 0) / 4294967296
}
async function pool(jobs, n) {
  let i = 0
  const run = async () => {
    while (i < jobs.length) await jobs[i++]()
  }
  await Promise.all(Array.from({ length: Math.min(n, jobs.length) }, run))
}

/** The picture each frame of an entry's strand shows: one a frame (frameT), or an older roll's one a
 * figure (its cuts; whole frames of the paper if it kept none), repeated along the frames it held. */
export function layersOf(entry) {
  const n = entry.frames
  if (entry.frameT > 0) return layersFor({ duration: entry.duration, frames: n, frameT: entry.frameT })
  let cuts = entry.cuts
  if (!(Array.isArray(cuts) && cuts.length === n + 1)) {
    const f = entry.frameS || OLD_FRAME_S
    cuts = Array.from({ length: n + 1 }, (_, k) => Math.min(entry.duration, k * f))
  }
  return layersFor({ duration: entry.duration, frames: n, cuts })
}

/** The picture on a record's label: the one he clipped, else the clearest, else the middle one. */
export function figureIndex(entry) {
  const n = entry.frames
  if (Array.isArray(entry.clips) && entry.clips.length) return clamp(entry.clips[0], 0, n - 1)
  if (Array.isArray(entry.clear) && entry.clear.length === n) return entry.clear.indexOf(Math.max(...entry.clear))
  return Math.floor((n - 1) / 2)
}

async function bitmapOf(src, px = 512) {
  try {
    const blob = typeof src === 'string' ? await (await fetch(src)).blob() : src
    return await createImageBitmap(blob, { resizeWidth: px, resizeHeight: px, resizeQuality: 'high' })
  } catch {
    return null
  }
}

let fonts = null
const fontsReady = () =>
  (fonts ??= Promise.all([document.fonts?.load('600 40px "Instrument Sans"'), document.fonts?.load('500 30px "IBM Plex Mono"')]).catch(() => {}))

export class Deck {
  constructor({ view, recorder }) {
    this.view = view
    this.rec = recorder
    this.state = 'row'
    this.row = new Row()
    this.items = []
    this.deckItem = null
    this.deckSpin = 0
    this.spin0 = 0
    this.time = 0
    this.error = ''
    this.version = 0
    this.subs = new Set()
    this.anims = new Set()
    this.trash = null
    this.handVel = 0
    this.head = { r: HEAD_PARK, from: HEAD_PARK, to: HEAD_PARK, t0: 0, dur: 0, done: null }
    this.spindle = 0
    this.laser = 'off'
    this.level = 0
    this.lastPrint = -1
    this.lift = 0
    this.last = now()
    this.loaded = false
    this.blanks = 0
    recorder.onEnd = (take) => this.ended(take)
    recorder.onPrint = (k) => this.burn(k, SPARK.write[0] + SPARK.write[1] * this.level)
    recorder.subscribe(() => this.emit())
    view.scene.setView('row', 0.01)
    this.items.push(this.makeItem(null))
    this.row.setCount(1)
    this.loading = this.loadRolls()
  }

  subscribe(fn) {
    this.subs.add(fn)
    return () => this.subs.delete(fn)
  }

  emit() {
    this.version++
    for (const fn of this.subs) fn()
  }

  set(state) {
    this.state = state
    this.emit()
  }

  get sc() {
    return this.view.scene
  }

  get focused() {
    return this.items[this.row.focus] ?? null
  }

  /** In a take, the camera in at the head ('close') or out on the whole machine ('deck'): the waveform
   * rising up its tall glass. False if that's where it is, or there's no take. */
  frame(name) {
    if (!TAKE.includes(this.state) || (name !== 'close' && name !== 'deck') || this.sc.view === name) return false
    this.sc.setView(name, FRAME_S)
    this.emit()
    return true
  }

  get framing() {
    return this.sc.view
  }

  // ---- the records -------------------------------------------------------------------------------
  makeItem(entry) {
    const record = new Record()
    this.sc.hold(record)
    const seed = hash(entry?.id ?? `blank-${this.blanks++}`)
    // (in the row a record faces you, its label upright: it turns on its vertical axis, never round its middle)
    const it = { entry, record, set: null, layers: entry ? layersOf(entry) : null, spin: 0, phase: seed * 97, shift: 0, enter: 1, leave: 0, flight: null }
    if (entry) record.written = sAt(entry.duration)
    record.update()
    return it
  }

  dropItem(it) {
    this.sc.drop(it.record)
    it.record.dispose()
    it.set?.dispose()
  }

  async loadRolls() {
    let list = []
    try {
      list = await listRolls()
    } catch (e) {
      this.error = `The records couldn’t be read (${e?.message || e}).`
    }
    for (const entry of list) this.items.push(this.makeItem(entry))
    this.row.setCount(this.items.length)
    this.loaded = true
    this.emit()
    await pool(
      this.items.filter((it) => it.entry).map((it) => () => this.loadPrints(it)),
      3,
    )
  }

  // a written record's frames onto the GPU, and its label
  async loadPrints(it) {
    const e = it.entry
    if (!(e.frames > 0)) return
    const set = new PrintSet(Engine.getRenderer(), e.frames)
    it.set = set
    const urls = Array.from({ length: e.frames }, (_, k) => rollFileUrl(e.id, frameFile(k)))
    it.record.setFrames(set, it.layers)
    const figureUrl = e.figure ? rollFileUrl(e.id, e.figure) : urls[figureIndex(e)]
    const [got, figure] = await Promise.all([set.load(urls), bitmapOf(figureUrl), fontsReady()])
    if (got.failed.length) this.error = `${got.failed.length === 1 ? 'A frame' : `${got.failed.length} frames`} of “${e.name}” ${got.failed.length === 1 ? 'is' : 'are'} missing.`
    it.record.setLabel(e, figure ?? (e.figure ? await bitmapOf(urls[figureIndex(e)]) : null))
    this.emit()
  }

  // ---- motion --------------------------------------------------------------------------------------
  anim(fn, dur, delay = 0) {
    return new Promise((done) => this.anims.add({ fn, dur, t0: now() + delay, done }))
  }

  moveHead(r, dur = HEAD_S) {
    const H = this.head
    H.done?.()
    H.from = H.r
    H.to = r
    H.t0 = now()
    H.dur = dur
    return new Promise((done) => (H.done = done))
  }

  // the pose of an item in the row
  rowPoseOf(it, i, t = now()) {
    const p = rowPose(i - this.row.pos + it.shift, { spin: it.spin, bob: 0.4 * Math.sin(t * 1.05 + it.phase) })
    p.y += LIFT * inOut(this.lift)
    if (it.enter < 1) p.y += 40 * (1 - outCubic(it.enter))
    if (it.leave > 0) p.y += 70 * inCubic(it.leave)
    return p
  }

  // a flight: segments played one after another, each { dur, at(u) → pose }
  fly(it, segments) {
    return new Promise((done) => {
      it.flight = { segments, i: 0, t0: now(), done }
    })
  }

  flightPose(it, t) {
    const f = it.flight
    for (;;) {
      const seg = f.segments[f.i]
      const u = clamp((t - f.t0) / seg.dur, 0, 1)
      if (u < 1 || f.i === f.segments.length - 1) {
        const pose = seg.at(u)
        if (u >= 1) {
          it.flight = null
          f.done()
        }
        return pose
      }
      f.t0 += seg.dur
      f.i++
    }
  }

  // from the row straight down into the machine, a hair in front of the mat; onto it, and the spindle
  // out through its hole (a record not in focus comes over onto the line first)
  async load(it) {
    if (this.state !== 'row' || !it || it.leave > 0) return false
    const i = this.items.indexOf(it)
    this.row.go(i)
    this.set('loading')
    this.deckItem = it
    // it turns clockwise onto the strand's start, as it will turn under the head
    const p0 = platterAngle(0)
    const land = p0 - TAU * Math.ceil((p0 - it.spin) / TAU - 1e-9)
    this.spin0 = land - p0
    this.deckSpin = land
    const from = this.rowPoseOf(it, i)
    const seat = platterPose(land)
    const spin = it.spin
    this.sc.setView('deck', LOAD_S + DROP_S)
    await this.fly(it, [
      {
        dur: LOAD_S,
        at: (u) => {
          const e = inOut(u)
          const g = inOut(clamp(u / 0.45, 0, 1))
          return { x: from.x + (seat.x - from.x) * g, y: from.y + (seat.y - from.y) * e, z: from.z + (seat.z + SLIDE - from.z) * g, yaw: from.yaw * (1 - g), tilt: Math.PI / 2, spin: spin + (land - spin) * e, hidden: false }
        },
      },
    ])
    this.anim((u) => (this.spindle = inOut(u)), DROP_S)
    await this.fly(it, [{ dur: DROP_S, at: (u) => ({ ...seat, z: seat.z + SLIDE * (1 - outCubic(u)) }) }])
    this.set('ready')
    return true
  }

  // the spindle in, off the mat, straight up out of the machine, and over to its place in the row at
  // index i
  async unload(it, i) {
    this.set('unloading')
    const seat = platterPose(this.deckSpin)
    const spin = this.deckSpin
    const end = it.spin + TAU * Math.round((spin - it.spin) / TAU)
    this.anim((u) => (this.spindle = 1 - inOut(u)), DROP_S * 0.6)
    await this.fly(it, [
      { dur: DROP_S, at: (u) => ({ ...seat, z: seat.z + SLIDE * inOut(clamp((u - 0.5) / 0.5, 0, 1)) }) },
      {
        dur: HOME_S,
        at: (u) => {
          const e = inOut(u)
          const to = this.rowPoseOf(it, i)
          const g = inOut(clamp((u - 0.55) / 0.45, 0, 1))
          return { x: seat.x + (to.x - seat.x) * g, y: seat.y + (to.y - seat.y) * e, z: seat.z + SLIDE + (to.z - seat.z - SLIDE) * g, yaw: to.yaw * g, tilt: Math.PI / 2, spin: spin + (end - spin) * e, hidden: false }
        },
      },
    ])
    it.spin = 0 // (end is a whole turn from it: the label upright)
    this.deckItem = null
    this.set('row')
  }

  // ---- opening a record ----------------------------------------------------------------------------
  async open(it) {
    if (!it) return false
    if (it.entry) return this.play(it)
    return this.load(it)
  }

  // the page's sound starts before anything moves: the first start opens the audio device, which holds
  // the page for about a third of a second (the Writer opens it in a quiet moment once the page has
  // been touched, so it's usually open already)
  async sound() {
    try {
      await session.start()
      return true
    } catch (err) {
      this.error = `The sound couldn’t start: ${err?.message || err}.`
      this.emit()
      return false
    }
  }

  async record(opts) {
    const blankOn = this.state === 'ready' && this.deckItem && !this.deckItem.entry
    if (!(this.state === 'row' || blankOn) || this.rec.state !== 'idle') return false
    if (!(await this.sound())) return false
    if (this.state === 'row') {
      const blank = this.items[0]
      if (!(await this.load(blank))) return false
    }
    if (this.state !== 'ready' || this.deckItem?.entry || this.rec.state !== 'idle') return false
    this.error = ''
    this.set('arming')
    this.sc.setView('close', 1.3)
    await this.moveHead(R_OUT, HEAD_S)
    this.rec.record = this.deckItem.record
    this.laser = 'write'
    this.sc.turntable.setLamp(true)
    this.set('recording')
    const ok = await this.rec.start(opts)
    if (!ok) {
      this.error = this.rec.error
      this.laser = 'off'
      this.sc.turntable.setLamp(false)
      this.sc.setView('deck')
      this.set('ready')
      await this.moveHead(HEAD_PARK)
    }
    return ok
  }

  stop() {
    return this.rec.stop()
  }

  // a spark where the laser is: k a frame just printed (writing) or reached (reading), or a beat
  burn(k, count) {
    const t = this.sc.turntable
    this.sc.sparks.burst(t.spot, now(), { count: Math.round(count), seed: k + 1 + (this.deckItem?.entry ? 1000 : 0), normal: FACE, along: ALONG, avoid: t.headBox })
  }

  async ended(take) {
    const it = this.deckItem
    this.laser = 'off'
    this.sc.turntable.setLamp(false)
    if (!take || !it) {
      if (this.rec.error) this.error = this.rec.error
      this.sc.setView('deck')
      this.set('ready')
      await this.moveHead(HEAD_PARK)
      return
    }
    this.set('stopping')
    const at = new Date()
    const entry = {
      id: rollId(at),
      name: take.name,
      recordedAt: at.toISOString(),
      duration: take.duration,
      frames: take.frames,
      frameT: take.frameT,
      framePx: PNG_PX,
      figure: 'figure.png',
      clear: take.clear,
      look: take.look,
      source: take.source,
      audio: `audio.${take.audio.ext}`,
      pattern: take.pattern,
      clips: [],
    }
    it.entry = entry
    it.layers = layersOf(entry)
    it.set = take.set
    it.record.setFrames(take.set, it.layers)
    it.record.written = sAt(take.duration)
    const saving = this.save(entry, take)
    const [figure] = await Promise.all([bitmapOf(take.figure), fontsReady()])
    it.record.setLabel(entry, figure)
    await this.moveHead(HEAD_PARK, 0.55)
    // a fresh blank drops in first; the take goes home as the newest
    const fresh = this.makeItem(null)
    fresh.enter = 0
    this.items.unshift(fresh)
    this.row.setCount(this.items.length)
    this.row.pos = this.row.target = 1
    this.row.vel = 0
    this.sc.setView('row', HOME_S + DROP_S)
    this.anim((u) => (fresh.enter = u), 0.9, HOME_S * 0.6)
    await this.unload(it, 1)
    try {
      await saving
    } catch (e) {
      this.error = `This record couldn’t be saved (${e?.message || e}).`
      this.emit()
    }
  }

  async save(entry, take) {
    const jobs = []
    for (let k = 0; k < take.frames; k++) jobs.push(() => putRollFile(entry.id, frameFile(k), take.pictures[k]))
    jobs.push(() => putRollFile(entry.id, entry.audio, take.audio.blob))
    await pool(jobs, 4)
    // the label's figure (a dev server from before figure.png refuses it: the clearest frame then)
    try {
      await putRollFile(entry.id, entry.figure, take.figure)
    } catch {
      delete entry.figure
    }
    await addRoll(entry)
  }

  // ---- playing a record ----------------------------------------------------------------------------
  async play(it) {
    const onDeck = this.state === 'ready' && this.deckItem?.entry
    if (!(this.state === 'row' ? it?.entry : onDeck)) return false
    if (!(await this.sound())) return false
    if (this.state === 'row') {
      if (!(await this.load(it))) return false
    }
    const item = this.deckItem
    if (this.state !== 'ready' || !item?.entry) return false
    const e = item.entry
    this.error = ''
    this.time = 0
    this.lastPrint = -1
    this.set('opening')
    this.sc.setView('close', 1.3)
    // the plate re-performs it in the look it was written in, so the live figure matches its prints
    // (the page's own look comes back with Back)
    if (LOOK_KEYS.includes(e.look) && session.design && session.design.look !== e.look) {
      this.lookBefore ??= session.design.look
      session.setDesign({ ...session.design, look: e.look })
    }
    const head = this.moveHead(radiusAt(0), HEAD_S)
    try {
      const ctx = session.audio.ctx // started by sound()
      const r = await fetch(rollFileUrl(e.id, e.audio))
      if (!r.ok) throw new Error(`its sound is missing (${r.status})`)
      const buf = await ctx.decodeAudioData(await r.arrayBuffer())
      this.tape ??= await Tape.create(ctx)
      this.tape.load(buf, e.duration)
    } catch (err) {
      this.error = `This record couldn’t be played: ${err?.message || err}.`
      await head
      this.set('ready')
      this.sc.setView('deck')
      await this.moveHead(HEAD_PARK)
      return false
    }
    this.endOff?.()
    this.endOff = this.tape.onEnd(() => {
      if (this.state === 'playing') this.set('ended')
    })
    await head
    if (this.state !== 'opening') return false
    this.laser = 'read'
    await session.playNode(this.tape.node, e.name)
    this.tape.play(0)
    this.set('playing')
    return true
  }

  toggle() {
    if (!this.tape || !PLAYING.includes(this.state)) return
    if (this.state === 'playing') {
      this.tape.pause()
      this.set('paused')
    } else {
      if (this.state === 'ended') this.lastPrint = -1
      this.tape.play(this.state === 'ended' ? 0 : undefined)
      this.set('playing')
    }
  }

  async back() {
    const it = this.deckItem
    if (!it || !['ready', ...PLAYING].includes(this.state)) return
    if (PLAYING.includes(this.state)) {
      this.tape?.pause()
      session.pause()
    }
    this.laser = 'off'
    it.record.setLive(-1, null, 0)
    if (this.lookBefore && session.design) session.setDesign({ ...session.design, look: this.lookBefore })
    this.lookBefore = null
    this.set('unloading')
    this.sc.setView('row', HOME_S + DROP_S + 0.3)
    await this.moveHead(HEAD_PARK, 0.45)
    await this.unload(it, this.items.indexOf(it))
  }

  // ---- delete and undo ---------------------------------------------------------------------------
  async remove(it) {
    if (this.state !== 'row' || !it?.entry || it.leave > 0) return false
    const i = this.items.indexOf(it)
    const entry = it.entry
    this.trash = { entry, index: i, at: now() }
    this.emit()
    const deleting = deleteRoll(entry.id)
    await this.anim((u) => (it.leave = u), 0.5)
    this.items.splice(i, 1)
    this.dropItem(it)
    for (const o of this.items.slice(i)) {
      o.shift = 1
      this.anim((u) => (o.shift = 1 - inOut(u)), 0.5)
    }
    this.row.setCount(this.items.length)
    this.emit()
    try {
      await deleting
    } catch (e) {
      this.error = `That record couldn’t be deleted (${e?.message || e}).`
      this.trash = null
      this.reinsert(entry, i)
      this.emit()
      return false
    }
    return true
  }

  reinsert(entry, index) {
    const i = clamp(index, 1, this.items.length)
    const it = this.makeItem(entry)
    it.enter = 0
    this.items.splice(i, 0, it)
    for (const o of this.items.slice(i + 1)) {
      o.shift = -1
      this.anim((u) => (o.shift = -1 + inOut(u)), 0.5)
    }
    this.row.setCount(this.items.length)
    this.anim((u) => (it.enter = u), 0.7)
    this.loadPrints(it)
    return it
  }

  async undo() {
    const t = this.trash
    if (!t || now() - t.at > UNDO_S || this.state !== 'row') return false
    this.trash = null
    this.emit()
    try {
      await restoreRoll(t.entry)
    } catch (e) {
      this.error = `That record couldn’t be brought back (${e?.message || e}).`
      this.emit()
      return false
    }
    this.reinsert(t.entry, t.index)
    this.row.go(clamp(t.index, 0, this.items.length - 1))
    this.emit()
    return true
  }

  // ---- the hand on the row ---------------------------------------------------------------------------
  dragRow(d, dt) {
    if (this.state !== 'row') return
    this.row.drag(d)
    if (dt > 0) this.handVel += (d / dt - this.handVel) * Math.min(1, dt / 0.06)
    this.handT = now()
  }

  releaseRow() {
    if (this.state !== 'row') return
    this.row.release(clamp(this.handVel, -14, 14))
    this.handVel = 0
  }

  // ---- once a frame ------------------------------------------------------------------------------
  tick() {
    const t = now()
    const dt = Math.min(0.1, Math.max(0, t - this.last))
    this.last = t
    for (const a of [...this.anims]) {
      if (t < a.t0) continue
      const u = Math.min(1, (t - a.t0) / a.dur)
      a.fn(u)
      if (u >= 1) {
        this.anims.delete(a)
        a.done()
      }
    }
    this.row.step(dt)
    // the row floats up out of the picture while the camera is on the machine, and back down after
    const liftTo = this.sc.view === 'row' ? 0 : 1
    this.lift += (liftTo - this.lift) * (1 - Math.exp(-dt / LIFT_TAU))
    if (Math.abs(liftTo - this.lift) < 1e-4) this.lift = liftTo
    // a hand held still on the row is a row standing still (its speed at the release is the flick)
    if (this.row.held && t - (this.handT ?? 0) > 0.04) this.handVel *= Math.exp(-dt / 0.07)
    // the head
    const H = this.head
    if (H.dur > 0) {
      const u = clamp((t - H.t0) / H.dur, 0, 1)
      H.r = H.from + (H.to - H.from) * inOut(u)
      if (u >= 1) {
        H.dur = 0
        H.r = H.to
        const d = H.done
        H.done = null
        d?.()
      }
    }
    // writing or reading: the record turns so the strand at the clock is under the head
    const it = this.deckItem
    if (this.rec.state !== 'idle') {
      this.rec.tick()
      if (this.rec.state === 'recording') {
        this.deckSpin = this.spin0 + platterAngle(this.rec.s)
        if (!H.dur) H.r = radiusAt(this.rec.s)
      }
    } else if (it?.entry && PLAYING.includes(this.state) && this.tape) {
      const time = this.tape.position
      this.time = time
      const s = sAt(time)
      this.deckSpin = this.spin0 + platterAngle(s)
      if (!H.dur) H.r = radiusAt(s)
      const k = tileAt(s)
      it.record.setLive(k, this.view.livePicture.texture, 1)
      if (this.state === 'playing' && k !== this.lastPrint) {
        if (this.lastPrint >= 0 || time < 0.2) this.burn(k, SPARK.read[0] + SPARK.read[1] * this.level)
        this.lastPrint = k
      }
    }
    // a beat throws a burst where the laser is, writing or reading
    if (session.beat !== this.beatSeen) {
      const writing = this.rec.state === 'recording'
      if (writing || this.state === 'playing') this.burn(5000 + (session.beat || 0), writing ? SPARK.beat.write : SPARK.beat.read)
      this.beatSeen = session.beat
    }
    // the laser follows the plate's loudness
    const g = session.plateLive?.length ? Math.max(0, ...session.plateLive.map((p) => p.gamma || 0)) : 0
    const want = this.laser === 'off' ? 0 : clamp(Math.log1p(g) / Math.log1p(8), 0, 1)
    this.level += (want - this.level) * (1 - Math.exp(-dt / (want > this.level ? 0.03 : 0.18)))
    const T = this.sc.turntable
    T.setHead(H.r)
    T.setLaser(this.laser, this.level)
    T.setPlayLamp(this.state === 'playing')
    // the sound up the tall glass, while it writes or plays
    const sounding = this.rec.state === 'recording' || this.state === 'playing'
    if (sounding) this.wave = session.audio?.waveform(this.wave) ?? null
    T.scope.feed(this.wave, session.audio?.sampleRate ?? 48000, dt, sounding && !!this.wave)
    // and its light on the strand under it
    if (it) {
      const s = this.rec.state === 'recording' ? this.rec.s : sAt(this.time)
      it.record.setScan(this.laser === 'off' || H.dur ? 'off' : this.laser, s, this.level, LASER[this.laser])
    }
    T.setSpindle(this.spindle)
    if (it && !it.flight) T.setSpin(this.deckSpin)
    // every record where it is
    this.items.forEach((o, i) => {
      let pose
      if (o.flight) pose = this.flightPose(o, t)
      else if (o === this.deckItem) pose = platterPose(this.deckSpin)
      else pose = this.rowPoseOf(o, i, t)
      this.sc.place(o.record, pose)
      o.record.update()
    })
    if (this.trash && t - this.trash.at > UNDO_S) {
      this.trash = null
      this.emit()
    }
  }

  // ---- the dock's time -----------------------------------------------------------------------------
  screen() {
    const r = this.rec
    if (r.state !== 'idle') return { status: r.state, rec: r.state === 'recording', time: r.time }
    if (this.deckItem?.entry && ON_DECK.includes(this.state)) return { status: this.state, rec: false, time: this.time }
    return { status: this.state, rec: false, time: 0 }
  }
}
