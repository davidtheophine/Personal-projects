// The Pattern Rig on the exploration-lab shell: how sound becomes a figure. Its aspects are the
// rig's units: the Look (how the sand is shown: salt, or one of David's looks from the Look Lab; it
// stays through presets and saved picks), Motion (what the plate does while no sound has it), then
// the sound's chain in signal order (Sound, Pitch, Split), the Plate, the Sand and the Camera. Every control has an
// explanation (explain.js); every folder's title says in a few words what it's set to, so the chain
// reads at a glance with the folders shut. Its thumbnails are each pattern's figure on the same
// moment of the clip (thumbs.js).
import { useSyncExternalStore } from 'react'
import { Cuts, Dial, Note, Pick, Range, Seg, nice } from '../explorer/dials.jsx'
import { RANGES, ROOMS } from '../audio/signals.js'
import { linesAt } from '../engine/bow.js'
import { MATERIALS } from '../engine/materials.js'
import { prefetchPlates } from '../engine/plates.js'
import { DRIVE_POINTS, LOOKS, PRESETS, TEMPLATES, crossovers, nameOf, normalize, plateSpecs } from './design.js'
import { EXPLAIN } from './explain.js'
import { RIG_LOOKS, lookDesign, rigLook } from './look.js'
import RigStage, { RigDock, Spectrum } from './RigStage.jsx'
import { SOURCES, session } from './session.js'
import { useThumb } from './thumbs.js'

const subscribe = (fn) => session.subscribe(fn)
const useSession = () => useSyncExternalStore(subscribe, () => session.version)
const signed = (v, unit) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}${unit}`
const hz = (v) => `${Math.round(v).toLocaleString('en-US')} Hz`
const num = (v) => Math.round(v).toLocaleString('en-US')
const hzRange = (lo, hi) => `${Math.round(lo).toLocaleString('en-US')}–${Math.round(hi).toLocaleString('en-US')} Hz`
const pct = (v) => `${Math.round(v * 100)}%`

// --- Look: how the sand is shown ------------------------------------------------------------------

const LOOK_OPTIONS = RIG_LOOKS.map((l) => [l.key, l.label, l.line])

function LookUnit({ design: d, update }) {
  return <Pick id="look" label="Look" value={d.look} options={LOOK_OPTIONS} onChange={(v) => update({ look: v })} />
}

// --- Motion: the silent bow, while no sound has the plate ----------------------------------------

function MotionUnit({ design: d, update }) {
  useSession()
  const list = session.bowList || []
  const fs = list.map((r) => r.f)
  const walking = d.bow === 'walk'
  const moving = walking && (d.bowMove === 'glide' || d.bowMove === 'blend')
  return (
    <>
      <Seg
        id="bow"
        label="Bow"
        value={d.bow}
        options={[
          ['hold', 'Hold'],
          ['walk', 'Walk'],
        ]}
        onChange={(v) => update({ bow: v })}
      />
      {walking ? (
        <>
          <Seg
            id="bowMove"
            label="Moves on"
            value={d.bowMove}
            options={[
              ['jump', 'Jump'],
              ['glide', 'Glide'],
              ['blend', 'Blend'],
            ]}
            onChange={(v) => update(v === 'jump' ? { bowMove: v, bowEvery: Math.max(1, d.bowEvery) } : { bowMove: v })}
          />
          {moving ? <Dial id="bowGlide" label="Change takes" value={d.bowGlide} min={0.3} max={30} log step={nice} format={(v) => `${v} s`} onChange={(v) => update({ bowGlide: v })} /> : null}
          <Dial id="bowEvery" label={moving ? 'Rests' : 'Each figure'} value={d.bowEvery} min={moving ? 0 : 1} max={20} step={0.5} format={(v) => (v > 0 ? `${v} s` : 'never')} onChange={(v) => update({ bowEvery: v })} />
          <Seg
            id="bowPath"
            label="Order"
            value={d.bowPath}
            options={[
              ['step', 'Up and down'],
              ['leap', 'Leaps'],
            ]}
            onChange={(v) => update({ bowPath: v })}
          />
        </>
      ) : null}
      <Dial id="detail" label="Detail" value={d.detail} min={2} max={16} step={0.5} mark={6} format={(v) => `${v} lines`} onChange={(v) => update({ detail: v })} />
      {fs.length ? (
        <Note>
          {walking ? 'Walks' : 'Holds one of'} <b>{fs.length}</b> resonance{fs.length > 1 ? 's' : ''} from {hzRange(Math.min(...fs), Math.max(...fs))}
          {session.playing ? ' once the sound stops.' : '.'}
          {d.drive === 'centre' && d.shape !== 'circle' ? ' Off-centre drives (Plate) give it many more figures.' : ''}
        </Note>
      ) : null}
    </>
  )
}

// --- Voice & room: the test sound's singer, and the room it's heard in ----------------------------

const VOWEL_OPTIONS = [
  ['phrase', 'Its own'],
  ['a', 'a'],
  ['e', 'e'],
  ['i', 'i'],
  ['o', 'o'],
  ['u', 'u'],
]
const VOWEL_TITLES = { phrase: 'The phrase’s own vowels: a o a e o u a', a: 'a, as in father', e: 'e, as in say', i: 'i, as in see', o: 'o, as in saw', u: 'u, as in moon' }

function VoiceUnit({ design: d, update }) {
  useSession()
  const kind = session.source.kind
  const yours = kind === 'mic' || kind === 'file' || (kind === 'clip' && session.clip?.label !== 'Voice')
  const singing = !yours && (kind !== 'signal' || session.source.name === 'voice')
  const R = RANGES[d.voiceRange]
  const lo = 220 * 2 ** (R.semis / 12)
  const hi = 329.63 * 2 ** (R.semis / 12)
  const testing = kind === 'signal' && session.playing ? session.source.name : null
  return (
    <>
      <Seg id="testSound" label="Play" value={testing} options={SOURCES} onChange={(v) => session.play('signal', v)} />
      {yours ? <Note>{kind === 'mic' ? 'On the mic it’s your own voice and your own room.' : 'This is a recording or a file: its voice and its room are its own.'} These shape the test sounds (Voice, and the room under every one).</Note> : null}
      <Seg
        id="voiceRange"
        label="Singer"
        value={d.voiceRange}
        options={Object.entries(RANGES).map(([k, r]) => [k, r.label])}
        onChange={(v) => update({ voiceRange: v })}
      />
      <Seg id="vowel" label="Vowel" value={d.vowel} options={VOWEL_OPTIONS} titles={VOWEL_TITLES} onChange={(v) => update({ vowel: v })} />
      <Dial id="breath" label="Breath" value={d.breath} min={0} max={1} step={0.05} mark={0.15} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => update({ breath: v })} />
      <Dial id="vibrato" label="Vibrato" value={d.vibrato} min={0} max={150} step={5} mark={35} format={(v) => (v > 0 ? `±${v}¢` : 'none')} onChange={(v) => update({ vibrato: v })} />
      <Dial id="press" label="Press" value={d.press} min={0} max={1} step={0.05} mark={0.6} format={(v) => (v < 0.3 ? 'soft' : v > 0.8 ? 'pressed' : `${Math.round(v * 100)}%`)} onChange={(v) => update({ press: v })} />
      <Pick id="room" label="Room" value={d.room} options={Object.entries(ROOMS).map(([k, r]) => [k, r.label, r.note])} onChange={(v) => update({ room: v })} />
      {d.room !== 'quiet' ? <Dial id="roomDb" label="Room level" value={d.roomDb} min={-48} max={-3} step={1} mark={-24} format={(v) => `${Math.abs(v)} dB under`} onChange={(v) => update({ roomDb: v })} /> : null}
      {singing || d.room !== 'quiet' ? (
        <Note>
          {singing ? `Sings ${hzRange(lo, hi)}; its harmonics, that far apart, reach 7 kHz. ` : ''}
          {d.room !== 'quiet' ? 'The room is under every test sound, silences too: the Gate (Sound) can cut it there.' : ''}
        </Note>
      ) : null}
    </>
  )
}

// --- Sound: how hard the sound shakes the plate --------------------------------------------------

function SoundUnit({ design: d, update }) {
  useSession()
  const mic = session.source.kind === 'mic'
  return (
    <>
      <Seg
        id="levelMode"
        label="Amp"
        value={d.levelMode}
        options={[
          ['fixed', 'Fixed'],
          ['auto', 'Auto'],
        ]}
        onChange={(v) => update({ levelMode: v })}
      />
      {d.levelMode === 'auto' ? (
        <Dial id="target" label="Shake at" value={d.target} min={1} max={12} step={0.5} mark={4} format={(v) => `${v} g`} onChange={(v) => update({ target: v })} />
      ) : (
        <Dial id="level" label="Shake" value={d.level} min={0.5} max={30} log step={(v) => (v < 10 ? Math.round(v * 2) / 2 : Math.round(v))} format={(v) => `${v} g`} onChange={(v) => update({ level: v })} />
      )}
      <Dial id="gainDb" label="Input" value={d.gainDb} min={-24} max={24} step={1} mark={0} format={(v) => signed(v, ' dB')} onChange={(v) => update({ gainDb: v })} />
      <Dial id="compress" label="Even out" value={d.compress} min={0} max={1} step={0.05} format={(v) => (v < 0.05 ? 'off' : pct(v))} onChange={(v) => update({ compress: v })} />
      <Dial id="tiltDb" label="Tone" value={d.tiltDb} min={-12} max={12} step={1} mark={0} format={(v) => (v > 0 ? `treble +${v} dB` : v < 0 ? `bass +${-v} dB` : 'flat')} onChange={(v) => update({ tiltDb: v })} />
      {mic || d.room !== 'quiet' ? (
        <>
          <Dial id="gateDb" label="Silence below" value={d.gateDb} min={-90} max={-30} step={1} format={(v) => `−${Math.abs(v)} dB`} onChange={(v) => update({ gateDb: v })} />
          <GateNow />
        </>
      ) : null}
    </>
  )
}

// how loud the sound is now, as the gate hears it (after Input, Even out and Tone), and whether it's
// let through: a sound's rms over the last snapshot, in dB below full scale
function GateNow() {
  const s = session.stats || {}
  if (!session.playing || !(s.input >= 0)) return null
  const db = s.input > 1e-5 ? Math.round(20 * Math.log10(s.input)) : null
  return (
    <Note>
      {db == null ? (
        'Silent now.'
      ) : (
        <>
          Your sound now: <b>{signed(db, ' dB')}</b>, {s.gate > 0.5 ? 'heard' : 'counted as silence'}.
        </>
      )}
    </Note>
  )
}

// --- Pitch: which notes reach the plate ------------------------------------------------------------

const PITCHES = [
  ['bench', 'Straight', 'Your sound as it is. Most notes miss the plate’s resonances, so mostly faint blends.'],
  ['snap', 'Snap to the plate', 'Each partial moves to the nearest resonance if it’s close enough: a clean figure per note.'],
  ['fold', 'Fold octaves', 'Notes fold an octave at a time into the band where the plate draws clearly.'],
  ['foldSnap', 'Fold, then snap', 'Into the clear band, then onto the nearest resonance.'],
  ['notes', 'Plate notes', 'Your melody replayed on the plate’s own resonances, low to high: every note a clean figure.'],
]

function PitchUnit({ design: d, update }) {
  const snap = d.pitch === 'snap' || d.pitch === 'foldSnap'
  const fold = d.pitch === 'fold' || d.pitch === 'foldSnap'
  return (
    <>
      <Spectrum />
      <Pick id="pitch" label="Pitch" value={d.pitch} options={PITCHES} onChange={(v) => update(fitCuts(d, { pitch: v }))} />
      {snap ? (
        <>
          <Dial id="window" label="Snap within" value={d.window} min={10} max={600} step={10} format={(v) => `±${v}¢`} onChange={(v) => update({ window: v })} />
          <Seg
            id="outside"
            label="Beyond it"
            value={d.outside}
            options={[
              ['keep', 'Keep'],
              ['drop', 'Drop'],
            ]}
            onChange={(v) => update({ outside: v })}
          />
        </>
      ) : null}
      {snap || fold ? (
        <Seg
          id="pick"
          label="Each plate"
          value={d.pick ?? 'all'}
          options={[
            ['all', 'All it hears'],
            ['loudest', 'Its loudest'],
          ]}
          onChange={(v) => update({ pick: v })}
        />
      ) : null}
      {fold ? <Range id="foldBand" label="Fold into" lo={d.foldLo} hi={d.foldHi} min={80} max={4800} log gap={2} step={nice} format={hzRange} onChange={([lo, hi]) => update(fitCuts(d, { foldLo: lo, foldHi: hi }))} /> : null}
      {d.pitch === 'notes' ? <Range id="notesRange" label="Your voice" lo={d.notesLo} hi={d.notesHi} min={60} max={1600} log gap={1.5} step={nice} format={hzRange} onChange={([lo, hi]) => update({ notesLo: lo, notesHi: hi })} /> : null}
      {d.pitch === 'notes' ? <Dial id="noteHoldS" label="Hold each" value={d.noteHoldS} min={0} max={6} step={0.25} mark={0} format={(v) => (v > 0 ? `${nice(v)} s` : 'every note')} onChange={(v) => update({ noteHoldS: v })} /> : null}
      {d.pitch !== 'bench' ? <Dial id="glideMs" label="Glide" value={d.glideMs} min={0} max={4000} step={(v) => (v < 100 ? Math.round(v / 10) * 10 : nice(v))} mark={0} format={(v) => (v > 0 ? (v < 1000 ? `${v} ms` : `${nice(v / 1000)} s`) : 'at once')} onChange={(v) => update({ glideMs: v })} /> : null}
    </>
  )
}

// --- Split: one plate, or several in one photo -------------------------------------------------------

// what each plate hears, low to high, between the crossover's cuts; after Fold, only inside its band
function hears(cuts, band) {
  const n = cuts.length + 1
  const edges = [band ? band[0] : 0, ...cuts, band ? band[1] : Infinity]
  const part = (p) => {
    const lo = Math.max(edges[p], edges[0])
    const hi = Math.min(edges[p + 1], edges[n])
    if (!(hi > lo * 1.001)) return null
    if (lo === 0) return `below ${hz(hi)}`
    if (hi === Infinity) return `above ${hz(lo)}`
    return `from ${num(lo)} to ${hz(hi)}`
  }
  const parts = Array.from({ length: n }, (_, p) => part(p))
  return (
    <>
      {parts.map((b, p) => (
        <span key={p}>
          {p ? ', plate ' : 'Plate '}
          {p + 1} {p ? '' : 'hears '}
          <b>{b ?? 'nothing'}</b>
          {p === n - 1 ? '.' : ''}
        </span>
      ))}
      {parts.includes(null) ? ' Drag the cuts apart so every plate hears something.' : ''}
    </>
  )
}

// the cuts a plate needs at least between them (and from the ends of what they hear): a whole tone
const CUT_GAP = 1.12
const folds = (d) => d.pitch === 'fold' || d.pitch === 'foldSnap'

// the settings for a row of cuts (engine/crossover.js): one cut moves the middle of the outer pair,
// keeping their spread; three set the outer pair and the middle cut
function cutsPatch(d, c) {
  if (c.length === 1) {
    const r = Math.sqrt(Math.max(1.5, d.xoverHi / d.xoverLo))
    return { xoverLo: c[0] / r, xoverHi: c[0] * r }
  }
  if (c.length === 2) return { xoverLo: c[0], xoverHi: c[1] }
  return { xoverLo: c[0], xoverMid: c[1], xoverHi: c[2] }
}

// a new number of plates, split, pitch or fold band: the same cuts, unless one of the plates would
// hear nothing; then cuts spread evenly over what the plates hear (the fold band, or round the old middle)
function fitCuts(d, patch) {
  const next = { ...d, ...patch }
  const cuts = next.split === 'band' ? crossovers(next) : []
  if (!cuts.length) return patch
  const [a, b] = folds(next) ? [next.foldLo, next.foldHi] : [0, Infinity]
  const edges = [a, ...cuts, b]
  if (edges.every((e, i) => !i || e >= edges[i - 1] * CUT_GAP)) return patch
  const mid = Math.sqrt(next.xoverLo * next.xoverHi)
  const [lo, hi] = folds(next) ? [a, b] : [Math.max(80, mid / 3), Math.min(5000, mid * 3)]
  const n = cuts.length + 1
  const even = Array.from({ length: n - 1 }, (_, i) => nice(lo * (hi / lo) ** ((i + 1) / n)))
  return { ...patch, ...cutsPatch(next, even) }
}

function SplitUnit({ design: d, update }) {
  const on = d.split !== 'none'
  const notes = d.pitch === 'notes' // each plate rings a resonance of its own: nothing to split by
  const cuts = on && d.split === 'band' && !notes ? crossovers(d) : []
  return (
    <>
      <Seg
        id="split"
        value={d.split}
        options={[
          ['none', 'One plate'],
          ['band', 'By band'],
          ['note', 'By note'],
        ]}
        onChange={(v) => update(fitCuts(d, { split: v, plates: v === 'none' ? 1 : Math.max(2, d.plates) }))}
      />
      {on ? (
        <Seg
          id="plates"
          label="How many"
          value={d.plates}
          options={[
            [2, '2'],
            [3, '3'],
            [4, '4'],
          ]}
          onChange={(v) => update(fitCuts(d, { plates: v }))}
        />
      ) : null}
      {on && notes ? <Note>With Plate notes (Pitch) each plate rings a resonance of its own, so By band and By note look the same.</Note> : null}
      {cuts.length ? (
        // the row spans what the plates can hear: after Fold, the fold band; otherwise the voice's range
        <Cuts id="xover" label="Split at" cuts={cuts} min={folds(d) ? d.foldLo : 80} max={folds(d) ? d.foldHi : 5000} log gap={CUT_GAP} step={nice} format={hz} onChange={(c) => update(cutsPatch(d, c))} />
      ) : null}
      {cuts.length ? <Note>{hears(cuts, folds(d) ? [d.foldLo, d.foldHi] : null)}</Note> : null}
      {on ? (
        <Seg
          id="plateView"
          label="Shown"
          value={d.plateView ?? 'one'}
          options={[
            ['one', 'One exposure'],
            ['side', 'Side by side'],
          ]}
          onChange={(v) => update({ plateView: v })}
        />
      ) : null}
    </>
  )
}

// --- Plate: the plate itself ---------------------------------------------------------------------------

const MATERIAL_NOTES = {
  steel: 'The classroom plate: crisp figures, far apart in pitch.',
  brass: 'Heavier and softer: figures closer together, a warm ring.',
  aluminium: 'Light and stiff: like steel, a little sparser.',
  glass: 'Stiff and light, rings less long: softer figures.',
}
const DRIVE_NOTES = {
  centre: 'Only the symmetric figures, about one in eight: mandalas.',
  off: 'Most of the plate’s figures, asymmetric and flowing.',
  diagonal: 'On a diagonal: figures mirrored across it.',
  edge: 'Near the edge, as a bow would: long, combed lines.',
}
const DRIVERS = [
  ['shaker', 'A shaker', 'Holds the drive point to the signal: the plate pivots on it.'],
  ['driver', 'A wave driver', 'A speaker coil with its own mass and spring.'],
  ['force', 'A force', 'Pushes at the point without holding it.'],
]

function PlateUnit({ design: d, update }) {
  useSession()
  const textbook = d.model === 'textbook'
  const own = MATERIALS[d.material]?.Q ?? 500
  const L = session.loaded
  const here = L && L.key?.startsWith(JSON.stringify(plateSpecs(d)[0]))
  let readout = null
  if (here && !textbook) {
    const plate = L.plates[0]
    const fs = L.res.map((r) => r.f).filter((f) => f >= 200 && f <= 3000)
    const spacing = fs.length > 1 ? (fs.at(-1) - fs[0]) / (fs.length - 1) : null
    readout = (
      <Note>
        {spacing ? (
          <>
            A figure every <b>{hz(spacing)}</b> or so;{' '}
          </>
        ) : null}
        a note at 440 Hz draws about <b>{Math.max(1, Math.round(linesAt(plate, 440) * 2) / 2)}</b> lines across it.
      </Note>
    )
  }
  return (
    <>
      <Seg
        id="model"
        label="Model"
        value={d.model}
        options={[
          ['real', 'The real plate'],
          ['textbook', 'Textbook'],
        ]}
        onChange={(v) => update({ model: v })}
      />
      {!textbook ? (
        <Seg
          id="shape"
          label="Shape"
          value={d.shape === 'circle' ? 'circle' : 'square'}
          options={[
            ['square', 'Square'],
            ['circle', 'Disc'],
          ]}
          onChange={(v) => update({ shape: v })}
        />
      ) : null}
      <Pick id="material" label="Material" value={d.material} options={Object.entries(MATERIALS).map(([k, m]) => [k, m.label, MATERIAL_NOTES[k]])} onChange={(v) => update({ material: v })} />
      <Dial id="sizeCm" label={d.shape === 'circle' && !textbook ? 'Diameter' : 'Size'} value={d.sizeCm} min={10} max={60} step={1} format={(v) => `${v} cm`} onChange={(v) => update({ sizeCm: v })} />
      <Dial id="thicknessMm" label="Thickness" value={d.thicknessMm} min={0.4} max={3} step={0.1} format={(v) => `${v.toFixed(1)} mm`} onChange={(v) => update({ thicknessMm: v })} />
      <Dial id="q" label="Ring" value={d.q || own} min={30} max={2000} log step={nice} mark={own} format={(v) => (v === own ? `Q ${v}, its own` : `Q ${v}`)} onChange={(v) => update({ q: v === own ? 0 : v })} />
      <Pick id="drive" label="Driven at" value={d.drive} options={Object.entries(DRIVE_POINTS).map(([k, p]) => [k, p.label, DRIVE_NOTES[k]])} onChange={(v) => update({ drive: v })} />
      <Pick id="driver" label="Driven by" value={d.driver} options={DRIVERS} onChange={(v) => update({ driver: v })} />
      {readout}
      {textbook ? <Note tone="bent">The textbook cos·cos formula most web toys use: a drum skin, not a plate. Here to compare.</Note> : null}
    </>
  )
}

// --- Sand: what's on the plate ---------------------------------------------------------------------------

function SandUnit({ design: d, update }) {
  const grains = d.medium === 'sand' ? 'sand' : 'salt'
  return (
    <>
      <Seg
        id="medium"
        label="Grains"
        value={grains}
        options={[
          ['salt', 'Salt'],
          ['sand', 'Sand'],
        ]}
        onChange={(v) => update({ medium: v })}
      />
      <Dial id="threshold" label="Hops above" value={d.threshold} min={0.5} max={2} step={0.05} mark={1} format={(v) => `${v.toFixed(2)} g`} onChange={(v) => update({ threshold: v })} />
      <Dial id="hop" label="Bounce" value={d.hop} min={0.02} max={0.2} step={0.01} mark={0.09} format={(v) => `${Math.round((v / 0.09) * 100)}% of salt’s`} onChange={(v) => update({ hop: v })} />
      <Dial id="drift" label="Pull" value={d.drift} min={0} max={0.3} step={0.01} mark={0.1} format={(v) => `${Math.round((v / 0.1) * 100)}% of salt’s`} onChange={(v) => update({ drift: v })} />
      <Dial id="repose" label="Pile angle" value={d.repose} min={20} max={45} step={1} mark={32} format={(v) => `${v}°`} onChange={(v) => update({ repose: v })} />
      <Dial id="powder" label="Powder" value={d.powder} min={0} max={0.5} step={0.05} format={(v) => (v ? pct(v) : 'none')} onChange={(v) => update({ powder: v })} />
      <Dial id="beatThrow" label="Taps on beats" value={d.beatThrow} min={0} max={0.5} step={0.05} format={(v) => (v ? pct(v) : 'none')} onChange={(v) => update({ beatThrow: v })} />
    </>
  )
}

// --- Camera ---------------------------------------------------------------------------------------------------

function CameraUnit({ design: d, update }) {
  const look = lookDesign(d.look) // a look has its own dimmer, and no noise cap
  return (
    <>
      <Seg
        id="shutter"
        label="Shutter"
        value={d.shutter}
        options={[
          ['live', 'Live'],
          ['beat', 'Per beat'],
          ['long', 'Long'],
        ]}
        onChange={(v) => update({ shutter: v })}
      />
      {d.shutter === 'long' ? <Dial id="exposureS" label="Exposure" value={d.exposureS} min={1} max={30} step={1} format={(v) => `${v} s`} onChange={(v) => update({ exposureS: v })} /> : null}
      <Dial id="ev" label="Brightness" value={d.ev} min={-2} max={2} step={0.25} mark={0} format={(v) => (v ? `${v > 0 ? '+' : '−'}${Math.abs(v)} EV` : '0 EV')} onChange={(v) => update({ ev: v })} />
      <Dial id="speed" label="Sand speed" value={d.speed} min={1} max={8} step={0.5} mark={1} format={(v) => (v === 1 ? 'real' : `${v}×`)} onChange={(v) => update({ speed: v })} />
      {d.speed !== 1 ? <Note tone="bent">Salt that settles {d.speed}× faster than real: this one bends the physics.</Note> : null}
      {look ? (
        <Note>
          Noise cap and Moving salt are for Salt. In {rigLook(d.look).label}, hopping salt shows at {pct(look.moving)}.
        </Note>
      ) : (
        <>
          <Dial id="clarity" label="Noise cap" value={d.clarity} min={0} max={1} step={0.05} mark={0} format={(v) => (v > 0 ? `${Math.round(v * 100)}` : 'off')} onChange={(v) => update({ clarity: v })} />
          {d.clarity > 0 ? <Note tone="bent">Salt that hasn’t gathered into a line fades from the photo: this one bends the picture.</Note> : null}
          <Dial id="moveLight" label="Moving salt" value={d.moveLight ?? 1} min={0.1} max={1} step={0.05} mark={1} format={(v) => (v >= 0.995 ? 'full' : pct(v))} onChange={(v) => update({ moveLight: v })} />
          {(d.moveLight ?? 1) < 1 ? <Note tone="bent">Salt that’s hopping shines at {pct(d.moveLight)} of the settled salt’s brightness: this one bends the picture.</Note> : null}
        </>
      )}
    </>
  )
}

// --- the folders' titles: a few words each, so the chain reads with them shut ---------------------------------

const PITCH_WORDS = { bench: 'straight', snap: 'snap', fold: 'fold', foldSnap: 'fold, snap', notes: 'plate notes' }
const summaries = {
  look: (d) => rigLook(d.look).label,
  voice: (d) => [RANGES[d.voiceRange]?.label.toLowerCase(), d.vowel === 'phrase' ? 'its vowels' : `on “${d.vowel}”`, d.breath >= 0.4 ? 'breathy' : null, d.room !== 'quiet' ? `${ROOMS[d.room].label.toLowerCase()} room` : null].filter(Boolean).join(' · '),
  motion: (d) => {
    if (d.bow !== 'walk') return `holds one · ${d.detail} lines`
    if (d.bowMove === 'jump') return `jumps every ${d.bowEvery} s · ${d.detail} lines`
    return `${d.bowMove === 'blend' ? 'blends' : 'glides'} ${nice(d.bowGlide)} s${d.bowEvery > 0 ? `, rests ${d.bowEvery}` : ''} · ${d.detail} lines`
  },
  input: (d) => [d.levelMode === 'auto' ? `auto ${d.target} g` : `fixed ${d.level} g`, d.compress >= 0.05 ? 'evened' : null, d.tiltDb ? (d.tiltDb > 0 ? 'treble' : 'bass') : null].filter(Boolean).join(' · '),
  pitch: (d) => (d.pitch === 'snap' || d.pitch === 'foldSnap' ? `${PITCH_WORDS[d.pitch]} ±${d.window}¢` : PITCH_WORDS[d.pitch]) + (d.pick === 'loudest' && (d.pitch === 'snap' || d.pitch === 'fold' || d.pitch === 'foldSnap') ? ' · loudest' : ''),
  split: (d) => (d.split === 'none' ? 'one plate' : d.pitch === 'notes' ? `${d.plates} plates` : `${d.plates} by ${d.split}`),
  plate: (d) => `${(MATERIALS[d.material]?.label ?? d.material).toLowerCase()} ${d.sizeCm} cm${d.shape === 'circle' && d.model !== 'textbook' ? ' disc' : ''} · ${DRIVE_POINTS[d.drive]?.label.toLowerCase() ?? d.drive}${d.model === 'textbook' ? ' · textbook' : ''}`,
  sand: (d) => [d.medium === 'sand' ? 'sand' : 'salt', `${d.threshold} g`, d.powder > 0 ? 'powder' : null, d.beatThrow > 0 ? 'beats' : null].filter(Boolean).join(' · '),
  camera: (d) => {
    const salt = !lookDesign(d.look) // the noise cap and Moving salt are the salt picture's
    return ({ live: 'live', beat: 'per beat', long: `long, ${d.exposureS} s` })[d.shutter] + (d.speed !== 1 ? ` · ${d.speed}× sand` : '') + (salt && d.clarity > 0 ? ` · noise cap ${Math.round(d.clarity * 100)}` : '') + (salt && (d.moveLight ?? 1) < 1 ? ` · moving ${pct(d.moveLight)}` : '')
  },
}

function Thumb({ design }) {
  const url = useThumb(design)
  return url ? <img src={url} width={88} height={88} alt="" draggable={false} /> : <div className="x-thumb-wait rig-thumb-wait" />
}

const PREFETCH = TEMPLATES.map((t) => plateSpecs(t.design)[0])

// The test sounds' singer and room. Off the controls (David, 2026-12-07, once he knew it shapes only
// the built-in test voice, never the mic or a file: "we can remove that"). The unit stays in code for
// the checks and the hidden thumbnail voice; put VOICE_ASPECT back in `aspects` to show it again.
// eslint-disable-next-line no-unused-vars
const VOICE_ASPECT = { key: 'voice', label: 'Voice & room', fields: ['voiceRange', 'vowel', 'breath', 'vibrato', 'press', 'room', 'roomDb'], summary: summaries.voice, keep: true, lock: false, vary: false, open: false, render: (p) => <VoiceUnit {...p} /> }

export default {
  name: 'Pattern Rig',
  noun: 'pattern',
  siblings: [
    ['rig.html', 'Patterns'],
    ['index.html', 'Looks'],
    ['wall.html', 'Wall'],
    ['gallery.html', 'Gallery'],
    ['writer.html', 'Writer'],
  ],
  siblingLabel: 'Patterns',
  fullBleed: true,
  // no row of suggestions (David, 2026-12-06: "not useful"); a batch Claude writes to the inbox
  // still shows there, "from Claude"
  suggestions: false,
  dockLabel: 'Timeline',
  briefHint: 'The figures you see, how they move, how they feel',
  explain: EXPLAIN,
  // five whole three-plate patterns to compare against, at the top of the controls (design.js)
  presets: PRESETS,
  aspects: [
    // how the sand is shown: kept through presets, templates and saved picks (each is a figure; the
    // look is how you're watching it), never varied
    { key: 'look', label: 'Look', fields: ['look'], summary: summaries.look, keep: true, lock: false, vary: false, render: (p) => <LookUnit {...p} /> },
    { key: 'motion', label: 'Motion', fields: ['bow', 'bowMove', 'bowGlide', 'bowEvery', 'detail', 'bowPath'], summary: summaries.motion, render: (p) => <MotionUnit {...p} /> },
    { key: 'input', label: 'Sound', fields: ['gainDb', 'tiltDb', 'compress', 'gateDb', 'levelMode', 'level', 'target'], summary: summaries.input, render: (p) => <SoundUnit {...p} /> },
    { key: 'pitch', label: 'Pitch', fields: ['pitch', 'window', 'outside', 'pick', 'foldLo', 'foldHi', 'notesLo', 'notesHi', 'noteHoldS', 'glideMs'], summary: summaries.pitch, open: false, render: (p) => <PitchUnit {...p} /> },
    { key: 'split', label: 'Split', fields: ['split', 'plates', 'xoverLo', 'xoverHi', 'xoverMid', 'plateView'], summary: summaries.split, open: false, render: (p) => <SplitUnit {...p} /> },
    { key: 'plate', label: 'Plate', fields: ['model', 'shape', 'material', 'sizeCm', 'thicknessMm', 'q', 'drive', 'driver'], summary: summaries.plate, render: (p) => <PlateUnit {...p} /> },
    { key: 'sand', label: 'Sand', fields: ['medium', 'threshold', 'hop', 'drift', 'repose', 'powder', 'beatThrow'], summary: summaries.sand, open: false, render: (p) => <SandUnit {...p} /> },
    { key: 'camera', label: 'Camera', fields: ['shutter', 'exposureS', 'ev', 'speed', 'clarity', 'moveLight'], summary: summaries.camera, open: false, render: (p) => <CameraUnit {...p} /> },
  ],
  templates: () => TEMPLATES,
  templateKeyOf: (d) => d.kind,
  looks: LOOKS,
  normalize,
  nameOf,
  Thumb,
  Stage: RigStage,
  Dock: RigDock,
  views: [
    ['sand', 'Sand'],
    ['both', 'Both'],
    ['schematic', 'Schematic'],
  ],
  ready: () => {
    prefetchPlates(PREFETCH)
    return Promise.resolve()
  },
}
