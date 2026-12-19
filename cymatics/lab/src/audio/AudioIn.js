// Sound in, and what you can hear of it.
//
//   source (mic | file | test signal) → gain → tilt (low + high shelf) → compressor → the rig worklet
//                                    ↘ (raw, for Record)                              ↓
//   Hear: off | you (the source) | what the plate hears | the plate ringing  → speakers
//
// The AudioContext is made (or resumed) inside a click, as browsers require. The mic is opened raw:
// no echo cancellation, noise suppression or auto gain, which would all change what the plate gets.
// The mic never goes to the speakers ("you" is for files and test signals); the plate ringing
// warns to use headphones, since it would feed back.
import workletUrl from './rig-worklet.js?worker&url'
import { SIGNALS } from './signals.js'

export const HEAR = ['off', 'you', 'hears', 'ringing']

export class AudioIn {
  constructor() {
    this.ctx = null
    this.kind = null // 'mic' | 'file' | 'signal'
    this.source = null
    this.stream = null
    this.snapListeners = new Set()
    this.recChunks = null
    // what the speakers play: a file is heard as itself, the mic never (it would feed back). The
    // dock's Hear menu is gone (David, 2026-12-07: "a useless control"); setHear still takes
    // 'off' | 'hears' | 'ringing' for the checks
    this.hear = 'you'
    this.lastSnap = null
    // A page may have the plate hear a file late by the output's own delay (lateToPlate: the public
    // site), so the figure lands with the sound you hear: Bluetooth headphones run about 0.2 s behind
    // the graph. The sound you hear stays direct, and so does the mic (you hear the room, not it).
    // Off by default: the labs time their own pictures.
    this.lateToPlate = false
    this.lag = null
  }

  /**
   * Make the context and the graph, once, and start it. Call from a click or key handler, or once the
   * page has been touched (Chrome lets a context start after any gesture on the page).
   * resume: false makes them without starting the sound: opening the audio device holds the page for
   * about a third of a second, so a page can do that in a quiet moment (session.prepare()).
   * this.ctx is set only once the whole graph is made, so nothing sends to half a graph.
   */
  async ensure({ resume = true } = {}) {
    if (!this.making) {
      this.making = this.make()
      this.making.catch(() => (this.making = null)) // a later click may try again
    }
    await this.making
    if (resume && this.ctx.state !== 'running') await this.ctx.resume()
    return this.ctx
  }

  // the context and the graph (ensure() makes them once)
  async make() {
    const ctx = new AudioContext({ latencyHint: 'interactive' })
    await ctx.audioWorklet.addModule(workletUrl)
    this.rig = new AudioWorkletNode(ctx, 'cymatics-rig', {
      numberOfInputs: 2,
      numberOfOutputs: 1,
      outputChannelCount: [2],
      channelCount: 1,
      channelCountMode: 'explicit',
    })
    this.rig.port.onmessage = (e) => this.onMessage(e.data)
    this.rig.onprocessorerror = (e) => {
      this.workletError = String(e?.message || 'the rig’s audio processor stopped')
      console.error('rig worklet stopped', e)
    }
    this.inGain = new GainNode(ctx, { gain: 1 })
    this.low = new BiquadFilterNode(ctx, { type: 'lowshelf', frequency: 250, gain: 0 })
    this.high = new BiquadFilterNode(ctx, { type: 'highshelf', frequency: 2500, gain: 0 })
    this.comp = new DynamicsCompressorNode(ctx, { threshold: 0, knee: 0, ratio: 1, attack: 0.005, release: 0.15 })
    this.analyser = new AnalyserNode(ctx, { fftSize: 8192, smoothingTimeConstant: 0 })
    this.onsetAnalyser = new AnalyserNode(ctx, { fftSize: 1024, smoothingTimeConstant: 0 })
    this.inGain.connect(this.low).connect(this.high).connect(this.comp)
    this.comp.connect(this.rig, 0, 0)
    this.comp.connect(this.analyser)
    this.comp.connect(this.onsetAnalyser)
    this.rawTap = new GainNode(ctx, { gain: 1 })
    this.rawTap.connect(this.rig, 0, 1)
    // what you hear
    this.split = new ChannelSplitterNode(ctx, { numberOfOutputs: 2 })
    this.rig.connect(this.split)
    this.hearYou = new GainNode(ctx, { gain: 0 })
    this.hearPlate = new GainNode(ctx, { gain: 0 })
    this.hearRing = new GainNode(ctx, { gain: 0 })
    this.split.connect(this.hearPlate, 0)
    this.split.connect(this.hearRing, 1)
    this.hearsAnalyser = new AnalyserNode(ctx, { fftSize: 8192, smoothingTimeConstant: 0 })
    this.split.connect(this.hearsAnalyser, 0)
    for (const g of [this.hearYou, this.hearPlate, this.hearRing]) g.connect(ctx.destination)
    this.rawTap.connect(this.hearYou)
    this.ctx = ctx
  }

  get sampleRate() {
    return this.ctx?.sampleRate ?? 48000
  }

  onMessage(m) {
    this.messages = (this.messages || 0) + 1
    if (m.type === 'snap') {
      this.lastSnap = m
      for (const fn of this.snapListeners) fn(m)
    } else if (m.type === 'rec' && this.recChunks) {
      this.recChunks.push(m.data)
    }
  }

  /** Listen to the rig's snapshots (about 94 a second). Returns an unsubscribe function. */
  onSnap(fn) {
    this.snapListeners.add(fn)
    return () => this.snapListeners.delete(fn)
  }

  stopSource() {
    if (this.source) {
      try {
        this.source.stop?.()
      } catch {
        // already stopped
      }
      this.source.disconnect()
      this.source = null
    }
    if (this.stream) {
      for (const t of this.stream.getTracks()) t.stop()
      this.stream = null
    }
    this.kind = null
    this.clock = null
  }

  connectSource(node, kind) {
    this.stopSource()
    this.source = node
    this.kind = kind
    if (this.lateToPlate && kind !== 'mic') {
      if (!this.lag) {
        this.lag = new DelayNode(this.ctx, { maxDelayTime: 0.5 })
        this.lag.connect(this.inGain)
      }
      this.lag.delayTime.value = this.outputLag()
      node.connect(this.lag)
    } else node.connect(this.inGain)
    node.connect(this.rawTap)
    this.applyHear()
  }

  /** The output's delay, seconds (0–0.5; 0 where the browser doesn't say: Safari before 18.4). */
  outputLag() {
    const l = this.ctx?.outputLatency
    return Number.isFinite(l) ? Math.max(0, Math.min(0.5, l)) : 0
  }

  /** Follow the output's delay (it settles after the sound starts, and changes with the device). */
  refreshLag() {
    if (!this.lag || !this.ctx) return
    const want = this.outputLag()
    if (Math.abs(this.lag.delayTime.value - want) > 0.004) this.lag.delayTime.setTargetAtTime(want, this.ctx.currentTime, 0.08)
  }

  /** The microphone, raw. */
  async useMic() {
    await this.ensure()
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
    })
    const node = new MediaStreamAudioSourceNode(this.ctx, { mediaStream: stream })
    this.connectSource(node, 'mic')
    this.stream = stream
  }

  /**
   * An AudioBuffer (a decoded file, a recording or a test signal), looped (between loopStart and
   * loopEnd, seconds, if given), from offset. position() then says where in it we are.
   */
  async useBuffer(buffer, { loop = true, kind = 'file', offset = 0, loopStart = 0, loopEnd = 0 } = {}) {
    await this.ensure()
    const node = new AudioBufferSourceNode(this.ctx, { buffer, loop })
    if (loop && loopEnd > loopStart) {
      node.loopStart = loopStart
      node.loopEnd = loopEnd
    }
    this.connectSource(node, kind)
    const when = this.ctx.currentTime + 0.01
    node.start(when, offset)
    this.buffer = buffer
    this.clock = { when, offset, loop, loopStart: loop && loopEnd > loopStart ? loopStart : 0, loopEnd: loop && loopEnd > loopStart ? loopEnd : buffer.duration }
    return node
  }

  /** Where the playing buffer is, seconds into it (null if no buffer plays). */
  position() {
    const c = this.clock
    if (!c || !this.ctx || !this.buffer || (this.kind !== 'file' && this.kind !== 'signal' && this.kind !== 'clip')) return null
    let t = c.offset + Math.max(0, this.ctx.currentTime - c.when)
    if (c.loop && t >= c.loopEnd) {
      const len = c.loopEnd - c.loopStart
      t = c.loopStart + ((t - c.loopStart) % len)
    }
    return Math.min(t, this.buffer.duration)
  }

  async useFile(file) {
    await this.ensure()
    const buffer = await this.ctx.decodeAudioData(await file.arrayBuffer())
    return this.useBuffer(buffer, { kind: 'file' })
  }

  /** A synthesised test signal by name (signals.js). */
  async useSignal(name, opts) {
    await this.ensure()
    const sig = SIGNALS[name]
    const data = sig.make(this.ctx.sampleRate, opts)
    const buffer = new AudioBuffer({ length: data.length, sampleRate: this.ctx.sampleRate, numberOfChannels: 1 })
    buffer.copyToChannel(data, 0)
    return this.useBuffer(buffer, { kind: 'signal' })
  }

  /**
   * The plates the rig drives: [{ spec: bankSpec(plate), level: g at full scale, K, auto: target rms g or 0 }].
   * set: a number for this set of plates; the snapshots made on it carry it (m.set).
   */
  setPlates(plates, set = 0) {
    this.rig?.port.postMessage({ type: 'plates', plates, set })
  }

  /** Input unit: gain (dB), tilt (dB: + brightens), compressor (0 off .. 1 heavy), gate (dB). */
  setInput({ gainDb = 0, tiltDb = 0, compress = 0, gateDb = -70 } = {}) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.inGain.gain.setTargetAtTime(10 ** (gainDb / 20), t, 0.02)
    this.low.gain.setTargetAtTime(-tiltDb / 2, t, 0.02)
    this.high.gain.setTargetAtTime(tiltDb / 2, t, 0.02)
    this.comp.threshold.setTargetAtTime(-40 * compress, t, 0.02)
    this.comp.ratio.setTargetAtTime(1 + 11 * compress, t, 0.02)
    this.comp.knee.setTargetAtTime(12 * compress, t, 0.02)
    this.rig.port.postMessage({ type: 'rig', rig: { gateDb } })
  }

  /** The Pattern Rig's pitch and split units (rigChain.js), with the plate's resonances. */
  setRig(rig, { snapList, ladder } = {}) {
    this.rig?.port.postMessage({ type: 'rig', rig, snapList, ladder })
  }

  /** Drive levels per plate ([g at full scale] or [{ level, auto }]), without restarting them. */
  setLevels(levels) {
    this.rig?.port.postMessage({ type: 'levels', levels })
  }

  /** Silence every plate (their ringing stops at once). */
  resetPlates() {
    this.rig?.port.postMessage({ type: 'reset' })
  }

  /** What comes out of the speakers. */
  setHear(mode) {
    this.hear = mode
    this.applyHear()
  }

  applyHear() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const mic = this.kind === 'mic'
    this.hearYou.gain.setTargetAtTime(this.hear === 'you' && !mic ? 1 : 0, t, 0.02)
    this.hearPlate.gain.setTargetAtTime(this.hear === 'hears' && !mic ? 1 : 0, t, 0.02)
    this.hearRing.gain.setTargetAtTime(this.hear === 'ringing' ? 0.8 : 0, t, 0.02)
  }

  /** Record the raw source. stopRecording() resolves to a mono WAV Blob. */
  startRecording() {
    this.recChunks = []
    this.rig.port.postMessage({ type: 'record', on: true })
  }

  async stopRecording() {
    this.rig.port.postMessage({ type: 'record', on: false })
    await new Promise((r) => setTimeout(r, 120)) // the last block
    const chunks = this.recChunks ?? []
    this.recChunks = null
    let n = 0
    for (const c of chunks) n += c.length
    const pcm = new Float32Array(n)
    let o = 0
    for (const c of chunks) {
      pcm.set(c, o)
      o += c.length
    }
    return { pcm, blob: wavBlob(pcm, this.sampleRate) }
  }

  /** The input spectrum (dBFS per bin) from the 8192-point analyser. */
  spectrum(out) {
    if (!this.analyser) return null
    out ??= new Float32Array(this.analyser.frequencyBinCount)
    this.analyser.getFloatFrequencyData(out)
    return out
  }

  /** What the plates hear, after the rig (dBFS per bin, 8192 points). */
  spectrumHears(out) {
    if (!this.hearsAnalyser) return null
    out ??= new Float32Array(this.hearsAnalyser.frequencyBinCount)
    this.hearsAnalyser.getFloatFrequencyData(out)
    return out
  }

  /** The input's last 8192 samples (after the input chain), for live pitch. */
  waveform(out) {
    if (!this.analyser) return null
    out ??= new Float32Array(this.analyser.fftSize)
    this.analyser.getFloatTimeDomainData(out)
    return out
  }

  /** The onset analyser's magnitudes (linear, 512 bins), for live beats. */
  onsetFrame(out) {
    if (!this.onsetAnalyser) return null
    const n = this.onsetAnalyser.frequencyBinCount
    this.onsetDb ??= new Float32Array(n)
    out ??= new Float32Array(n)
    this.onsetAnalyser.getFloatFrequencyData(this.onsetDb)
    for (let i = 0; i < n; i++) out[i] = 10 ** (this.onsetDb[i] / 20)
    return out
  }

  async close() {
    this.stopSource()
    await this.ctx?.close()
    this.ctx = null
  }
}

/** 16-bit PCM mono WAV. */
export function wavBlob(pcm, sampleRate) {
  const buf = new ArrayBuffer(44 + pcm.length * 2)
  const v = new DataView(buf)
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  str(0, 'RIFF')
  v.setUint32(4, 36 + pcm.length * 2, true)
  str(8, 'WAVE')
  str(12, 'fmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true)
  v.setUint16(22, 1, true)
  v.setUint32(24, sampleRate, true)
  v.setUint32(28, sampleRate * 2, true)
  v.setUint16(32, 2, true)
  v.setUint16(34, 16, true)
  str(36, 'data')
  v.setUint32(40, pcm.length * 2, true)
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 32767, true)
  return new Blob([buf], { type: 'audio/wav' })
}
