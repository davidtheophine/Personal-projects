// The film's formats: one film, cut for each medium (?format=9x16 or 4x3; 16x9 without one). Each is its
// stage's size (css px; drawn at 2×), the print's box on it (its star always at the stage's middle, where
// the story's eye lands), the room kept clear round the open stack (its left and top and bottom margins,
// and the names' column on its right: 340 wide, 44 from the stack, and its margin), and the safe area the
// guides show.
//   16x9   1920 × 1080, the film as made
//   4x3    1440 × 1080, the same print on a narrower stage, the stack and its names drawn in closer
//   9x16   1080 × 1920, for Reels and Stories: a bigger print, the stack and its names kept clear of the
//          app's own words and buttons (its safe area: about 220 px at the top, 400 at the foot, 140 on
//          the right, where the buttons are), and the story's eye standing further back, so its narrow
//          frame still takes in the model
// far: how much further back the story's eye stands while the model's seen whole (1: as made), and high:
// how much higher it looks down on it then (degrees); the close passes over the ground are the same in
// every format. cover: the frame for a post's thumbnail (s): the coloured ground whole, or, upright, the
// open stack with its names (the ground's turning there runs past a narrow frame's sides)
export const FORMATS = {
  '16x9': {
    key: '16x9',
    name: '16:9',
    w: 1920,
    h: 1080,
    rect: { x: 660, y: 90, w: 600, h: 900 },
    frame: { left: 300, namesW: 640, top: 64, bottom: 64 },
    safe: { top: 54, right: 96, bottom: 54, left: 96 },
    far: 1,
    high: 0,
    cover: 11.4,
  },
  '4x3': {
    key: '4x3',
    name: '4:3',
    w: 1440,
    h: 1080,
    rect: { x: 420, y: 90, w: 600, h: 900 },
    frame: { left: 110, namesW: 470, top: 64, bottom: 64 },
    safe: { top: 54, right: 72, bottom: 54, left: 72 },
    far: 1.15,
    high: 0,
    cover: 11.4,
  },
  '9x16': {
    key: '9x16',
    name: '9:16',
    w: 1080,
    h: 1920,
    rect: { x: 140, y: 360, w: 800, h: 1200 },
    frame: { left: 48, namesW: 420, top: 300, bottom: 440 },
    safe: { top: 220, right: 140, bottom: 400, left: 60 },
    far: 1.3,
    high: 12,
    cover: 13.8,
  },
}
const asked = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('format') : null
export const FORMAT = FORMATS[asked] || FORMATS['16x9']
