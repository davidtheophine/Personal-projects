// Every look-and-feel number for the menu and its transitions. Each is a
// one-line change.

export const COLORS = {
  ground: '#FFFFFF',
  ink: '#000000',
  // David's site: body and captions in grey.
  muted: 'rgba(0,0,0,0.46)',
  // A hairline so light covers (Island DJ's wallpaper) keep an edge on white.
  edge: 'rgba(0,0,0,0.07)',
}

export const FONTS = {
  // The one display word, as on davidtheophine.com's homepage.
  display: 'FacultyGlyphic_400Regular',
  text: 'Geist_400Regular',
}

export const TYPE = {
  display: { size: 34, line: 42 },
  title: { size: 18, line: 24 },
  tagline: { size: 15, line: 20 },
}

export const MENU = {
  title: 'Playground',
  gapAboveCard: 18,
  gapBelowCard: 14,
  // Space between cards; neighbours peek in what's left of the width.
  gap: 14,
  // A card never gets wider than this share of the screen.
  maxWidth: 0.76,
  // Neighbours of the focused card.
  neighbourScale: 0.94,
  neighbourCaption: 0.35,
  // Press feedback.
  pressScale: 0.97,
  pressMs: 120,
  // A card in focus this long gets its prototype's module evaluated early.
  prewarmMs: 600,
}

// The stage's clip radius at full size. It is constant in the stage's own
// coordinates, so once scaled down it always equals the card's corner. Keep
// it at or under the display's own corner (47 pt on the smallest modern
// iPhone) so the clip is invisible at full screen.
export const SCREEN_RADIUS = 47

export const MOTION = {
  // Tap a card: the cover grows to full screen. No overshoot: nothing flung it.
  open: { duration: 420, dampingRatio: 1 },
  // Tap the crumb: the live prototype shrinks into its card.
  close: { duration: 400, dampingRatio: 1 },
  // Edge pan released past the line: it flies to its card, carrying the
  // finger's velocity.
  fling: { duration: 400, dampingRatio: 0.85 },
  // Edge pan released short: back to full screen.
  home: { duration: 400, dampingRatio: 0.8 },
  revealFadeMs: 200,
  coverInMs: 120,
  crumbMs: 150,
  // Reduce Motion: crossfades only.
  reducedFadeMs: 200,
}

export const EDGE = {
  // The strip on the left edge that belongs to the hub (iOS's own edge width).
  width: 20,
  activateAfter: 10,
  // Commit: past this share of the screen width, or faster than this.
  commitShare: 0.3,
  commitVelocity: 500,
  // How the live prototype follows the finger.
  minScale: 0.86,
  scaleBy: 0.55,
  follow: 0.92,
  followY: 0.2,
}
