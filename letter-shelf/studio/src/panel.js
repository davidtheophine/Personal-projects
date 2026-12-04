// The dial panel as you see it: each thing on the desk (the envelope, its stamp, the letter),
// then what it's made of, every dial named in plain words. Under it the studio keeps its own
// flat folders (envelopePaper, letterPrint, …: what toDirection reads); each dial here names
// the value it sets there (`at`). DialKit labels a dial with its key, so the keys are the
// labels: sentence case, no capitals inside a word.
//
// Each dial also says where it shows (`shows`: which desk and views draw it, so a change on a
// desk that can't show it can move you to one that does) and, where it only matters with some
// other setting, which (`needs`: returns what's missing, or null).

const ENV_VIEWS = ['all', 'shelf', 'front', 'back', 'press', 'open', 'motion', 'read']
export const SHOWS = {
  everywhere: null,
  envelope: { envelope: ENV_VIEWS },
  address: { envelope: ['all', 'shelf', 'front', 'motion'] },
  back: { envelope: ['all', 'back', 'press', 'open', 'motion', 'read'] },
  lining: { envelope: ['all', 'open', 'motion', 'read'] },
  pulled: { envelope: ['all', 'open'] },
  captions: { envelope: ['all', 'shelf', 'motion'] },
  cardFace: { letter: ['all', 'shelf', 'card', 'stamp'], envelope: ['all', 'shelf', 'front', 'motion'] },
  letter: { letter: ['all', 'shelf', 'letter', 'card', 'stamp', 'read'], envelope: ['all', 'letter', 'open', 'motion', 'read'] },
  letterText: { letter: ['all', 'letter', 'read'], envelope: ['all', 'letter', 'open', 'motion', 'read'] },
  stamp: { letter: ['all', 'shelf', 'card', 'stamp'], envelope: ['all', 'shelf', 'front', 'motion'] },
}
// where to look at a dial's change on its own, from a desk
const PREFER = {
  envelope: () => ['envelope', 'front'],
  address: () => ['envelope', 'front'],
  back: () => ['envelope', 'back'],
  lining: () => ['envelope', 'open'],
  pulled: () => ['envelope', 'open'],
  captions: () => ['envelope', 'motion'],
  cardFace: (desk) => (desk === 'letter' ? ['letter', 'card'] : ['envelope', 'front']),
  letter: (desk) => [desk, 'letter'],
  letterText: (desk) => [desk, 'letter'],
  stamp: (desk) => (desk === 'letter' ? ['letter', 'stamp'] : ['envelope', 'front']),
}

const inInk = (style) => style !== 'foil' && style !== 'emboss'
const PRINTS = { print: 'Printed', letterpress: 'Letterpress', foil: 'Hot foil', emboss: 'Blind emboss', typewriter: 'Typewriter' }

// [label, at, { shows, needs }] leaves; [label, [children], { shows, open }] folders
export const PANEL = [
  ['Mail from', 'mail'],
  [
    'Envelope',
    [
      [
        'Paper',
        [
          ['Stock', 'envelopePaper.stock'],
          ['Colour', 'envelopePaper.color'],
          ['Opacity', 'envelopePaper.opacity'],
          ['Blur behind it', 'envelopePaper.haze', { needs: (v) => (v.envelopePaper.opacity < 0.97 ? null : 'Opacity below 0.97 (a see-through stock)') }],
          ['Cloudiness', 'envelopePaper.formation'],
          ['Surface texture', 'envelopePaper.tooth'],
          ['Crinkles', 'envelopePaper.crinkle'],
          ['Age spots', 'envelopePaper.foxing'],
          ['Age', 'envelopePaper.age'],
        ],
      ],
      [
        'Finish',
        [
          ['Finish', 'envelopeFinish.finish'],
          ['Shine', 'envelopeFinish.sheen', { needs: (v) => (v.envelopeFinish.finish !== 'auto' ? null : 'a Finish other than The stock’s own') }],
          ['Metal colour', 'envelopeFinish.metal', { needs: (v) => (v.envelopeFinish.finish === 'metallic' ? null : 'Finish: Metallic (mica)') }],
        ],
      ],
      [
        'Printing',
        [
          ['How the address is printed', 'envelopePrint.print', { shows: 'address' }],
          ['Ink colour', 'envelopePrint.ink', { shows: 'address', needs: (v) => (inInk(v.envelopePrint.print) ? null : `the address printed in ink (it’s ${PRINTS[v.envelopePrint.print]})`) }],
          [
            'Foil colour',
            'envelopePrint.foil',
            { shows: 'envelope', needs: (v) => (v.envelopePrint.print === 'foil' || (v.envelopePrint.relief === 'foil' && v.envelopePrint.monogram !== 'none') ? null : 'the address in Hot foil, or a Foil monogram') },
          ],
          ['Monogram', 'envelopePrint.monogram', { shows: 'back' }],
          ['Monogram style', 'envelopePrint.relief', { shows: 'back', needs: (v) => (v.envelopePrint.monogram !== 'none' ? null : 'a Monogram') }],
          ['Pressed depth', 'envelopePrint.depth', { shows: 'back', needs: (v) => (v.envelopePrint.monogram !== 'none' && (v.envelopePrint.relief === 'deboss' || v.envelopePrint.relief === 'emboss') ? null : 'a Debossed or Embossed monogram') }],
          ['Name across the back', 'envelopePrint.backPrint', { shows: 'back' }],
          ['Postmarks on the back', 'envelopePrint.postmarks', { shows: 'back' }],
        ],
      ],
      [
        'Make',
        [
          ['Flap shape', 'envelopeMaking.flap', { shows: 'back' }],
          ['Band colour', 'envelopeMaking.trim', { needs: (v) => (v.envelopeMaking.trimWidth > 0 ? null : 'some Band width') }],
          ['Band width', 'envelopeMaking.trimWidth'],
          ['Gum', 'envelopeMaking.gum', { shows: 'back' }],
          ['Lined', 'envelopeMaking.lined', { shows: 'lining' }],
          ['Liner colour', 'envelopeMaking.liner', { shows: 'lining', needs: (v) => (v.envelopeMaking.lined ? null : 'Lined on') }],
        ],
      ],
    ],
    { shows: 'envelope' },
  ],
  [
    'Stamp',
    [
      [
        'Design',
        [
          ['Design', 'stampDesign.design'],
          ['Portrait style', 'stampDesign.portrait'],
          ['Colours', 'stampDesign.palette'],
          ['Colour', 'stampDesign.colorA', { needs: (v) => (v.stampDesign.palette === 'fixed' ? null : 'Colours: Its own colour') }],
          ['Second colour', 'stampDesign.colorB'],
          ['Size', 'stampDesign.size'],
          ['Turn', 'stampDesign.rotation'],
          ['Postmark', 'stampDesign.postmark'],
        ],
      ],
      [
        'Paper',
        [
          ['Stamp paper', 'stampMaterial.stock'],
          ['Paper colour', 'stampMaterial.paperColor'],
          ['Finish', 'stampMaterial.finish'],
          ['Shine', 'stampMaterial.sheen'],
          ['Metal colour', 'stampMaterial.metal', { needs: (v) => (v.stampMaterial.finish === 'metallic' ? null : 'Finish: Metallic (mica)') }],
          ['How it’s printed', 'stampMaterial.print'],
          ['Age', 'stampMaterial.age'],
        ],
      ],
    ],
    { shows: 'stamp' },
  ],
  [
    'Letter',
    [
      [
        'Paper',
        [
          ['Paper', 'letterPaper.kind'],
          ['Colour', 'letterPaper.color'],
          ['Fibre colour', 'letterPaper.fibre', { needs: (v) => (v.letterPaper.fibres > 0 ? null : 'some Fibres') }],
          ['Speck colour', 'letterPaper.fleck', { needs: (v) => (v.letterPaper.flecks > 0 ? null : 'some Specks') }],
          ['Age', 'letterPaper.age'],
          ['Cloudiness', 'letterPaper.formation'],
          ['Grain', 'letterPaper.grain'],
          ['Surface texture', 'letterPaper.tooth'],
          ['Texture size', 'letterPaper.toothScale', { needs: (v) => (v.letterPaper.tooth > 0 ? null : 'some Surface texture') }],
          ['Fibres', 'letterPaper.fibres'],
          ['Fibre length', 'letterPaper.fibreLength', { needs: (v) => (v.letterPaper.fibres > 0 ? null : 'some Fibres') }],
          ['Fibre direction', 'letterPaper.fibreAngle', { needs: (v) => (v.letterPaper.fibres > 0 && v.letterPaper.fibreAlign > 0 ? null : 'some Fibres, and Fibres aligned above 0') }],
          ['Fibres aligned', 'letterPaper.fibreAlign', { needs: (v) => (v.letterPaper.fibres > 0 ? null : 'some Fibres') }],
          ['Fibre tone', 'letterPaper.fibreLight', { needs: (v) => (v.letterPaper.fibres > 0 ? null : 'some Fibres') }],
          ['Laid lines', 'letterPaper.laid'],
          ['Laid line spacing', 'letterPaper.laidGap', { needs: (v) => (v.letterPaper.laid > 0 ? null : 'some Laid lines') }],
          ['Chain lines', 'letterPaper.chain'],
          ['Specks', 'letterPaper.flecks'],
          ['Linen weave', 'letterPaper.linen'],
          ['Torn edges', 'letterPaper.deckle'],
        ],
      ],
      [
        'Finish',
        [
          ['Finish', 'letterFinish.kind'],
          ['Metal colour', 'letterFinish.metal', { needs: (v) => (v.letterFinish.kind === 'metallic' ? null : 'Finish: Metallic (mica)') }],
          ['Shine', 'letterFinish.sheen'],
          ['Roughness', 'letterFinish.roughness'],
          ['Sparkle', 'letterFinish.sparkle'],
        ],
      ],
      [
        'Type',
        [
          ['Address layout', 'layout', { shows: 'cardFace' }],
          ['Ink colour', 'letterPrint.ink', { needs: (v) => (inInk(v.letterPrint.style) ? null : `printing in ink (it’s ${PRINTS[v.letterPrint.style]})`) }],
          ['How it’s printed', 'letterPrint.style'],
          ['Text size', 'letterPrint.scale'],
          ['Weight', 'letterPrint.weight'],
          ['Letter spacing', 'letterPrint.tracking'],
          ['Ink spread', 'letterPrint.bleed', { needs: (v) => (['print', 'letterpress', 'typewriter'].includes(v.letterPrint.style) ? null : 'Printed, Letterpress or Typewriter') }],
          ['Pressed depth', 'letterPrint.deboss', { needs: (v) => (['letterpress', 'foil', 'emboss'].includes(v.letterPrint.style) ? null : 'Letterpress, Hot foil or Blind emboss') }],
          ['Foil colour', 'letterPrint.foil', { needs: (v) => (v.letterPrint.style === 'foil' ? null : 'How it’s printed: Hot foil') }],
        ],
      ],
      [
        'Text',
        [
          ['Letterhead', 'letterText.letterhead'],
          ['Letterhead ink', 'letterText.secondInk', { needs: (v) => (v.letterText.letterhead !== 'none' ? null : 'a Letterhead') }],
          ['Letterhead colour', 'letterText.ink2', { needs: (v) => (v.letterText.letterhead !== 'none' && v.letterText.secondInk === 'custom' ? null : 'a Letterhead in Its own colour') }],
          ['Subject line', 'letterText.subjectLine'],
          ['Notes colour', 'letterText.noteInk'],
        ],
        { shows: 'letterText' },
      ],
    ],
    { shows: 'letter' },
  ],
  [
    'Light',
    [
      ['Direction', 'light.angle'],
      ['Height', 'light.height'],
      ['Texture strength', 'light.relief'],
    ],
    { shows: 'everywhere' },
  ],
  [
    'Preview',
    [
      ['Sway', 'preview.sway'],
      ['Tilt', 'preview.tilt'],
      ['Letter pulled out', 'envelopeMaking.peek', { shows: 'pulled' }],
      ['Captions under envelopes', 'preview.captions', { shows: 'captions' }],
    ],
    { shows: 'everywhere' },
  ],
]

const get = (o, at) => at.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o)
const set = (o, at, value) => {
  const ks = at.split('.')
  let x = o
  for (let i = 0; i < ks.length - 1; i++) x = x[ks[i]] = x[ks[i]] && typeof x[ks[i]] === 'object' ? x[ks[i]] : {}
  x[ks[ks.length - 1]] = value
}

/** Every dial: { path ('Envelope.Paper.Colour'), title ('Envelope › Paper › Colour'), at, shows, needs }. */
export const LEAVES = []
;(function walk(nodes, trail, shows) {
  for (const [label, body, o = {}] of nodes) {
    const here = [...trail, label]
    if (Array.isArray(body)) walk(body, here, o.shows || shows)
    else LEAVES.push({ path: here.join('.'), title: here.join(' › '), label, at: body, shows: o.shows || shows || 'everywhere', needs: o.needs || null })
  }
})(PANEL, [], null)
const BY_AT = Object.fromEntries(LEAVES.map((l) => [l.at, l]))
export const leafAt = (at) => BY_AT[at]

/** DialKit's config for the panel, from the studio's own (each dial's control, by `at`). The
 *  three parts open, what they're made of folded away; light and preview folded. */
export function panelConfig(internal) {
  const build = (nodes, depth) => {
    const out = {}
    for (const [label, body] of nodes) {
      if (Array.isArray(body)) {
        const folder = build(body, depth + 1)
        if (depth > 0 || label === 'Light' || label === 'Preview') folder._collapsed = true
        out[label] = folder
      } else out[label] = get(internal, body)
    }
    return out
  }
  return build(PANEL, 0)
}

/** The panel's values (nested by its labels) as the studio's own folders. */
export function toInternal(panel) {
  const out = {}
  for (const l of LEAVES) set(out, l.at, get(panel, l.path))
  return out
}

/** Some of the studio's own values as the panel's (only what's given). */
export function toPanel(internal) {
  const out = {}
  for (const l of LEAVES) {
    const x = get(internal, l.at)
    if (x !== undefined) set(out, l.path, x)
  }
  return out
}

/** The studio's values as DialKit stores them: flat paths ('Envelope.Paper.Colour'). */
export function toStored(internal) {
  const out = {}
  for (const l of LEAVES) {
    const x = get(internal, l.at)
    if (x !== undefined) out[l.path] = x
  }
  return out
}

/** Where to show a dial's change, from a desk and view: null if it shows there already, else
 *  [desk, view] — the other desk's All from All, else the dial's own view. */
export function whereToShow(leaf, desk, view) {
  const sh = SHOWS[leaf.shows]
  if (!sh) return null
  if (sh[desk]?.includes(view)) return null
  if (view === 'all') {
    const other = desk === 'letter' ? 'envelope' : 'letter'
    if (sh[other]?.includes('all')) return [other, 'all']
  }
  return PREFER[leaf.shows](desk)
}

/** A dial's value in words: an option's label, On or Off, a colour's hex, a number. */
export function describe(spec, value) {
  if (spec && typeof spec === 'object' && !Array.isArray(spec) && spec.type === 'select') {
    const o = spec.options.find((x) => (typeof x === 'string' ? x : x.value) === value)
    return typeof o === 'string' ? o : o?.label ?? String(value)
  }
  if (typeof value === 'boolean') return value ? 'On' : 'Off'
  if (typeof value === 'number') {
    const step = Array.isArray(spec) ? spec[3] ?? 0.01 : 0.01
    return String(+value.toFixed(step >= 1 ? 0 : step >= 0.1 ? 1 : step >= 0.01 ? 2 : 3))
  }
  return String(value)
}

export { get as getAt }
