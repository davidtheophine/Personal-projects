// Every tunable in one place. TUNING holds the ones the control panel can change live; the
// rest are fixed for now. Sizes are in points, angles in degrees, times in ms unless noted.

// The paper, and the folded letter it makes.
import { ENVELOPE_TYPES } from './look/envelopeTypes.js'

export const PAPER = {
  width: 350, // the sheet, and so every card
  panels: 3, // a tri-fold: the folded card is a third of the letter's height
  height: 480, // the open letter (a folded card is height / panels)
  front: '#F7F7F4', // cool white, never beige
  back: '#EEEEEA', // the outside, a touch greyer
  ink: '#151515',
  muted: 'rgba(21,21,21,0.5)',
  grain: 0.07, // paper grain baked into the faces: how far it darkens at most (0 = none)
}

// The ground and the chrome.
export const SCENE = {
  ground: '#0B0B0C',
  groundLight: '#ECECE9', // the light mode's ground: a soft neutral, so white stock still reads
  label: 'rgba(255,255,255,0.56)', // the "inbox" header
  islandFade: 26, // pt under the top inset over which a card rising past the shelf fades out
  margin: 8, // pt below the top inset (and as far above the screen's foot) the shelves reach
  panelRow: 30, // pt more at the top: the row the control panel's button sits in, over the shelves
}

// The shelf (a vertical port of the playground's two-sided shelf: src/lib/shelf.js).
export const SHELF = {
  loop: true, // endless, like the playground; stops looping when deletes leave too few cards
  dragPerCard: 92, // pt of finger travel per card
  throwSec: 0.22, // a flick coasts this long at its release speed ...
  throwMax: 2, // ... and lands at most this many cards from where the drag began
  pauseMs: 90, // a finger that stopped this long before lifting means "here", not "throw"
  settleSec: 0.62, // critically damped settle, the playground's
  tapSlop: 8, // pt a touch may move and still be a tap
  axisLock: 10, // pt before a drag decides it's vertical (scrub) or horizontal (swipe)
  // the bottom shelf arranged like the top (each card shows its sender and subject above the
  // next, hinged at its top edge) rather than mirroring it (lib/shelf.js cascadePose)
  bottomLikeTop: true,
}

// The inbox's categories, in the order the shelf goes round them (and the dial in the corner): each
// one's mail comes in its own envelope (a look/envelopeTypes.js key), so a category is one colour.
export const CATEGORIES = [
  { key: 'primary', label: 'Primary', envelope: 'archive' }, // people: cream, its flap edged in red
  { key: 'social', label: 'Social', envelope: 'smokeGlassine' }, // networks and friends' shares: smoke glassine
  { key: 'updates', label: 'Updates', envelope: 'skyVellum' }, // statements, bills, deliveries: sky-blue vellum
  { key: 'promotions', label: 'Promotions', envelope: 'parcelPost' }, // offers and invitations: kraft
]

// Turning to another category (lib/cylinder.js): every envelope, the one in focus too, tips into the
// stack; the view eases out a little, the stack's spine bends round a gentle drum, it turns to that
// category's first envelope, and that one tips up into focus.
export const CYLINDER = {
  scale: 0.86, // how small the view goes: only a little
  gap: 90, // pt on screen between envelopes in the stack
  radius: 760, // pt from the screen to the axis of the drum the stack's spine bends round
  visible: 4.5, // places either side of the middle it shows
  msBase: 420, // the turn takes this long, plus msPerCard for every envelope it passes,
  msPerCard: 34,
  msMin: 520, // ... within these
  msMax: 860,
}

// The envelopes curl in the air as the shelf moves (render/scene.js): each one's free end trails the
// motion, as much as the shelf's speed asks, on a spring, so it swings a little past as they stop
// and then settles flat.
export const CURL = {
  gain: 0.055, // of the shelf's speed (envelopes a second), toward a full curl
  bend: 24, // deg the free end turns at a full curl
  hz: 2.4, // the spring
  zeta: 0.34,
  strips: 6, // each envelope drawn in this many strips while it curls
}

// The category dial (lib/dial.js, render/dial.js): an arc of fine lines, the categories' names along
// it and a white pin under the current one. Drag along it for the next category (the shelf turns as
// a stack); hold it, and its lines spread apart as finer ones grow in between, zooming into the
// envelopes, to scrub through with the same finger. Two shapes, the control panel's Dial (TUNING.dial):
export const DIAL = {
  // 0: a wide, shallow arc along the foot of the screen (the Pomodoro timer's), its middle far below
  arc: {
    radius: 540, // pt, the arc the lines stand on
    crest: 46, // pt from the screen's foot up to its top, where the pin stands
    lift: 8, // pt it rises when held
    labelGap: 42, // pt from the arc up to the middle of the names
    span: 168, // pt either side of the pin it reaches, fading out toward its ends
    slotPt: 118, // pt along the names from one category to the next
    tickPt: 9.5, // pt between the lines at rest
    nearPt: 70, // pt either side of the pin over which the lines rise and brighten toward it
  },
  // 1: a small one tucked into the bottom-right corner, its middle just past the corner
  corner: {
    radius: 120,
    offset: 8, // pt its middle sits past the corner
    lift: 14, // pt the arc grows when held
    labelGap: 44,
    reach: 46, // deg either side of the pin it reaches
    slotPt: 112,
    tickPt: 8.5,
    nearPt: 56,
    touch: 184, // pt square in the corner a finger takes hold of it in
  },
  zoom: 2.4, // held, the lines spread this many times apart (one an envelope), a short one growing in between each two
  boost: 1.0, // scrubbing fast, the ruler runs up to this much more than the finger
  holdMs: 260, // a hold this long zooms it in
  commit: 0.3, // of a category's width a drag must turn it to move on (or a flick)
  flick: 1.2, // categories a second: a flick that moves it on, however short
  font: 13, // pt, the names, set on the arc's curve (the current one a tenth larger)
  tracking: 0.3, // pt between their letters
}
// how much room the shelf leaves at the foot of the screen for it (the same for either shape, so the
// shelf doesn't move when the Dial changes)
DIAL.footer = Math.max(DIAL.arc.crest + DIAL.arc.labelGap + DIAL.font + 8, 114)

// The open letter.
export const LETTER = {
  perspective: 1500, // gentler than the shelf's, so the open letter reads crisply
  flipDir: 1, // 1 = the card's top edge tips toward you as it turns over; -1 the bottom edge
  margin: 30, // text inset on the sheet
}

// Letters in envelopes (a direction sent from the studio with its envelope on): the envelope
// turns over, its flap swings open, the letter slides out and comes forward to unfold.
export const ENVELOPE_MOTION = {
  drop: 150, // pt below the focus the turned-over envelope settles, to be opened
  slide: 14, // pt the letter's bottom edge clears the pocket by
  away: 0.62, // of the screen's height the envelope sinks while the letter comes forward
  sink: 120, // pt it falls back into the page as it goes
}

// The sideways throw that deletes.
export const SWIPE = {
  commit: 0.33, // of the card's width
  velocity: 900, // pt/s that commits on its own
  tilt: 7, // degrees the card turns in the plane at a full card-width of travel
  lift: 28, // pt the card rises toward you while it's dragged
  undoMs: 4200, // how long the Undo pill stays
}

export const HAPTICS = {
  minGapMs: 40, // at most one selection tick per this
}

// The live look and motion (the control panel's tabs).
export const TUNING = {
  // Look
  envelopes: 0, // each category its own envelope (0, CATEGORIES), every one its own (1), or every one the same type (look/envelopeTypes.js)
  dial: 0, // the category dial: a wide arc along the foot of the screen (0) or a small one in its corner (1)
  // Shelf
  angle: 70, // deg a shelved card is turned through (90 = edge-on); the playground's
  depth: 110, // pt a shelved card is pushed into the page
  gap: 44, // pt between cards on a shelf, before perspective (fitted to the room)
  perspective: 900, // pt camera distance for the shelves (the desktop's 1400, scaled to a phone)
  space: 22, // pt between the card in focus and each shelf
  visible: 3, // cards on each shelf: three above the one in focus, three below, balanced
  // a caption under each envelope (who it's from, what about): the shelves spread to make room
  captionGap: 66, // pt added to the gap between envelopes
  captionSpace: 24, // pt added between the one in focus and each shelf (its own caption's room)
  captionTurn: 6, // deg more edge-on the shelved envelopes sit (the caption says who and what)
  focusTilt: 0, // deg the card in focus leans back on the shelf (0 = flat, like the playground)
  // Paper
  memory: 5, // deg each crease keeps when open: the light bands of a letter that was folded
  memoryWidth: 44, // pt either side of a crease that its memory spreads over
  crease: 5, // pt of soft bend either side of an open crease (it tightens as the crease closes)
  ambient: 0.5, // light that reaches a face turned fully away
  sheen: 0.1, // a faint gloss as a face turns toward the light
  lightTilt: -12, // deg the shelves' light sits above the eye line: a little below it, as the shelved envelopes face down toward the middle, so their faces catch it
  letterLight: 38, // deg the open letter's light sits above it (raking, so its creases show)
  creaseShadow: 0.32, // darkening inside a closing crease
  flex: 1, // how much the paper bows with its motion (0 = rigid)
  flapBend: 1, // how much an envelope's flap bends as it's lifted (0 = a rigid board)
  flapGive: 1, // how much its free end trails and springs as it moves (0 = none)
  // a see-through envelope (glassine, vellum): how much of what's behind it comes through, of what
  // its stock let through as designed (glassine 40% → 20%, vellum 26% → 13%); the envelopes are
  // baked again a moment after it changes
  seeThrough: 0.5,
  // and how far its paper blurs what's behind one layer of it, pt (look/envelope.js FROST_PT, which
  // the baked faces use): the letter inside reads as soft lines, never as print
  frost: 2.4,
  // Motion
  liftMs: 420, // the card leaving the shelf and flipping over
  unfoldMs: 520, // the accordion opening (perceived spring duration)
  bounce: 0.72, // the unfold spring's damping (1 = no overshoot)
  stagger: 50, // ms the second crease trails the first
  closeAt: 0.32, // how far the flick-down must fold the letter to commit (0–1)
  flapMs: 420, // an envelope's flap swinging open (perceived spring duration)
  pullMs: 900, // the letter sliding out of the envelope and coming forward
  recede: 1, // how far the shelves fall back while a letter is open
}

export const TUNING_CONTROLS = [
  // [value, label, swatch]: laid out as a grid of chips, each with its envelope's colour
  { section: 'Look', key: 'dial', label: 'Dial', type: 'choice', options: [[0, 'Arc'], [1, 'Corner']] },
  { section: 'Look', key: 'envelopes', label: 'Envelopes', type: 'choice', layout: 'grid', options: ENVELOPE_TYPES.map((t, i) => [i, t.label, t.look === 'category' ? CATEGORIES.map((c) => ENVELOPE_TYPES.find((e) => e.key === c.envelope).swatch) : t.swatch]) },
  { section: 'Shelf', key: 'visible', label: 'Each side', min: 1, max: 5, step: 1, unit: '' },
  { section: 'Shelf', key: 'angle', label: 'Turn', min: 40, max: 88, step: 1, unit: '°' },
  { section: 'Shelf', key: 'depth', label: 'Depth', min: 0, max: 300, step: 1, unit: 'pt' },
  { section: 'Shelf', key: 'gap', label: 'Gap', min: 10, max: 90, step: 1, unit: 'pt' },
  { section: 'Shelf', key: 'captionGap', label: 'Captions', min: 0, max: 120, step: 1, unit: 'pt' },
  { section: 'Shelf', key: 'perspective', label: 'Lens', min: 400, max: 2400, step: 10, unit: 'pt' },
  { section: 'Shelf', key: 'space', label: 'Space', min: 0, max: 80, step: 1, unit: 'pt' },
  { section: 'Paper', key: 'memory', label: 'Crease memory', min: 0, max: 12, step: 0.1, unit: '°' },
  { section: 'Paper', key: 'memoryWidth', label: 'Memory spread', min: 2, max: 120, step: 1, unit: 'pt' },
  { section: 'Paper', key: 'crease', label: 'Crease softness', min: 0.5, max: 16, step: 0.5, unit: 'pt' },
  { section: 'Paper', key: 'ambient', label: 'Ambient', min: 0, max: 1, step: 0.01, unit: '' },
  { section: 'Paper', key: 'lightTilt', label: 'Shelf light', min: -60, max: 80, step: 1, unit: '°' },
  { section: 'Paper', key: 'letterLight', label: 'Letter light', min: -60, max: 80, step: 1, unit: '°' },
  { section: 'Paper', key: 'creaseShadow', label: 'Crease shadow', min: 0, max: 1, step: 0.01, unit: '' },
  { section: 'Paper', key: 'flapBend', label: 'Flap bend', min: 0, max: 2, step: 0.05, unit: '' },
  { section: 'Paper', key: 'flapGive', label: 'Flap give', min: 0, max: 2, step: 0.05, unit: '' },
  { section: 'Paper', key: 'seeThrough', label: 'See-through', min: 0.15, max: 1, step: 0.05, unit: '%' },
  { section: 'Paper', key: 'frost', label: 'Frost', min: 0, max: 8, step: 0.1, unit: 'pt' },
]
