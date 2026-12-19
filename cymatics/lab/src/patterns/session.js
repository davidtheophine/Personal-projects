// The Pattern Rig's live session, one per page: the sound (AudioIn), the plates (modal banks in the
// worklet), what they're doing (principal shapes, per frame), the clip and its timeline lanes, and
// the moment the thumbnails show. React components subscribe; the audio and the GPU outlive any
// remount of the stage.
//
//   session.setDesign(d)       apply a pattern: plates (rebuilt only when they change), rig, input,
//                              levels; the GPU view picks the rest up each frame
//   session.play(kind, name?, { once, analyse }?)  'mic' | 'file' (a File; once: play it through
//                              once, not looped: the Writer; analyse: false skips the timeline's
//                              analysis: the site) | 'clip' (the clip again, where it was) |
//                              'signal' (a test signal by name: the checks only, since the dock
//                              offers just Mic and File); call from a click (the AudioContext)
//   session.pause() / toggle() / seek(t) / setLoop(a, b)
//   session.ended()            a clip played once has reached its end
//   session.shownClip()        the clip the timeline shows (a file or a test signal, not the
//                              hidden one the thumbnails use), or null
//   session.record() / stopRecording()   the mic, into a WAV to download (recordingUrl). A recording
//                              never goes in the timeline and never plays. Off in the UI for now
//                              (RECORDING), to come back as a download (David, 2026-12-06)
//   session.takeShapes(p)      this frame's shapes for plate p, from the newest snapshot (or null)
//   session.subscribe(fn)      fn() on any change the UI shows (about 10 a second while playing)
//   session.bow                the latent figure (engine/bow.js) while no sound has the plate:
//                              { f: [Hz per plate], phase: 'drawing' | 'holding', t }
//   session.startBow(at?) / stepBow(±1)   bow again (the next or previous resonance)
//   session.advanceBow(dt)     the GPU view calls it per sand step (the bow runs on sand time)
//   session.bowWords()         the honesty line's words for it, or null
//   session.driveHz(p)         what plate p is driven at, Hz (the bow's note, or the snapshot's
//                              modes weighted by how hard they ring; 0 if nothing)
//   session.resumeBow()        bow again once a paused sound has rung down (under a liquid, which
//                              keeps no figure, and whenever the pattern's bow walks)
//
// The bow's Motion (design.bow): 'hold' draws one resonance, then eases off so the figure keeps;
// 'walk' rests design.bowEvery seconds on each resonance, then moves on (neighbours in turn, or a
// fixed shuffle), so the salt keeps flowing from one figure into the next. How it moves
// (design.bowMove): 'jump' at once; 'glide', its pitch sliding to the next resonance over
// design.bowGlide seconds (the plate between two resonances, its level ridden so it keeps shaking);
// 'blend', two bows crossfading over that long. design.detail picks the resonances: those drawing
// about that many lines across the plate.
import { AudioIn } from '../audio/AudioIn.js'
import { makeSignal } from '../audio/signals.js'
import { Onsets, mpm } from '../engine/features.js'
import { bankSpec } from '../engine/plate.js'
import { getPlate } from '../engine/plates.js'
import { BOW, blendShapes, blendWeight, bowLevel, bowNotes, bowShapes, firstNote, glideAt, glidePath, peakGamma, scaleShapes, traceAt } from '../engine/bow.js'
import { faraday, liquidOf, mediumOf, snapHz } from '../engine/liquid.js'
import { Principal } from '../engine/principal.js'
import { resonances } from '../engine/response.js'
import { ladderOf, momentAt } from '../engine/twin.js'
import { BASE, bowBand, inputConfig, levelsOf, plateSpecs, rigConfig, sourceKeyOf, sourceOf } from './design.js'
import { LANE_BINS, analyseClip } from './clipAnalysis.js'
import { SONO_ROWS, columnFromDb, shadeColumns } from './sonogram.js'

/** Record in the UI (the rig's dock, its corner mic): off until it's a download (David, 2026-12-06). */
export const RECORDING = false

// the test signals: synthesised, the same every time; the checks play them (the dock doesn't)
export const SOURCES = [
  ['voice', 'Voice'],
  ['chord', 'Chord'],
  ['drums', 'Drums'],
  ['sweep', 'Sweep'],
  ['tone', 'Tone'],
]
const LIVE_SECONDS = 12 // the mic's rolling timeline
// the mic's spectrogram (sonogram.js, the timeline's harmonics) against fixed levels: a cell at
// −12 dBFS is 255, 66 dB under it 0
const LIVE_SONO_TOP = -12
const LIVE_SONO_SPAN = 66
const OFFLINE_FS = 48000

// --- plates, shared with the thumbnails: one build per distinct plate ---------------------------
const plateCache = new Map()
const plateReady = new Set() // keys whose plate is built

/** Is this design's plate built already (so platesFor resolves at once)? */
export function platesReady(d) {
  return plateReady.has(JSON.stringify(plateSpecs(d)[0]))
}
/** The pattern's plates and their resonances: { key, specs, plates, res, snapList, ladder }. */
export function platesFor(d) {
  const specs = plateSpecs(d)
  const key = JSON.stringify(specs[0])
  let one = plateCache.get(key)
  if (!one) {
    one = getPlate(specs[0]).then((plate) => {
      const res = resonances(plate)
      return { plate, res, snapList: res.map((r) => r.f), ladder: ladderOf(res) }
    })
    plateCache.set(key, one)
    one.then(
      () => plateReady.add(key),
      () => plateCache.delete(key),
    )
  }
  return one.then((o) => ({ key: `${key}×${specs.length}`, specs, plates: specs.map(() => o.plate), ...o }))
}

class Session {
  constructor() {
    this.audio = new AudioIn()
    this.design = null
    this.platesKey = ''
    this.gen = 0
    this.loaded = null // { key, specs, plates, res, snapList, ladder }
    this.principals = []
    this.loading = false
    this.error = ''
    this.source = { kind: 'none', name: 'voice', label: 'Voice' }
    this.playing = false
    this.clip = null // { x, fs, buffer?, label, analysis }
    this.loop = null // [a, b] seconds
    this.recording = false
    this.recordedAt = 0
    this.lastSnap = null
    this.snapVersion = 0
    this.taken = []
    this.stats = {}
    this.plateLive = [] // per plate { gamma, gainDb, level }
    this.lanes = this.freshLanes()
    this.change = 0
    this.prevCov = []
    this.moment = null
    this.momentVersion = 0
    this.beat = 0 // beats seen (live)
    this.beatAt = -1
    this.subs = new Set()
    this.version = 0 // bumped on every emit (for useSyncExternalStore)
    this.emitTimer = 0
    this.audio.onSnap((m) => this.onSnap(m))
    this.liveOnsets = new Onsets(1 / 60)
    this.wave = null
    this.onsetMag = null
    this.legibility = null
    this.legibilityPlates = null // each plate's (view.js measure)
    this.bow = null
    this.bowList = []
    this.bowAt = 0
    this.bowVersion = 0
    // the default clip, synthesised so the thumbnails have a moment before any sound plays. A page
    // with no thumbnails skips it (<html data-no-voice>: the public site), about 0.3 s at load
    this.sourceKey = sourceKeyOf(BASE)
    this.noVoice = typeof document !== 'undefined' && document.documentElement.hasAttribute('data-no-voice')
    if (!this.noVoice) this.setClip(makeSignal('voice', OFFLINE_FS, sourceOf(BASE)), OFFLINE_FS, 'Voice', null)
  }

  subscribe(fn) {
    this.subs.add(fn)
    return () => this.subs.delete(fn)
  }

  emit(now = false) {
    if (now) {
      clearTimeout(this.emitTimer)
      this.emitTimer = 0
      this.version++
      for (const fn of this.subs) fn()
      return
    }
    if (this.emitTimer) return
    this.emitTimer = setTimeout(() => {
      this.emitTimer = 0
      this.version++
      for (const fn of this.subs) fn()
    }, 100)
  }

  freshLanes(bins = LANE_BINS) {
    // plateG / plateLeg: each plate's own shaking (peak g) and readability, for the Score's rows
    const per = () => Array.from({ length: 4 }, () => new Float32Array(bins).fill(NaN))
    return { bins, plateG: per(), plateLeg: per(), heard: new Float32Array(bins), legibility: new Float32Array(bins).fill(NaN), change: new Float32Array(bins).fill(NaN), gamma: new Float32Array(bins).fill(NaN), moved: new Float32Array(bins).fill(NaN), live: { pitch: new Float32Array(bins), clarity: new Float32Array(bins), env: new Float32Array(bins), beat: new Uint8Array(bins), spec: new Uint8Array(bins * SONO_ROWS), specV: 0, wrote: -1 } }
  }

  // --- the pattern -------------------------------------------------------------------------------

  setDesign(d) {
    const prev = this.design
    this.design = d
    const specs = plateSpecs(d)
    const key = JSON.stringify(specs)
    if (key !== this.platesKey) {
      this.platesKey = key
      this.loadPlates(d)
    } else if (this.loaded) {
      if (!prev || JSON.stringify(levelsOf(prev)) !== JSON.stringify(levelsOf(d))) this.audio.setLevels(levelsOf(d))
      if (!prev || JSON.stringify(rigConfig(prev)) !== JSON.stringify(rigConfig(d))) this.sendRig()
      // the bow's resonances follow its detail and order; a new choice bows again (if it's quiet)
      if (bowKeyOf(d) !== this.bowKey) {
        this.bowSetup(d)
        if (!this.playing && (this.bow || !this.driven)) this.startBow()
      }
    }
    if (!prev || JSON.stringify(inputConfig(prev)) !== JSON.stringify(inputConfig(d))) this.audio.setInput(inputConfig(d))
    // a new singer or room: the test sound is sung again
    const sk = sourceKeyOf(d)
    if (sk !== this.sourceKey) {
      this.sourceKey = sk
      this.resing()
    }
    this.emit()
  }

  /** Sing the test sound again with the pattern's singer and room (a moment after the last change),
   * where it was, keeping its loop; a file or a recording is left as it is. */
  resing() {
    clearTimeout(this.resingTimer)
    this.resingTimer = setTimeout(async () => {
      const src = this.source
      const name = src.kind === 'signal' ? src.name : src.kind === 'none' && !this.noVoice ? 'voice' : null
      if (!name || (src.kind === 'none' && this.clip && this.clip.label !== 'Voice')) return
      const live = this.playing && src.kind === 'signal'
      const fs = live ? this.audio.sampleRate : (this.clip?.fs ?? OFFLINE_FS)
      const pos = live ? (this.position() ?? 0) : (this.clip?.pos ?? 0)
      const x = makeSignal(name, fs, sourceOf(this.design ?? BASE))
      await this.setClip(x, fs, this.clip?.label ?? 'Voice', live || this.clip?.buffer ? this.bufferOf(x, fs) : null, { keepLoop: true, pos })
      if (live && this.playing) await this.playClip(pos)
    }, 200)
  }

  async loadPlates(d) {
    const gen = ++this.gen
    this.loading = true
    this.error = ''
    this.emit(true)
    try {
      const got = await platesFor(d)
      if (gen !== this.gen) return
      this.loaded = got
      this.principals = got.plates.map((p) => new Principal(p, 4))
      this.taken = got.plates.map(() => -1)
      this.prevCov = []
      this.lastSnap = null
      this.loading = false
      this.sendPlates()
      this.plateVersion = (this.plateVersion || 0) + 1
      this.driven = false
      // the new plate's latent figure: a silent bow on its best resonance (unless a sound has it)
      this.bowSetup(d)
      if (this.playing) this.bow = null
      else this.startBow()
      this.emit(true)
    } catch (e) {
      if (gen !== this.gen) return
      this.loading = false
      this.error = String(e?.message || e)
      this.emit(true)
    }
  }

  sendPlates() {
    const d = this.design
    const L = this.loaded
    if (!d || !L || !this.audio.ctx) return
    const levels = levelsOf(d)
    this.plateSet = (this.plateSet || 0) + 1
    this.audio.setPlates(L.plates.map((p, i) => ({ spec: bankSpec(p), level: levels[i].level, auto: levels[i].auto, K: 32 })), this.plateSet)
    this.sendRig()
  }

  sendRig() {
    const d = this.design
    const L = this.loaded
    if (!d || !this.audio.ctx) return
    // Plate notes walk the bow's resonances (its detail): ladderFor, the same list as bowList
    this.audio.setRig(rigConfig(d), L ? { snapList: L.snapList, ladder: this.bowList.length ? this.bowList.map((r) => r.f) : L.ladder } : {})
  }

  // --- the sound ---------------------------------------------------------------------------------

  /**
   * The audio context and the rig's graph, wired to the plates once, without starting the sound.
   * Opening the audio device holds the page for about a third of a second, so the Writer does this
   * in a quiet moment rather than mid-move. start() does it too, if nothing has yet.
   */
  prepare() {
    if (!this.wired) {
      this.wired = this.audio.ensure({ resume: false }).then(() => {
        if (this.design) this.audio.setInput(inputConfig(this.design))
        this.sendPlates()
      })
      this.wired.catch(() => (this.wired = null))
    }
    return this.wired
  }

  async start() {
    await this.prepare()
    await this.audio.ensure()
  }

  /** Play a source: kind 'signal' (name), 'mic', 'file' (a File), or 'clip' (the current clip). */
  async play(kind, arg, opts) {
    try {
      await this.start()
      this.error = ''
      this.errorName = ''
      if (kind === 'signal') {
        this.once = false
        const name = arg || 'voice'
        const label = SOURCES.find(([k]) => k === name)?.[1] ?? name
        const x = makeSignal(name, this.audio.sampleRate, sourceOf(this.design ?? BASE))
        const buffer = this.bufferOf(x)
        this.source = { kind: 'signal', name, label }
        this.setClip(x, this.audio.sampleRate, label, buffer)
        await this.playClip(0)
      } else if (kind === 'file') {
        const buffer = await this.audio.ctx.decodeAudioData(await arg.arrayBuffer())
        const x = buffer.getChannelData(0).slice()
        this.source = { kind: 'file', name: arg.name, label: arg.name.replace(/\.[a-z0-9]+$/i, '') }
        this.once = !!opts?.once // the Writer plays a file once (it's recording it); the rig loops it
        // analyse: false skips the timeline's analysis (the public site shows no timeline)
        this.setClip(x, buffer.sampleRate, this.source.label, buffer, { analyse: opts?.analyse !== false })
        await this.playClip(0)
      } else if (kind === 'clip') {
        if (!this.clip) return
        if (!this.clip.buffer) this.clip.buffer = this.bufferOf(this.clip.x, this.clip.fs)
        await this.playClip(arg ?? this.clip.pos ?? 0)
      } else if (kind === 'mic') {
        await this.audio.useMic()
        this.source = { kind: 'mic', name: 'mic', label: 'Microphone' }
        this.lanes = this.freshLanes(LIVE_SECONDS * 20)
        this.liveStart = performance.now() / 1000
        this.playing = true
      }
    } catch (e) {
      this.error = kind === 'mic' ? 'The microphone is blocked: allow it in the browser’s site settings.' : String(e?.message || e)
      this.errorName = e?.name || '' // NotAllowedError (blocked), NotFoundError (no mic), EncodingError…
      this.playing = false
    }
    this.emit(true)
  }

  bufferOf(x, fs = this.audio.sampleRate) {
    const b = new AudioBuffer({ length: x.length, sampleRate: fs, numberOfChannels: 1 })
    b.copyToChannel(x, 0)
    return b
  }

  async setClip(x, fs, label, buffer, { keepLoop = false, pos = 0, analyse = true } = {}) {
    const clip = { x, fs, label, buffer, analysis: null, pos }
    this.clip = clip
    if (!keepLoop) this.loop = null
    this.lanes = this.freshLanes()
    this.emit()
    if (!analyse) return
    clip.analysis = await analyseClip(x, fs)
    if (this.clip !== clip) return
    this.setMoment(clip.analysis.moment)
    this.emit(true)
  }

  async playClip(offset = 0) {
    const c = this.clip
    if (!c?.buffer) return
    const [a, b] = this.loop ?? [0, 0]
    await this.audio.useBuffer(c.buffer, { kind: 'clip', loop: !this.once, offset: Math.max(0, Math.min(c.buffer.duration - 0.01, offset)), loopStart: a, loopEnd: b })
    this.playing = true
    this.emit(true)
  }

  /**
   * A sound node of the page's own as the source (the Writer's tape): the plate hears it as it hears a
   * file, and so do you. Its node stays the page's to play, hold and scrub; pause() disconnects it.
   */
  async playNode(node, label) {
    try {
      await this.start()
      this.error = ''
      this.once = false
      this.audio.connectSource(node, 'tape')
      this.source = { kind: 'tape', name: 'tape', label }
      this.playing = true
    } catch (e) {
      this.error = String(e?.message || e)
      this.playing = false
    }
    this.emit(true)
  }

  /** A clip played once (play('file', f, { once: true })) has reached its end. */
  ended() {
    const c = this.clip
    if (!this.once || !this.playing || !c?.buffer || this.source.kind === 'mic') return false
    const t = this.audio.position()
    return t !== null && t >= c.buffer.duration - 0.02
  }

  pause() {
    if (this.source.kind === 'mic' || this.source.kind === 'tape') {
      if (this.recording) this.stopRecording()
      this.audio.stopSource()
      this.source = { kind: 'none', name: 'voice', label: 'Voice' }
    } else {
      if (this.clip) this.clip.pos = this.position() ?? 0
      this.audio.stopSource()
    }
    this.playing = false
    this.emit(true)
  }

  /** Play or pause what's chosen: a file where it was; otherwise the mic (never the hidden clip). */
  toggle() {
    if (this.playing) this.pause()
    else if (this.shownClip()) this.play('clip')
    else this.play('mic')
  }

  /** The clip the timeline shows: a file (or a test signal) while it's the source, else null. */
  shownClip() {
    const k = this.source.kind
    return k === 'file' || k === 'signal' ? this.clip : null
  }

  /** Seek the clip (seconds). Playing or not, the thumbnails take this moment. */
  seek(t) {
    const c = this.clip
    if (!c) return
    const dur = c.x.length / c.fs
    t = Math.max(0, Math.min(dur - 0.02, t))
    c.pos = t
    this.setMoment(momentAt(c.x, c.fs, t))
    if (this.playing && this.source.kind !== 'mic') this.playClip(t)
    this.emit(true)
  }

  setLoop(a, b) {
    this.loop = b - a > 0.15 ? [a, b] : null
    if (this.playing && this.source.kind !== 'mic') this.playClip(this.loop ? this.loop[0] : this.position() ?? 0)
    this.emit(true)
  }

  position() {
    if (this.source.kind === 'mic') return null
    return this.audio.position() ?? this.clip?.pos ?? 0
  }

  setMoment(m) {
    this.moment = m
    this.momentVersion++
    this.version++
    for (const fn of this.subs) fn()
  }

  record() {
    if (this.source.kind !== 'mic' || this.recording) return
    this.audio.startRecording()
    this.recording = true
    this.recordedAt = performance.now()
    this.emit(true)
  }

  /**
   * Stop recording: the take is kept as a WAV to download (recordingUrl, recordingName). It leaves
   * the sound alone: the mic carries on (or stays stopped, from pause()). It used to become the
   * clip and loop, so stopping the mic mid-take set the plate dancing to the take, over and over.
   */
  async stopRecording() {
    if (!this.recording) return
    this.recording = false
    this.emit(true)
    const { pcm, blob } = await this.audio.stopRecording()
    if (pcm.length < this.audio.sampleRate * 0.3) {
      this.error = 'That recording was too short to keep.'
      this.emit(true)
      return
    }
    const n = (this.recordings = (this.recordings || 0) + 1)
    this.recordingName = `Recording ${n}`
    this.recordingUrl && URL.revokeObjectURL(this.recordingUrl)
    this.recordingUrl = URL.createObjectURL(blob)
    this.emit(true)
  }

  // --- what the plates are doing ----------------------------------------------------------------

  onSnap(m) {
    // one still in flight from the last plates indexes their modes, not these
    if ((m.set ?? 0) !== (this.plateSet || 0)) return
    this.lastSnap = m
    this.snapVersion++
    this.stats = m.stats || {}
    this.plateLive = m.plates.map((p) => ({ gamma: p.gamma, gainDb: p.gainDb, level: p.level }))
    if (!this.driven && this.plateLive.some((p) => p.gamma > 1e-3)) {
      this.driven = true
      this.bow = null // a sound has the plate: the bow lifts
      this.emit()
    }
    // Change: how far the figure moved since the last snapshot (normalised covariances), per second
    let dist = 0
    m.plates.forEach((p, k) => {
      const prev = this.prevCov[k]
      const cur = normCov(p)
      if (prev && cur) dist += covDistance(prev, cur)
      this.prevCov[k] = cur
    })
    const dt = 512 / this.audio.sampleRate
    const rate = dist / Math.max(1, m.plates.length) / dt
    this.change += (1 - Math.exp(-dt / 0.25)) * (rate - this.change)
    this.emit()
  }

  /** Shapes for plate p from the newest snapshot, once per snapshot (null if nothing new). */
  takeShapes(p) {
    if (this.bow && !this.driven) {
      const b = this.bow
      if (b.move) {
        // between two resonances: this frame's in-between figure, once per frame per plate
        const u = Math.min(1, b.move.t / b.move.T)
        if (b.taken[p] === -1 - u) return null
        b.taken[p] = -1 - u
        return this.moveShapes(p, u)
      }
      const level = b.keep ? 1 : bowLevel(b.t)
      if (!b.shapes[p] || b.taken[p] === level) return null
      b.taken[p] = level
      return scaleShapes(b.shapes[p], level)
    }
    const m = this.lastSnap
    const pr = this.principals[p]
    if (!m || !pr || !m.plates[p] || this.taken[p] === this.snapVersion) return null
    if (m.plates[p].K === 0) return null
    this.taken[p] = this.snapVersion
    return pr.shapes(m.plates[p])
  }

  /** Once per animation frame: lanes, live pitch and beats. Returns true on a beat. */
  tick() {
    const a = this.audio
    let beat = false
    if (a.ctx && this.playing) {
      // live beats from the onset analyser (the input)
      this.onsetMag = a.onsetFrame(this.onsetMag)
      if (this.onsetMag && this.liveOnsets.push(this.onsetMag) > 0) {
        this.beat++
        beat = true
      }
      const bin = this.laneBin()
      if (bin >= 0) {
        const L = this.lanes
        const gam = this.plateLive.length ? Math.max(...this.plateLive.map((p) => p.gamma || 0)) : 0
        // this frame's values, over the bins since the last frame (a frame can step over a bin)
        const last = this.lastBin ?? -1
        const from = last >= 0 && bin > last && bin - last <= 4 ? last + 1 : bin
        for (let b = from; b <= bin; b++) {
          L.gamma[b] = gam
          L.change[b] = this.change
          L.moved[b] = this.stats.moved ?? NaN
          L.heard[b] = this.stats.ringing || 0
          if (this.legibility !== null) L.legibility[b] = this.legibility
          for (let p = 0; p < 4; p++) {
            L.plateG[p][b] = this.plateLive[p]?.gamma ?? NaN
            L.plateLeg[p][b] = this.legibilityPlates?.[p] ?? NaN
          }
        }
        this.lastBin = bin
        if (this.source.kind === 'mic') {
          this.wave = a.waveform(this.wave)
          if (this.wave) {
            let s = 0
            for (let i = this.wave.length - 2048; i < this.wave.length; i++) s += this.wave[i] ** 2
            L.live.env[bin] = Math.sqrt(s / 2048)
            const r = L.live.env[bin] > 2e-3 ? mpm(this.wave, this.wave.length - 2048, 2048, a.sampleRate, { fmin: 60, fmax: 1500 }) : { f: 0, clarity: 0 }
            L.live.pitch[bin] = r.clarity > 0.8 ? r.f : 0
            L.live.clarity[bin] = r.clarity
          }
          // the spectrogram's column (the timeline's harmonics), over the bins since the last frame
          this.specDb = a.spectrum(this.specDb)
          if (this.specDb) {
            this.specCol = columnFromDb(this.specDb, a.sampleRate / (2 * this.specDb.length), this.specCol)
            for (let b = from; b <= bin; b++) shadeColumns(this.specCol, L.live.spec.subarray(b * SONO_ROWS, (b + 1) * SONO_ROWS), LIVE_SONO_TOP, LIVE_SONO_SPAN)
            L.live.specV++
          }
          if (beat) L.live.beat[bin] = 1
          // the newest moment written, counted from the mic's start (the timeline draws up to it)
          L.live.wrote = this.liveAbs
        }
      }
    }
    return beat
  }

  // the lane bin for now: the clip's position, or the mic's rolling window
  laneBin() {
    const L = this.lanes
    if (this.source.kind === 'mic') {
      const t = performance.now() / 1000 - (this.liveStart || 0)
      this.liveAbs = Math.floor((t * L.bins) / LIVE_SECONDS)
      const bin = this.liveAbs % L.bins
      // clear ahead of the write head
      const ahead = (bin + 1) % L.bins
      for (const lane of [L.legibility, L.change, L.gamma, L.moved, ...L.plateG, ...L.plateLeg]) lane[ahead] = NaN
      L.heard[ahead] = 0
      L.live.pitch[ahead] = 0
      L.live.clarity[ahead] = 0
      L.live.env[ahead] = 0
      L.live.beat[ahead] = 0
      L.live.spec.fill(0, ahead * SONO_ROWS, (ahead + 1) * SONO_ROWS)
      return bin
    }
    if (this.source.kind === 'tape') return -1 // (the page keeps its own time)
    const c = this.clip
    const t = this.position()
    if (!c || t === null) return -1
    return Math.min(L.bins - 1, Math.floor((t / (c.x.length / c.fs)) * L.bins))
  }

  // --- the bow: the latent figure (engine/bow.js) --------------------------------------------------

  /** Bow the plates on note `at` of the bow's list (split plates take notes spread around it). */
  startBow(at = this.bowAt) {
    const L = this.loaded
    const list = this.bowList
    if (!L || !list.length) {
      this.bow = null
      return
    }
    this.bowAt = Math.max(0, Math.min(list.length - 1, at))
    const notes = this.notesAt(this.bowAt)
    const medium = mediumOf(this.design?.medium)
    const liquid = liquidOf(medium)
    if (liquid) {
      // a light bow that keeps drawing: a typical antinode's crest `over` times the threshold
      const per = L.plates.map((plate, p) => {
        const one = bowShapes(plate, notes[p].f, 1)
        const { g, fz } = this.liquidBow(plate, notes[p].f, one)
        return { shapes: scaleShapes(one, g), g, fz }
      })
      this.bow = { t: 0, f: notes.map((r) => r.f), shapes: per.map((x) => x.shapes), g: per.map((x) => x.g), faraday: per.map((x) => x.fz), keep: true, liquid: medium.liquid, taken: [], phase: 'drawing', version: ++this.bowVersion }
    } else {
      this.bow = { t: 0, f: notes.map((r) => r.f), shapes: L.plates.map((plate, p) => bowShapes(plate, notes[p].f)), taken: [], phase: 'drawing', version: ++this.bowVersion }
    }
    this.driven = false
    this.emit(true)
  }

  /** The notes the plates bow when the walk is at `at` (split plates take notes spread around it). */
  notesAt(at) {
    const L = this.loaded
    const list = this.bowList
    const n = L.plates.length
    const step = n > 1 ? Math.max(1, Math.round(list.length / (n + 2))) : 0
    return L.plates.map((_, p) => list[Math.max(0, Math.min(list.length - 1, at + Math.round((p - (n - 1) / 2) * step)))])
  }

  /** Under a liquid: the bow's level at f (a typical antinode's crest `over` times the threshold). */
  liquidBow(plate, f, one = bowShapes(plate, f, 1)) {
    const medium = mediumOf(this.design?.medium)
    const fz = faraday(liquidOf(medium), f)
    const g = Math.max(0.03, Math.min(12, (medium.bow.over * fz.gammaC) / Math.max(peakGamma(plate, one, 0.9), 1e-6)))
    return { g, fz }
  }

  /** Start moving the walk to note `at`: a glide or a blend over design.bowGlide seconds. */
  beginMove(at) {
    const b = this.bow
    const d = this.design
    const L = this.loaded
    const to = this.notesAt(at).map((r) => r.f)
    const move = { kind: d.bowMove, T: Math.max(0.3, d.bowGlide ?? 3), t: 0, at, from: b.f.slice(), to, now: b.f.slice(), ride: L.plates.map(() => 0), base: b.f.map((f, p) => traceAt(L.plates[p] ?? L.plates[0], f)) }
    if (b.keep) move.g = { from: b.g.slice(), to: L.plates.map((plate, p) => this.liquidBow(plate, to[p]).g) }
    if (move.kind === 'glide') move.path = L.plates.map((plate, p) => glidePath(plate, move.from[p] ?? move.from[0], to[p]))
    b.move = move
    b.phase = 'moving'
    this.emit(true)
  }

  /** Plate p's figure u of the way through the move (eased): the glide's note, or the two bows' blend. */
  moveShapes(p, u) {
    const b = this.bow
    const m = b.move
    const plate = this.loaded.plates[p] ?? this.loaded.plates[0]
    const e = u * u * (3 - 2 * u)
    const fa = m.from[p] ?? m.from[0]
    const fb = m.to[p] ?? m.to[0]
    const g = b.keep ? m.g.from[p] * (m.g.to[p] / m.g.from[p]) ** e : BOW.g
    if (b.keep) b.g[p] = g
    if (m.kind === 'blend') {
      m.now[p] = e < 0.5 ? fa : fb
      if (b.keep) b.faraday[p] = faraday(liquidOf(mediumOf(this.design?.medium)), fa * (fb / fa) ** e)
      return blendShapes(plate, fa, fb, blendWeight(e), g)
    }
    const f = m.path?.[p] ? glideAt(m.path[p], e) : fa * (fb / fa) ** e
    m.now[p] = f
    // the amp rides the level: how far under the resonance's own ringing the plate is here
    const tr = traceAt(plate, f)
    m.ride[p] = Math.max(m.ride[p], 10 * Math.log10(Math.max(m.base[p], 1e-30) / Math.max(tr, 1e-30)))
    if (b.keep) b.faraday[p] = faraday(liquidOf(mediumOf(this.design?.medium)), f)
    return bowShapes(plate, f, g)
  }

  /** The bow's resonances for this pattern (near its detail), where it starts, and its order. */
  bowSetup(d = this.design) {
    const L = this.loaded
    if (!L || !d) return
    const band = bowBand(d, mediumOf(d.medium).bow.lines)
    this.bowList = bowNotes(L.plates[0], L.res, band)
    this.bowAt = firstNote(L.plates[0], this.bowList, band)
    this.bowOrder = d.bowPath === 'leap' ? shuffledOrder(this.bowList.length, 7) : null
    this.bowDir = 1
    this.bowKey = bowKeyOf(d)
    this.sendRig() // Plate notes' ladder is the bow's list
  }

  /** Where the walk goes next: a neighbour (turning at the ends), or the next in its shuffle. */
  nextBow() {
    const n = this.bowList.length
    if (n < 2) return this.bowAt
    if (this.bowOrder) {
      const i = this.bowOrder.indexOf(this.bowAt)
      return this.bowOrder[(i + 1) % n]
    }
    let j = this.bowAt + this.bowDir
    if (j < 0 || j >= n) {
      this.bowDir = -this.bowDir
      j = this.bowAt + this.bowDir
    }
    return Math.max(0, Math.min(n - 1, j))
  }

  /** The next (+1) or previous (−1) resonance, while no sound has the plate. */
  stepBow(dir) {
    if (this.playing || !this.bowList.length) return
    this.startBow((this.bowAt + dir + this.bowList.length) % this.bowList.length)
  }

  advanceBow(dt) {
    const b = this.bow
    if (!b || this.driven) return
    const d = this.design
    const walking = d?.bow === 'walk' && this.bowList.length > 1
    if (b.move) {
      // between two resonances; once there, the bow rests on the new one
      b.move.t += dt
      if (!walking) b.move = null
      else if (b.move.t >= b.move.T) this.startBow(b.move.at)
      return
    }
    b.t += dt
    // walking: on to the next resonance (the salt keeps its place and flows to the new figure)
    const move = d?.bowMove === 'glide' || d?.bowMove === 'blend'
    if (walking && b.t >= Math.max(move ? 0 : 1, d.bowEvery ?? 5)) {
      if (move) this.beginMove(this.nextBow())
      else this.startBow(this.nextBow())
      return
    }
    const phase = !b.keep && b.t > BOW.drawS + BOW.fadeS ? 'holding' : 'drawing'
    if (phase !== b.phase) {
      b.phase = phase
      this.emit()
    }
  }

  /** "The plate hears: …" while the bow has it (null once a sound does). */
  bowWords() {
    const b = this.bow
    if (!b || this.driven) return null
    const hz = [...new Set(b.f.map((f) => `${Math.round(f).toLocaleString('en-US')} Hz`))].join(', ')
    const d = this.design
    if (d?.bow === 'walk' && this.bowList.length > 1) {
      const name = b.liquid === 'mercury' ? 'mercury' : 'water'
      const what = b.keep ? `drawn lightly (${num(b.g[0])} g): it ripples the ${name}, still along each figure’s nodal lines` : 'the salt flows from each figure into the next'
      const m = b.move
      if (m) {
        const span = `${hzOf(m.from)} to ${hzOf(m.to)}`
        if (m.kind === 'blend') return `two silent bows crossfading from ${span} over ${num(m.T)} s, ${b.keep ? what : 'each figure’s lines dissolving as the next one’s form'}`
        const ride = Math.max(...m.ride)
        return `a silent bow gliding from ${span} over ${num(m.T)} s${ride >= 1 ? `, the amp riding the level up to ${Math.round(ride)} dB between resonances` : ''}: ${b.keep ? what : 'the figure bends from one into the next'}`
      }
      const moving = d.bowMove === 'glide' || d.bowMove === 'blend'
      if (moving) {
        const how = d.bowMove === 'glide' ? `glides ${num(d.bowGlide)} s to the next` : `crossfades over ${num(d.bowGlide)} s into the next`
        const rest = d.bowEvery > 0 ? `it rests ${num(d.bowEvery)} s on each, then ${how}` : `it never rests: it ${how}`
        return `a silent bow walking the plate’s resonances (now ${hz}): ${rest}; ${what}`
      }
      return `a silent bow walking the plate’s resonances, a new one every ${num(Math.max(1, d.bowEvery))} s (now ${hz}): ${what}`
    }
    if (b.keep) {
      const name = b.liquid === 'mercury' ? 'mercury' : 'water'
      return `a silent bow at ${hz}, one of its resonances, drawn lightly (${num(b.g[0])} g): enough to ripple the ${name}, which lies still along the nodal lines`
    }
    return b.phase === 'drawing' ? `a silent bow at ${hz}, one of its resonances: the salt gathers into its figure` : `a silent bow at ${hz}, now too gentle to move the salt`
  }

  /** What plate p is driven at, Hz: the bow's note, or its modes weighted by how hard they ring. */
  driveHz(p) {
    const b = this.bow
    if (b && !this.driven) return b.move ? (b.move.now[p] ?? b.move.now[0]) : (b.f[p] ?? b.f[0])
    const L = this.loaded
    const snap = this.lastSnap?.plates?.[p]
    return L && snap ? snapHz(L.plates[p] ?? L.plates[0], snap) : 0
  }

  /** Under a liquid: bow again once a paused sound has rung down (a liquid keeps no figure). */
  resumeBow() {
    if (this.playing || this.bow || !this.loaded || this.loading || !this.bowList.length) return
    if (this.plateLive.some((p) => p.gamma > 1e-3)) return
    this.startBow()
  }

  resetPlates() {
    this.audio.resetPlates()
    this.prevCov = []
    this.driven = false
    this.emit()
  }
}

// a snapshot's covariance, normalised to unit trace, as a sparse map over mode indices
function normCov(p) {
  if (!p || !p.K) return null
  let tr = 0
  for (let i = 0; i < p.K; i++) tr += p.C[i * p.K + i]
  if (!(tr > 0)) return null
  return { K: p.K, idx: p.idx, C: p.C, tr }
}

// ‖Ĉ₁ − Ĉ₂‖_F / √2 over the union of their modes: 0 the same figure, 1 an unrelated one
function covDistance(a, b) {
  const where = new Map()
  for (let j = 0; j < b.K; j++) where.set(b.idx[j], j)
  let s = 0
  const seen = new Set()
  for (let i = 0; i < a.K; i++) {
    const bi = where.get(a.idx[i])
    for (let k = 0; k < a.K; k++) {
      const bk = where.get(a.idx[k])
      const va = a.C[i * a.K + k] / a.tr
      const vb = bi !== undefined && bk !== undefined ? b.C[bi * b.K + bk] / b.tr : 0
      s += (va - vb) ** 2
      if (bi !== undefined && bk !== undefined) seen.add(bi * b.K + bk)
    }
  }
  for (let i = 0; i < b.K; i++) {
    for (let k = 0; k < b.K; k++) {
      if (seen.has(i * b.K + k)) continue
      s += (b.C[i * b.K + k] / b.tr) ** 2
    }
  }
  return Math.min(1, Math.sqrt(s / 2))
}

// what the bow's resonances depend on (its timing is read live)
const bowKeyOf = (d) => JSON.stringify([d.bow, d.detail, d.bowPath, d.medium])

// a fixed shuffle of 0..n−1 (the same every time: a walk is reproducible)
function shuffledOrder(n, seed) {
  const out = Array.from({ length: n }, (_, i) => i)
  let a = seed >>> 0 || 1
  const r = () => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0
    return a / 4294967296
  }
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

// the plates' notes, Hz, for the honesty line (split plates may share one)
const hzOf = (fs) => [...new Set(fs.map((f) => `${Math.round(f).toLocaleString('en-US')} Hz`))].join(', ')

// a number for the honesty line: two significant figures
function num(x) {
  if (!(x > 0)) return '0'
  return x >= 10 ? String(Math.round(x)) : x >= 1 ? x.toFixed(1).replace(/\.0$/, '') : x.toPrecision(2)
}

export const session = new Session()
if (typeof window !== 'undefined') window.__rig = session
