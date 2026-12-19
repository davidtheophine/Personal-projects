// The adapter: everything the lab needs to know about the asset it explores. A new lab writes its
// own (copy this file's shape); nothing in ../lab or ../explorer changes. This one is the demo, a
// ticket stub (./Ticket.jsx). The guide: the exploration-lab skill's reference/adapter.md.
import './fonts.css'
import { FACES, FONTS, Ticket } from './Ticket.jsx'

// --- the inks and papers, by name (the swatches, and the names in nameOf) ---
const PAPERS = { Cream: '#F2E8D5', Bone: '#F7F3EA', Pink: '#F4D9D7', Mint: '#D9EBDD', Sky: '#D8E4EF', Lilac: '#E4DDF0', Newsprint: '#ECEAE4', Sage: '#E6EDE1', White: '#FFFFFF' }
const INKS = { Navy: '#1F2A5A', Black: '#1A1A1A', Oxblood: '#6E1F2A', Forest: '#1F4D3A', Ultramarine: '#2B3FA0', Plum: '#3B2A63', Teal: '#11706E', Red: '#C2272D', Wine: '#7A1F3D', Graphite: '#2E3135' }
const nameOfHex = (table, hex) => (Object.entries(table).find(([, h]) => h.toLowerCase() === String(hex || '').toLowerCase()) || ['Custom'])[0]

// --- the kinds: one template each, with words of its own (a different place each, so a set never
// reads as one sender) ---
const KINDS = {
  cinema: { label: 'Cinema', words: { title: 'The Lighthouse', subtitle: 'Paradise Theatre · Toronto', date: 'Fri 12 Dec', time: '9:40 PM', seat: 'Row F · 12', price: '$14.00', serial: '004217' } },
  concert: { label: 'Concert', words: { title: 'Hollow Coves', subtitle: 'The Commodore Ballroom · Vancouver', date: 'Sat 20 Dec', time: 'Doors 7 PM', seat: 'Floor · GA', price: '$48.50', serial: '118302' } },
  train: { label: 'Train', words: { title: 'Montréal', subtitle: 'Québec', date: 'Sun 14 Dec', time: '08:15 → 11:32', seat: 'Coach 4 · Seat 23A', price: '$62.00', serial: '7Q2K19' } },
  raffle: { label: 'Raffle', words: { title: 'Winter Fair', subtitle: 'St. Mary’s Hall · Halifax', date: 'Sun 21 Dec', time: 'Draw at 4 PM', seat: '', price: '$2', serial: '0427' } },
}
// other words for the Sheet view (the same look across real-looking content)
const SAMPLES = {
  cinema: [
    { title: 'Paris, Texas', subtitle: 'Cinéma du Parc · Montréal', date: 'Wed 7 Jan', time: '7:15 PM', seat: 'Row C · 4', price: '$13.50', serial: '004218' },
    { title: 'Late Spring', subtitle: 'The Cinematheque · Vancouver', date: 'Thu 8 Jan', time: '6:30 PM', seat: 'Row K · 19', price: '$12.00', serial: '004219' },
    { title: 'Stalker', subtitle: 'Mayfair Theatre · Ottawa', date: 'Sat 10 Jan', time: '9:00 PM', seat: 'Row A · 1', price: '$11.00', serial: '004220' },
  ],
  concert: [
    { title: 'Men I Trust', subtitle: 'Théâtre Corona · Montréal', date: 'Fri 16 Jan', time: 'Doors 8 PM', seat: 'Balcony · B7', price: '$39.00', serial: '118303' },
    { title: 'The Weather Station', subtitle: 'Massey Hall · Toronto', date: 'Sat 24 Jan', time: 'Doors 7:30', seat: 'Orch · M12', price: '$55.00', serial: '118304' },
    { title: 'Ada Lea', subtitle: 'The Rec Room · Halifax', date: 'Thu 29 Jan', time: 'Doors 9 PM', seat: 'Floor · GA', price: '$28.00', serial: '118305' },
  ],
  train: [
    { title: 'Toronto', subtitle: 'Ottawa', date: 'Mon 5 Jan', time: '06:40 → 11:05', seat: 'Coach 2 · Seat 8C', price: '$71.00', serial: '3M8P02' },
    { title: 'Vancouver', subtitle: 'Jasper', date: 'Tue 13 Jan', time: '15:00 → 11:00', seat: 'Coach 7 · Berth 3', price: '$389.00', serial: '9C1R44' },
    { title: 'Halifax', subtitle: 'Moncton', date: 'Fri 23 Jan', time: '12:35 → 16:42', seat: 'Coach 1 · Seat 2A', price: '$54.00', serial: '5H6T70' },
  ],
  raffle: [
    { title: 'Spring Bake Sale', subtitle: 'Riverdale Library · Toronto', date: 'Sat 4 Apr', time: 'Draw at noon', seat: '', price: '$1', serial: '0218' },
    { title: 'Lantern Night', subtitle: 'Chinatown · Vancouver', date: 'Fri 13 Feb', time: 'Draw at 9 PM', seat: '', price: '$5', serial: '1180' },
    { title: 'Harbour Swim', subtitle: 'Point Pleasant · Halifax', date: 'Sun 2 Aug', time: 'Draw at 3 PM', seat: '', price: '$2', serial: '0091' },
  ],
}

const BASE = { paper: PAPERS.Cream, grain: 0.35, ink: INKS.Navy, accent: INKS.Red, face: 'condensed', edge: 'perforated', frame: 'rule', stub: true }
const KIND_LOOK = {
  cinema: { face: 'condensed', edge: 'perforated', frame: 'rule' },
  concert: { paper: PAPERS.Bone, ink: INKS.Black, accent: INKS.Ultramarine, face: 'grotesk', edge: 'notched', frame: 'none' },
  train: { paper: PAPERS.Sky, ink: INKS.Navy, accent: INKS.Red, face: 'grotesk', edge: 'plain', frame: 'none' },
  raffle: { paper: PAPERS.Pink, ink: INKS.Oxblood, accent: INKS.Red, face: 'didone', edge: 'scalloped', frame: 'double' },
}
const designFor = (kind) => ({ kind, ...BASE, ...KIND_LOOK[kind], ...KINDS[kind].words })

// --- curated looks: whole combinations that already look good (suggestions are made from these,
// never from random dials). No orange: not as an ink, an accent or a paper. ---
const LOOKS = [
  { name: 'Box office', paper: PAPERS.Cream, grain: 0.35, ink: INKS.Navy, accent: INKS.Red, face: 'condensed', edge: 'perforated', frame: 'rule', stub: true },
  { name: 'Ledger', paper: PAPERS.Bone, grain: 0.2, ink: INKS.Black, accent: INKS.Red, face: 'typewriter', edge: 'perforated', frame: 'rule', stub: true },
  { name: 'Mint', paper: PAPERS.Mint, grain: 0.25, ink: INKS.Forest, accent: INKS.Teal, face: 'grotesk', edge: 'notched', frame: 'none', stub: true },
  { name: 'Rose', paper: PAPERS.Pink, grain: 0.3, ink: INKS.Oxblood, accent: INKS.Ultramarine, face: 'didone', edge: 'scalloped', frame: 'double', stub: true },
  { name: 'Sky', paper: PAPERS.Sky, grain: 0.15, ink: INKS.Navy, accent: INKS.Ultramarine, face: 'condensed', edge: 'notched', frame: 'none', stub: true },
  { name: 'Lilac', paper: PAPERS.Lilac, grain: 0.2, ink: INKS.Plum, accent: INKS.Teal, face: 'didone', edge: 'plain', frame: 'rule', stub: true },
  { name: 'Newsprint', paper: PAPERS.Newsprint, grain: 0.5, ink: INKS.Black, accent: INKS.Forest, face: 'grotesk', edge: 'perforated', frame: 'double', stub: true },
  { name: 'Bone', paper: PAPERS.Bone, grain: 0.4, ink: INKS.Graphite, accent: INKS.Wine, face: 'typewriter', edge: 'scalloped', frame: 'none', stub: true },
  { name: 'Ultramarine', paper: PAPERS.White, grain: 0.1, ink: INKS.Ultramarine, accent: INKS.Red, face: 'condensed', edge: 'perforated', frame: 'none', stub: true },
  { name: 'Sage', paper: PAPERS.Sage, grain: 0.3, ink: INKS.Forest, accent: INKS.Oxblood, face: 'didone', edge: 'notched', frame: 'double', stub: true },
  { name: 'Graphite', paper: PAPERS.Newsprint, grain: 0.2, ink: INKS.Graphite, accent: INKS.Ultramarine, face: 'grotesk', edge: 'plain', frame: 'rule', stub: true },
  { name: 'Wine', paper: PAPERS.Cream, grain: 0.45, ink: INKS.Wine, accent: INKS.Navy, face: 'typewriter', edge: 'notched', frame: 'rule', stub: true },
]

const options = (o) => Object.entries(o).map(([k, v]) => [k, v.label || v])

export default {
  name: 'Ticket Lab',
  noun: 'ticket',

  // one section each on the right, in this order. fields: the design's fields the aspect owns
  // (lock keeps them; From… copies them). vary: false: suggestions leave it alone.
  aspects: [
    {
      key: 'paper',
      label: 'Paper',
      fields: ['paper', 'grain'],
      controls: [
        { type: 'swatches', key: 'paper', label: 'Tint', inks: PAPERS },
        { type: 'slider', key: 'grain', label: 'Grain', min: 0, max: 1, step: 0.05 },
      ],
    },
    {
      key: 'inks',
      label: 'Inks',
      fields: ['ink', 'accent'],
      controls: [
        { type: 'swatches', key: 'ink', label: 'Ink', inks: INKS },
        { type: 'swatches', key: 'accent', label: 'Second ink', inks: INKS },
      ],
    },
    { key: 'type', label: 'Type', fields: ['face'], controls: [{ type: 'choices', key: 'face', label: 'Face', options: options(FACES), columns: 2 }] },
    {
      key: 'cut',
      label: 'Cut',
      fields: ['edge', 'frame', 'stub'],
      controls: [
        { type: 'choices', key: 'edge', label: 'Edge', options: [['perforated', 'Perforated'], ['notched', 'Notched'], ['scalloped', 'Scalloped'], ['plain', 'Plain']], columns: 2 },
        { type: 'segmented', key: 'frame', label: 'Frame', options: [['none', 'None'], ['rule', 'Rule'], ['double', 'Double']], small: true },
        { type: 'toggle', key: 'stub', label: 'Stub' },
      ],
    },
    {
      key: 'words',
      label: 'Words',
      vary: false,
      fields: ['title', 'subtitle', 'date', 'time', 'seat', 'price', 'serial'],
      controls: [
        { type: 'text', key: 'title', label: 'Title' },
        { type: 'text', key: 'subtitle', label: 'Place' },
        { type: 'text', key: 'date', label: 'Date' },
        { type: 'text', key: 'time', label: 'Time' },
        { type: 'text', key: 'seat', label: 'Seat' },
        { type: 'text', key: 'price', label: 'Price' },
        { type: 'text', key: 'serial', label: 'Number' },
      ],
    },
  ],

  // the Templates tab: broad base designs, one per kind (the only picker for the kind)
  templates: () => Object.entries(KINDS).map(([key, k]) => ({ key, label: k.label, design: designFor(key) })),
  templateKeyOf: (d) => d.kind,
  looks: LOOKS,

  // a design from anywhere (the saved file, the inbox) with any missing field filled in
  normalize: (d) => ({ ...designFor(KINDS[d && d.kind] ? d.kind : 'cinema'), ...d }),
  nameOf: (d) => `${(KINDS[d.kind] || KINDS.cinema).label} · ${nameOfHex(PAPERS, d.paper)} · ${(FACES[d.face] || FACES.condensed).label}`,

  // drawn small (the sidebar, the suggestions, From…) and big (the stage), in each view
  Thumb: ({ design }) => <Ticket design={design} style={{ width: '100%' }} />,
  views: [
    ['alone', 'Alone'],
    ['in-use', 'In use'],
    ['sheet', 'Sheet'],
  ],
  Stage: ({ design, view }) => {
    if (view === 'in-use') {
      const other = (SAMPLES[design.kind] || [])[0]
      return (
        <div className="t-in-use">
          <div className="t-desk">
            {other ? <Ticket design={design} words={{ ...design, ...other }} className="t-under" /> : null}
            <Ticket design={design} className="t-over" />
          </div>
        </div>
      )
    }
    if (view === 'sheet') {
      return (
        <div className="t-sheet">
          {[design, ...(SAMPLES[design.kind] || []).map((s) => ({ ...design, ...s }))].map((words, i) => (
            <Ticket key={i} design={design} words={words} />
          ))}
        </div>
      )
    }
    return <Ticket design={design} className="t-alone" />
  },

  // the lab waits for the faces before it draws (type is fitted by measuring it)
  ready: () => Promise.all(FONTS.map((f) => document.fonts.load(`${f.weight} 40px "${f.family}"`))),
}
