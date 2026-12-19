// The adapter: everything the lab needs to know about its asset, the beer bottle of Beer Island.
// The bottle is the app's own engine (../../../src/engine): its look schema (look.js) is the design,
// and its renderer draws the thumbnails, the stage and every view. Nothing here duplicates the
// schema's lists: the aspects read FIELDS' tables, the templates and looks are look.js's.
// (The guide: the exploration-lab skill's reference/adapter.md.)
import './bottle.css'
import { BEER, EMBOSS, FIELDS, GLASS, LOOKS, RIGS, TEMPLATES, lookName, normalizeLook } from '@engine/look.js'
import { boot, full } from './engines.js'
import Render from './Render.jsx'
import Stage from './Stage.jsx'
import { CapSection, MotionSection } from './sections.jsx'

const options = (table) => Object.entries(table).map(([k, v]) => [k, v.label])
const pct = (v) => `${Math.round(v * 100)}%`
const times = (v) => `${Number(v).toFixed(2)}×`
// a slider over a field's own range (look.js FIELDS)
const slider = (key, label, format, step = 0.01) => ({ type: 'slider', key, label, min: FIELDS[key].min, max: FIELDS[key].max, step, format })

export default {
  name: 'Bottle Lab',
  noun: 'bottle',

  // one section each on the right, in this order; fields: the look's fields the aspect owns
  aspects: [
    {
      key: 'glass',
      label: 'Glass',
      fields: ['glass', 'glassThickness', 'emboss', 'embossDepth'],
      controls: [
        { type: 'segmented', key: 'glass', label: 'Colour', options: options(GLASS), small: true },
        { type: 'choices', key: 'emboss', label: 'Texture', options: options(EMBOSS), columns: 2 },
        slider('embossDepth', 'Texture depth', times),
        slider('glassThickness', 'Thickness', times),
      ],
    },
    {
      key: 'beer',
      label: 'Beer',
      fields: ['beer', 'depth', 'haze', 'fill'],
      controls: [
        { type: 'choices', key: 'beer', label: 'Style', options: options(BEER), columns: 2 },
        slider('depth', 'Colour depth', times),
        slider('haze', 'Haze', pct),
        slider('fill', 'Fill', pct),
      ],
    },
    {
      key: 'fizz',
      label: 'Fizz & foam',
      fields: ['fizz', 'bubbleSize', 'head', 'foam'],
      controls: [slider('fizz', 'Fizz', pct), slider('bubbleSize', 'Bubble size', times), slider('head', 'Head', pct), slider('foam', 'Foams up', pct)],
    },
    {
      key: 'cold',
      label: 'Condensation',
      fields: ['frost', 'beads', 'drips'],
      controls: [slider('frost', 'Frost', pct), slider('beads', 'Beads', pct), slider('drips', 'Drips', pct)],
    },
    {
      key: 'light',
      label: 'Light',
      fields: ['rig', 'key', 'rim', 'glow', 'top', 'followBottle'],
      controls: [
        { type: 'segmented', key: 'rig', label: 'Rig', options: options(RIGS), small: true },
        slider('key', 'Key light', times),
        slider('rim', 'Rim light', times),
        slider('glow', 'Backlight', times),
        slider('top', 'Top light', times),
        { type: 'toggle', key: 'followBottle', label: 'The rig turns with the bottle' },
      ],
    },
    { key: 'cap', label: 'Cap', fields: ['cap'], render: (p) => <CapSection {...p} /> },
    { key: 'motion', label: 'Motion', fields: ['lively', 'damping', 'spinTurns'], render: (p) => <MotionSection {...p} /> },
  ],

  // the Templates tab: one per kind, each a whole design (the only picker for the kind)
  templates: () => TEMPLATES.map((t) => ({ key: t.key, label: t.label, design: full(t.design) })),
  templateKeyOf: (d) => d.kind,
  looks: LOOKS,

  normalize: normalizeLook,
  nameOf: lookName,

  Thumb: ({ design }) => <Render design={design} />,
  views: [
    ['alone', 'Alone'],
    ['in-use', 'In the island'],
    ['sheet', 'Every state'],
    ['lineup', 'Every bottle'],
  ],
  Stage,

  // the engines compile and draw a first frame before the lab shows
  ready: boot,
}
