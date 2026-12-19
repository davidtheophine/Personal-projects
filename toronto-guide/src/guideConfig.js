// Single source of truth for the folding guide's dialed-in values.

// The sheet is a MAP FOLD: N tall panels (1:2) side by side (the accordion),
// plus one horizontal mid-crease that folds the whole thing in half vertically.
// Fully open front = (panels · W) wide × 2W tall. Fully closed = W × W square.
export const SHEET = {
  panelW: 2.0, // width of one panel (world units)
  panels: 3, // wide panels in the accordion
  thickness: 0.05, // paper thickness — layer separation when folded
  segX: 120, // subdivisions across the full width (resolves creases + curves)
  segY: 48, // subdivisions across the full height
  creaseBand: 0.05, // soft-crease half-width, as a fraction of panelW
}
export const PANEL_H = SHEET.panelW * 2 // tall 1:2 panels

// Accordion crease directions: a zig-zag so the closed stack nests inside one
// footprint (no telescoping peek). A centred z-fan in the deform keeps the
// trailing panels tucked behind the current spread during partial reveals.
// Vertical fold tucks the bottom half behind the top.
export const FOLD_SIGN = [1, -1]
export const VFOLD_SIGN = 1

// One continuous progress drives the whole cycle:
//   0→1 unfold vertical (square → tall rectangle: cover + description)
//   1→2 unfold accordion c1 (→ Cafés)   2→3 unfold c2 (→ Eats, front flat)
//   3→4 flip 180°   4→5 fold c2   5→6 fold c1   6→7 fold vertical → square
export const PROGRESS_MAX = 7

// Per-stage grab gesture axis (index = floor(P)): pull down to unfold the
// vertical, pull sideways for the accordion + flip.
export const STAGE_AXIS = ['y', 'x', 'x', 'x', 'x', 'x', 'y']

// Named stops for ?fold= and window.__foldTo() (verification + deep links).
export const DETENTS = {
  closed: 0,
  rectangle: 1,
  description: 1,
  cafes: 2,
  eats: 3,
  'front-flat': 3,
  flip: 4,
  'back-flat': 4,
  lifestyle: 5,
  drinks: 6,
  end: 7,
}

export const DRAG = {
  pxPerStage: 320, // pointer travel (px) to fully open/close one fold
  commit: 0.5, // release past this fraction of a fold to complete it
}

// Slightly under-damped so folds overshoot and settle — paper flutter, not a
// mechanical glide. (ζ = damping / 2√stiffness ≈ 0.6)
export const SPRING = {
  stiffness: 130,
  damping: 13,
  maxStep: 1 / 30, // clamp dt so a stutter can't explode the integrator
}
export const HOOK_SMOOTH = 0.5 // ease time for window.__foldTo()

// Paper flex: gentle bow, plus extra flex driven by fold velocity, plus a curl
// on the leading edge during the flip.
export const FLEX = {
  bow: 0.045, // resting bow amplitude (× panelW)
  velBow: 0.2, // additional bow while a fold is in motion
  curl: 0.24, // page-curl amplitude during the flip (× panelW)
  wave: 0.02, // gentle resting undulation so paper is never dead-flat
}

export const CAMERA = {
  dir: [0.06, 0.15, 1], // view direction (target → camera), normalized in code
  margin: 1.12,
  smooth: 0.32,
}

export const ATLAS = { faceW: 768, faceH: 1536 } // per-face pixels (atlas is faceW·panels × faceH)

export const COLORS = {
  paper: '#f2ede1',
  paperEdge: '#ded6c4',
  ink: '#1c1b17',
  muted: '#8d8676',
  hair: '#ccc4b2',
  accent: '#c2402c',
  bg0: '#ece6da',
  bg1: '#cec6b5',
}

// Pre-mirror the back atlas so it reads correctly after the 180° flip.
export const MIRROR_BACK = true
