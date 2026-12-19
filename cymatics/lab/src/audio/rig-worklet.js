// The rig on the audio thread: a thin wrapper round engine/rigChain.js.
//
// in 0: the input chain's output (gain, tilt EQ, compressor: native nodes before this one)
// in 1: the raw source, for Record
// out 0, channel 0: what the plates hear (after the rig)   channel 1: the plate ringing (pickup)
//
// Messages in:  { type: 'plates', plates: [{ spec, level, K }], set } spec from plate.js bankSpec();
//                                                                   set: which plates (snaps carry it)
//               { type: 'levels', levels: [g, …] }
//               { type: 'rig', rig, snapList, ladder }              see rigChain.js
//               { type: 'record', on }      { type: 'reset' }
// Messages out: { type: 'snap', frame, set, plates: [{ K, idx, C, w0, drive }], stats }   every HOP
//               samples (set: the plates it was made on; one still in flight from the last set is
//               the old plates' modes)
//               { type: 'rec', data: Float32Array }                                 while recording
import { RigChain } from '../engine/rigChain.js'

const HOP = 512
const REC_BLOCK = 2048 // 43 ms at 48 kHz: the Writer writes the mic's sound strip from these as they come

class RigProcessor extends AudioWorkletProcessor {
  constructor() {
    super()
    this.chain = new RigChain({ sampleRate, block: 128 })
    this.count = 0
    this.recording = false
    this.rec = new Float32Array(REC_BLOCK)
    this.recN = 0
    this.sig = new Float32Array(128)
    this.set = 0
    this.port.onmessage = (e) => this.onMessage(e.data)
  }

  onMessage(m) {
    if (m.type === 'plates') {
      this.chain.setPlates(m.plates)
      this.set = m.set ?? 0
    }
    else if (m.type === 'levels') this.chain.setLevels(m.levels)
    else if (m.type === 'rig') this.chain.configure(m)
    else if (m.type === 'reset') this.chain.reset()
    else if (m.type === 'record') {
      if (!m.on && this.recording) this.flushRec()
      this.recording = m.on
    }
  }

  flushRec() {
    if (!this.recN) return
    this.port.postMessage({ type: 'rec', data: this.rec.slice(0, this.recN) })
    this.recN = 0
  }

  process(inputs, outputs) {
    const n = 128
    const chain = inputs[0]
    const raw = inputs[1]
    const sig = this.sig
    sig.fill(0)
    if (chain && chain.length) {
      for (let c = 0; c < chain.length; c++) for (let i = 0; i < n; i++) sig[i] += chain[c][i] / chain.length
    }
    if (this.recording && raw && raw.length) {
      for (let i = 0; i < n; i++) {
        let v = 0
        for (let c = 0; c < raw.length; c++) v += raw[c][i] / raw.length
        this.rec[this.recN++] = v
        if (this.recN === REC_BLOCK) this.flushRec()
      }
    }
    this.chain.process(sig, n)
    const out = outputs[0]
    if (out && out.length) {
      out[0].set(this.chain.hears)
      if (out[1]) for (let i = 0; i < n; i++) out[1][i] = Math.tanh(this.chain.ring[i])
    }
    this.count += n
    if (this.count >= HOP) {
      this.count -= HOP
      const snap = this.chain.snapshot()
      const transfer = []
      for (const p of snap.plates) transfer.push(p.idx.buffer, p.C.buffer)
      this.port.postMessage({ type: 'snap', frame: currentFrame, set: this.set, ...snap }, transfer)
    }
    return true
  }
}

registerProcessor('cymatics-rig', RigProcessor)
