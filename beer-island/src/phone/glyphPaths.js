// Vector glyphs for the Control Center, drawn in SF Symbols' language. On iOS most of these are
// the real SF Symbols (`sf`); these paths are what the web shows, and what iOS falls back to.
// Glyphs Apple doesn't publish (AirDrop, Bluetooth, the markup scribble, Shazam's S) and the
// ones whose layers need exact control (dark mode, the batteries) are drawn here on every
// platform (`svgOnly`).
//
// Each glyph's view box is its ink box, so `size` (the longer side) fits it like SymbolView's
// aspect-fit. Elements: { d, fill?, sw (stroke width), o (opacity), evenodd? }.
// Plain JS: no React Native imports.

const arcPt = (cx, cy, r, deg) => {
  const a = (deg * Math.PI) / 180
  return [+(cx + r * Math.cos(a)).toFixed(2), +(cy + r * Math.sin(a)).toFixed(2)]
}
// an arc from angle a0 to a1 (degrees, clockwise on screen), as a path segment string
const arc = (cx, cy, r, a0, a1) => {
  const [x0, y0] = arcPt(cx, cy, r, a0)
  const [x1, y1] = arcPt(cx, cy, r, a1)
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0
  const sweep = a1 > a0 ? 1 : 0
  return `M${x0} ${y0}A${r} ${r} 0 ${large} ${sweep} ${x1} ${y1}`
}
const circle = (cx, cy, r) => `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z`
const rrect = (x, y, w, h, r) =>
  `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`

const sunRays = (cx, cy, r0, r1) =>
  [0, 45, 90, 135, 180, 225, 270, 315]
    .map((deg) => {
      const [x0, y0] = arcPt(cx, cy, r0, deg)
      const [x1, y1] = arcPt(cx, cy, r1, deg)
      return `M${x0} ${y0}L${x1} ${y1}`
    })
    .join('')

export const GLYPHS = {
  plus: { sf: 'plus', weight: 'semibold', sfScale: 1.27, w: 12, h: 12, els: [{ d: 'M6 1.1V10.9M1.1 6H10.9', sw: 1.9 }] },

  power: {
    sf: 'power', weight: 'medium', sfScale: 1.17,
    weight: 'medium',
    w: 15,
    h: 15.8,
    els: [{ d: `${arc(7.5, 8.7, 6.2, -58, 238)}M7.5 1V7.7`, sw: 1.8 }],
  },

  location: {
    sf: 'location.fill', sfScale: 1.2,
    w: 15,
    h: 15,
    els: [{ d: 'M14.1 0.9L1.4 6.6C0.6 6.95 0.8 7.95 1.6 7.97L7.1 8.05L7.2 13.5C7.22 14.3 8.25 14.5 8.55 13.75Z', fill: true, sw: 0.7 }],
  },

  chevronRight: { sf: 'chevron.right', weight: 'semibold', sfScale: 1.15, w: 7.7, h: 13, els: [{ d: 'M1.3 1.3L6.4 6.5L1.3 11.7', sw: 2.1 }] },

  chevronUpDown: {
    sf: 'chevron.up.chevron.down', weight: 'semibold', sfScale: 1.0,
    weight: 'semibold',
    w: 7.3,
    h: 10.3,
    els: [{ d: 'M1 3.7L3.65 1.05L6.3 3.7M1 6.6L3.65 9.25L6.3 6.6', sw: 1.6 }],
  },

  // Wi-Fi with its outer arc dimmed (signal two of three), as the status row and tile show it
  wifi: {
    svgOnly: true, // SF's wifi has no dimmed outer arc
    sf: 'wifi',
    w: 16,
    h: 11.6,
    els: [
      { d: 'M8 11.1L5.6 8.7A3.4 3.4 0 0 1 10.4 8.7Z', fill: true, sw: 1 },
      { d: arc(8, 11.1, 6.55, -135, -45), sw: 2.05 },
      { d: arc(8, 11.1, 9.85, -135, -45), sw: 2.05, o: 0.42 },
    ],
  },

  alarm: {
    sf: 'alarm.fill', sfScale: 1.12,
    w: 12,
    h: 12.4,
    els: [
      { d: `${circle(6, 7, 4.75)}M5.45 3.95H6.55V6.45H8.5V7.55H5.45Z`, fill: true, evenodd: true },
      { d: 'M0.8 3.75A2.9 2.9 0 0 1 3.75 0.8L4.35 1.65L1.65 4.35ZM11.2 3.75A2.9 2.9 0 0 0 8.25 0.8L7.65 1.65L10.35 4.35Z', fill: true },
      { d: 'M2.95 10.75L1.95 11.75M9.05 10.75L10.05 11.75', sw: 1.25 },
    ],
  },

  airplane: {
    sf: 'airplane', sfScale: 1.12,
    w: 23.4,
    h: 20.8,
    els: [
      {
        d: 'M21.6 8.85C22.6 8.85 23.3 9.55 23.3 10.4C23.3 11.25 22.6 11.95 21.6 11.95L14.8 11.95L9.9 20.3L8.05 20.3L10.25 11.95L5.1 11.95L3.4 15.7L2.1 15.7L2.75 11.75L1.5 11.45C0.85 11.25 0.85 9.55 1.5 9.35L2.75 9.05L2.1 5.1L3.4 5.1L5.1 8.85L10.25 8.85L8.05 0.5L9.9 0.5L14.8 8.85Z',
        fill: true,
        sw: 0.9,
      },
    ],
  },

  // AirDrop isn't a public symbol: a dot and two rings open at the bottom
  airdrop: {
    svgOnly: true,
    w: 21,
    h: 19.4,
    els: [
      { d: circle(10.5, 10.3, 2.15), fill: true },
      { d: arc(10.5, 10.3, 5.65, 130, 410), sw: 1.95 },
      { d: arc(10.5, 10.3, 9.25, 130, 410), sw: 1.95 },
    ],
  },

  bluetooth: {
    svgOnly: true,
    w: 7,
    h: 11.8,
    els: [{ d: 'M0.9 3.35L6.05 8.2L3.5 10.75V1.05L6.05 3.6L0.9 8.45', sw: 1.4 }],
  },

  // four bars, two lit
  cellular: {
    svgOnly: true,
    w: 12,
    h: 9.8,
    els: [
      { d: rrect(0, 6.6, 2.35, 3.2, 0.75), fill: true },
      { d: rrect(3.2, 4.4, 2.35, 5.4, 0.75), fill: true },
      { d: rrect(6.45, 2.2, 2.35, 7.6, 0.75), fill: true, o: 0.42 },
      { d: rrect(9.65, 0, 2.35, 9.8, 0.75), fill: true, o: 0.42 },
    ],
  },

  hotspotOff: {
    sf: 'personalhotspot.slash', weight: 'medium', sfScale: 1.15,
    w: 14,
    h: 12,
    els: [{ d: `${rrect(0.8, 3.6, 7.4, 4.8, 2.4)}${rrect(5.8, 3.6, 7.4, 4.8, 2.4)}M2.2 0.9L11.8 11.1`, sw: 1.3 }],
  },

  // a filled globe, its meridians cut in, on a stem down to a node on a line (his phone's icon;
  // SF's "network" is a plain globe), the same in the connectivity module's corner
  network: {
    svgOnly: true,
    w: 18,
    h: 22,
    els: [
      { d: circle(9, 8.3, 7.7), fill: true },
      { d: 'M6.1 1.1C3.9 4.6 4.3 11.1 7.3 15.8M11.1 0.9C13 4.6 12.7 11.3 9.7 15.9M1.5 7.3C5.6 6 11.5 6.2 16.6 8.6M2.4 11.8C6.5 10.7 11.7 11.3 15.6 13.4', sw: 1.15, cut: true },
      { d: 'M9 16.2V19.3M2.4 20.4H15.6', sw: 1.7 },
      { d: circle(9, 20.4, 1.75), fill: true },
    ],
  },

  airplay: {
    sf: 'airplayaudio', weight: 'medium', sfScale: 1.21,
    w: 16.7,
    h: 16.7,
    els: [
      { d: arc(8.35, 7.55, 6.95, 135, 405), sw: 1.6 },
      { d: arc(8.35, 7.55, 3.95, 135, 405), sw: 1.6 },
      { d: 'M8.35 9.75L12.85 16.1H3.85Z', fill: true, sw: 0.9 },
    ],
  },

  backward: {
    sf: 'backward.fill', sfScale: 1.12,
    w: 22.4,
    h: 12.6,
    els: [{ d: 'M21.5 0.95L11.95 6.3L21.5 11.65ZM11.0 0.95L1.4 6.3L11.0 11.65Z', fill: true, sw: 1.3 }],
  },
  forward: {
    sf: 'forward.fill', sfScale: 1.12,
    w: 22.4,
    h: 12.6,
    els: [{ d: 'M0.9 0.95L10.45 6.3L0.9 11.65ZM11.4 0.95L21.0 6.3L11.4 11.65Z', fill: true, sw: 1.3 }],
  },
  pause: {
    sf: 'pause.fill', sfScale: 1.17,
    w: 16.8,
    h: 22.7,
    els: [{ d: `${rrect(0, 0, 6.5, 22.7, 1.8)}${rrect(10.3, 0, 6.5, 22.7, 1.8)}`, fill: true }],
  },

  rotationLock: {
    sf: 'lock.open.rotation', weight: 'medium', sfScale: 1.15,
    type: 'hierarchical',
    w: 35,
    h: 32,
    els: [
      { d: arc(16.6, 16.2, 13.5, 58, 338), sw: 2.3, o: 0.5 },
      { d: 'M25.95 12.9L32.7 10.45L29.85 19.05Z', fill: true, sw: 1, o: 0.5 },
      { d: rrect(8.2, 15.9, 12.4, 9.4, 1.9), fill: true },
      { d: 'M11.2 16.2V12.4A3.55 3.55 0 0 1 18.3 12.4V13.2', sw: 2.2 },
    ],
  },

  mirroring: {
    sf: 'rectangle.on.rectangle', weight: 'medium', sfScale: 1.25,
    type: 'hierarchical',
    w: 31,
    h: 26,
    els: [
      { d: 'M5.8 16.4H4.4A3.5 3.5 0 0 1 0.9 12.9V4.4A3.5 3.5 0 0 1 4.4 0.9H18.9A3.5 3.5 0 0 1 22.4 4.4V6.4', sw: 1.9, o: 0.5 },
      { d: rrect(8.5, 8.7, 21.3, 16.1, 3.5), sw: 2.4 },
    ],
  },

  qr: {
    sf: 'qrcode.viewfinder', weight: 'medium', sfScale: 1.27,
    type: 'hierarchical',
    w: 30,
    h: 30,
    els: [
      {
        d: 'M1.1 8.4V5.3A4.2 4.2 0 0 1 5.3 1.1H8.4M21.6 1.1H24.7A4.2 4.2 0 0 1 28.9 5.3V8.4M28.9 21.6V24.7A4.2 4.2 0 0 1 24.7 28.9H21.6M8.4 28.9H5.3A4.2 4.2 0 0 1 1.1 24.7V21.6',
        sw: 2.1,
        o: 0.55,
      },
      {
        d: `${rrect(8.1, 8.1, 5.9, 5.9, 0.9)}${rrect(9.8, 9.8, 2.5, 2.5, 0.3)}${rrect(16, 8.1, 5.9, 5.9, 0.9)}${rrect(17.7, 9.8, 2.5, 2.5, 0.3)}${rrect(8.1, 16, 5.9, 5.9, 0.9)}${rrect(9.8, 17.7, 2.5, 2.5, 0.3)}`,
        fill: true,
        evenodd: true,
      },
      { d: `${rrect(16, 16, 2, 2, 0.3)}${rrect(19.9, 16, 2, 2, 0.3)}${rrect(17.95, 17.95, 2, 2, 0.3)}${rrect(16, 19.9, 2, 2, 0.3)}${rrect(19.9, 19.9, 2, 2, 0.3)}`, fill: true },
    ],
  },

  flashlight: {
    sf: 'flashlight.off.fill', sfScale: 1.14,
    w: 12,
    h: 28.7,
    els: [
      { d: rrect(0.2, 0, 11.6, 2.7, 1.2), fill: true },
      {
        d: `M0.3 3.7H11.7C11.7 4.3 11.5 4.9 11.2 5.4L9.8 8.4V26.2A2.5 2.5 0 0 1 7.3 28.7H4.7A2.5 2.5 0 0 1 2.2 26.2V8.4L0.8 5.4C0.5 4.9 0.3 4.3 0.3 3.7Z${rrect(4.3, 14.3, 3.4, 7.6, 1.7)}${circle(6, 19.75, 1.05)}`,
        fill: true,
        evenodd: true,
      },
    ],
  },

  // dark mode, drawn to match the Control Center's own glyph layer for layer
  darkMode: {
    svgOnly: true,
    w: 31.7,
    h: 31.7,
    els: [{ d: `${circle(15.85, 15.85, 15.85)}M15.85 4.75A11.1 11.1 0 0 1 15.85 26.95Z${circle(15.85, 15.85, 6.15)}`, fill: true, evenodd: true }],
  },

  lowPower: {
    svgOnly: true,
    w: 37.7,
    h: 18.3,
    els: [
      { d: rrect(1, 1, 32.6, 16.3, 5.2), sw: 2, o: 0.55 },
      { d: 'M35.5 6.3C36.85 6.8 37.6 7.85 37.6 9.15C37.6 10.45 36.85 11.5 35.5 12Z', fill: true, o: 0.55 },
      { d: rrect(4.75, 4.65, 6, 9, 1.7), fill: true },
    ],
  },

  // the Shazam S: two hooks, each one's short arm tucked into the middle of the other's U
  shazam: {
    svgOnly: true,
    w: 29.7,
    h: 33,
    els: [
      {
        d: 'M12.87 2.5L4.74 10.63A7.6 7.6 0 0 0 15.49 21.38L19.73 17.14M16.83 30.5L24.96 22.37A7.6 7.6 0 0 0 14.21 11.62L9.97 15.86',
        sw: 5,
      },
    ],
  },

  sun: {
    sf: 'sun.max.fill', sfScale: 1.19,
    w: 38.7,
    h: 38.7,
    els: [
      { d: circle(19.35, 19.35, 7.4), fill: true },
      { d: sunRays(19.35, 19.35, 12.2, 17.0), sw: 2.75 },
    ],
  },

  // brightness: the core full colour, the rays lighter (SF's hierarchical rendering)
  brightness: {
    sf: 'sun.max.fill', sfScale: 1.22,
    type: 'hierarchical',
    w: 29,
    h: 29,
    els: [
      { d: circle(14.5, 14.5, 6.1), fill: true },
      { d: sunRays(14.5, 14.5, 9.4, 12.9), sw: 2.2, o: 0.5 },
    ],
  },

  volume: {
    sf: 'speaker.wave.3.fill', sfScale: 1.3,
    type: 'hierarchical',
    w: 32.7,
    h: 21.7,
    els: [
      {
        d: 'M1.9 6.6H5.3L11.1 1.25C11.9 0.55 13 1.05 13 2.1V19.6C13 20.65 11.9 21.15 11.1 20.45L5.3 15.1H1.9C1.1 15.1 0.5 14.5 0.5 13.7V8C0.5 7.2 1.1 6.6 1.9 6.6Z',
        fill: true,
      },
      { d: `${arc(13.6, 10.85, 5.6, -38, 38)}${arc(13.6, 10.85, 11.2, -40, 40)}${arc(13.6, 10.85, 16.9, -36, 36)}`, sw: 2.2, o: 0.5 },
    ],
  },

  moon: {
    sf: 'moon.fill', sfScale: 1.2,
    w: 19,
    h: 19,
    els: [{ d: 'M7.4 0.75A9 9 0 1 0 18.25 11.6A8 8 0 0 1 7.4 0.75Z', fill: true }],
  },

  // a note window with a scribble: not a public symbol
  markup: {
    svgOnly: true,
    w: 28.3,
    h: 26.3,
    els: [
      { d: rrect(1.2, 1.2, 25.9, 23.9, 4.6), sw: 2.4 },
      { d: 'M2.4 6.8H25.9V4.9C25.9 3.6 24.9 2.4 23.4 2.4H4.9C3.6 2.4 2.4 3.4 2.4 4.9Z', fill: true },
      {
        d: 'M7.6 18.9C8.3 16.2 9.3 13.4 10.2 13.6C11.1 13.8 10.3 17.6 10.7 18C11.5 16.1 12.6 13.5 13.8 13.8C14.9 14.1 13.9 17.8 14.6 18.2C15.6 16.3 17 13.6 18.2 14C19.4 14.4 18.6 17.7 19.4 18.5C20 19.1 21 18.3 21.6 17.5',
        sw: 1.9,
      },
    ],
  },

  heart: {
    sf: 'heart.fill', sfScale: 1.26,
    w: 16,
    h: 14.3,
    els: [
      {
        d: 'M8 14.05C7.6 14.05 7.2 13.85 6.9 13.55C3.2 10.35 0.4 7.75 0.4 4.65C0.4 2.25 2.2 0.4 4.5 0.4C5.9 0.4 7.2 1.1 8 2.3C8.8 1.1 10.1 0.4 11.5 0.4C13.8 0.4 15.6 2.25 15.6 4.65C15.6 7.75 12.8 10.35 9.1 13.55C8.8 13.85 8.4 14.05 8 14.05Z',
        fill: true,
      },
    ],
  },

  music: {
    svgOnly: true, // the Control Center's page glyph is the beamed pair, not SF's single note
    sf: 'music.note',
    w: 13.7,
    h: 16.7,
    els: [
      { d: 'M5.2 2.6L13.1 0.6V3.6L6.8 5.2V13.6C6.8 15.2 5.4 16.4 3.6 16.4C1.9 16.4 0.6 15.4 0.6 14.1C0.6 12.6 2 11.5 3.7 11.5C4.3 11.5 4.8 11.6 5.2 11.8Z', fill: true },
      { d: 'M13.1 3.6V12.1C13.1 13.7 11.7 14.9 9.9 14.9C8.2 14.9 6.9 13.9 6.9 12.6C6.9 11.1 8.3 10 10 10C10.6 10 11.1 10.1 11.5 10.3V3.9Z', fill: true },
    ],
  },

  home: {
    sf: 'homekit', weight: 'medium', sfScale: 1.2,
    w: 19,
    h: 16.7,
    els: [{ d: 'M1.1 8.9L9.5 1.4L17.9 8.9M3.3 7.1V15.8H15.7V7.1M14.3 5.6V2.4H15.8V6.9M6.2 10.3L9.5 7.6L12.8 10.3V13.4H6.2ZM8.4 10.9H10.6V12.6H8.4Z', sw: 1.5 }],
  },

  antenna: {
    sf: 'antenna.radiowaves.left.and.right', weight: 'medium', sfScale: 1.18,
    w: 17,
    h: 14.3,
    els: [
      { d: circle(8.5, 4.6, 1.65), fill: true },
      { d: `M8.5 5.6V13.6${arc(8.5, 4.9, 4.1, 140, 220)}${arc(8.5, 4.9, 4.1, -40, 40)}${arc(8.5, 4.9, 7.4, 140, 220)}${arc(8.5, 4.9, 7.4, -40, 40)}`, sw: 1.5 },
    ],
  },
  // ---- the Control Center from David's phone, 2026-12-04 --------------------------------------
  // Messages' audio player: the speaker button, skip back and forward 5 s, play
  speaker: {
    sf: 'speaker.wave.2.fill', weight: 'medium', sfScale: 1.12,
    w: 21.4,
    h: 16,
    els: [
      { d: 'M1 5.2H4.3L9.2 1.1C9.9 0.5 11 1 11 1.9V14.1C11 15 9.9 15.5 9.2 14.9L4.3 10.8H1C0.4 10.8 0 10.4 0 9.8V6.2C0 5.6 0.4 5.2 1 5.2Z', fill: true },
      { d: `${arc(11.2, 8, 3.9, -44, 44)}${arc(11.2, 8, 7.9, -50, 50)}`, sw: 1.7 },
    ],
  },
  goBack5: {
    sf: 'gobackward.5', weight: 'medium', sfScale: 1.12,
    w: 20.4,
    h: 21.4,
    els: [
      { d: arc(10.2, 12, 8.4, -88, 208), sw: 1.9 },
      { d: 'M6 3.6L10.6 0.4V6.8Z', fill: true, sw: 0.6 },
      { d: 'M12.3 8.6H8.8L8.4 12C9 11.6 9.7 11.5 10.4 11.6C11.7 11.8 12.6 12.8 12.6 14.1C12.6 15.6 11.5 16.6 10.1 16.6C9.1 16.6 8.3 16.1 7.9 15.3', sw: 1.45 },
    ],
  },
  goForward5: {
    sf: 'goforward.5', weight: 'medium', sfScale: 1.12,
    w: 20.4,
    h: 21.4,
    els: [
      { d: arc(10.2, 12, 8.4, -28, 268), sw: 1.9 },
      { d: 'M14.4 3.6L9.8 0.4V6.8Z', fill: true, sw: 0.6 },
      { d: 'M12.3 8.6H8.8L8.4 12C9 11.6 9.7 11.5 10.4 11.6C11.7 11.8 12.6 12.8 12.6 14.1C12.6 15.6 11.5 16.6 10.1 16.6C9.1 16.6 8.3 16.1 7.9 15.3', sw: 1.45 },
    ],
  },
  play: {
    sf: 'play.fill', sfScale: 1.12,
    w: 18.4,
    h: 20.6,
    els: [{ d: 'M0.8 2.3C0.8 0.9 2.3 0.1 3.5 0.8L17.2 8.8C18.4 9.5 18.4 11.1 17.2 11.8L3.5 19.8C2.3 20.5 0.8 19.7 0.8 18.3Z', fill: true }],
  },
  // the volume slider's output: a speaker, drawn in the slider's blue
  hifispeaker: {
    sf: 'hifispeaker.fill', sfScale: 1.1,
    w: 14,
    h: 21,
    els: [{ d: `${rrect(0, 0, 14, 21, 3.4)}${circle(7, 5.6, 2.5)}${circle(7, 5.6, 1)}${circle(7, 14.3, 4.4)}${circle(7, 14.3, 2)}`, fill: true, evenodd: true }],
  },
  // the round buttons new to this layout
  silent: {
    sf: 'bell.slash.fill', sfScale: 1.1,
    w: 22.4,
    h: 24,
    els: [
      { d: 'M11.2 2.2C7.3 2.2 4.8 5.1 4.8 9V13.4L2.9 16.3C2.4 17.1 2.9 18 3.8 18H18.6C19.5 18 20 17.1 19.5 16.3L17.6 13.4V9C17.6 5.1 15.1 2.2 11.2 2.2ZM8.6 19.4C9 20.9 10 21.8 11.2 21.8C12.4 21.8 13.4 20.9 13.8 19.4Z', fill: true },
      { d: 'M2.6 1.6L20 22.6', sw: 1.9 },
    ],
  },
  record: {
    sf: 'record.circle', weight: 'medium', sfScale: 1.1,
    type: 'hierarchical',
    w: 32,
    h: 32,
    els: [
      { d: circle(16, 16, 14.6), sw: 2.6, o: 0.5 },
      { d: circle(16, 16, 6.9), fill: true },
    ],
  },
  timer: {
    sf: 'timer', weight: 'medium', sfScale: 1.1,
    type: 'hierarchical',
    w: 35,
    h: 35,
    els: [
      { d: arc(17.5, 18.2, 15.6, -78, 258), sw: 2.8, o: 0.5 },
      { d: 'M17.5 1.1V6.1', sw: 2.8, o: 0.5 },
      { d: 'M15.4 20.4L9.3 10.6L19.6 16.2A2.9 2.9 0 0 1 15.4 20.4Z', fill: true },
    ],
  },
  translate: {
    sf: 'translate', weight: 'medium', sfScale: 1.1,
    w: 35.4,
    h: 25.6,
    els: [
      { d: 'M4 1H16.2C17.9 1 19.2 2.3 19.2 4V12.2C19.2 13.9 17.9 15.2 16.2 15.2H8.4L4.6 18.6V15.2H4C2.3 15.2 1 13.9 1 12.2V4C1 2.3 2.3 1 4 1Z', sw: 1.8, o: 0.5 },
      { d: 'M6.4 12.1L10.1 3.7L13.8 12.1M7.6 9.5H12.6', sw: 1.7, o: 0.5 },
      { d: 'M19.2 7.4H31.4C33.1 7.4 34.4 8.7 34.4 10.4V18.6C34.4 20.3 33.1 21.6 31.4 21.6H30.8V24.9L27 21.6H19.2C17.5 21.6 16.2 20.3 16.2 18.6V10.4C16.2 8.7 17.5 7.4 19.2 7.4Z', fill: true },
    ],
  },
  // Vehicle Motion Cues: a car seen from the front, the dots it shows round the screen's edges
  vehicle: {
    svgOnly: true,
    w: 32,
    h: 26.5,
    els: [
      { d: `${circle(1.5, 3.5, 1.5)}${circle(1.5, 9.8, 1.5)}${circle(1.5, 16.1, 1.5)}${circle(1.5, 22.4, 1.5)}${circle(6.5, 6.6, 1.3)}${circle(6.5, 13, 1.3)}${circle(6.5, 19.3, 1.3)}${circle(16.4, 1.4, 1.3)}${circle(24.4, 1.4, 1.3)}`, fill: true },
      {
        d: 'M12.7 12.6L14.8 7.9C15.1 7.2 15.8 6.8 16.5 6.8H24.3C25 6.8 25.7 7.2 26 7.9L28.1 12.6H29C29.9 12.6 30.6 13.3 30.6 14.2V21.2C30.6 22.1 29.9 22.8 29 22.8H28.4V24.6C28.4 25.4 27.8 26 27 26H25.8C25 26 24.4 25.4 24.4 24.6V22.8H16.4V24.6C16.4 25.4 15.8 26 15 26H13.8C13 26 12.4 25.4 12.4 24.6V22.8H11.8C10.9 22.8 10.2 22.1 10.2 21.2V14.2C10.2 13.3 10.9 12.6 11.8 12.6ZM15.4 12.6H25.4L24 9.4H16.8Z' +
          circle(13.9, 17.5, 1.55) + circle(26.9, 17.5, 1.55),
        fill: true,
        evenodd: true,
      },
    ],
  },
  // the lock screen's camera button: a filled body with its hump, the lens cut out as a ring
  camera: {
    sf: 'camera.fill', sfScale: 1.12,
    w: 24,
    h: 19.4,
    els: [
      { d: `${rrect(0, 3.8, 24, 15.6, 3.4)}M7.4 4L8.8 1.5Q9.25 0.75 10.1 0.75H13.9Q14.75 0.75 15.2 1.5L16.6 4Z${circle(12, 11.5, 5.1)}`, fill: true, evenodd: true },
      { d: circle(12, 11.5, 3.2), fill: true },
    ],
  },
  // the prototype's "hide the controls" button: an eye, struck through
  eyeSlash: {
    sf: 'eye.slash', weight: 'medium', sfScale: 1.1,
    w: 21,
    h: 17,
    els: [
      { d: 'M1.4 8.5C3.9 4.2 7.1 2.1 10.5 2.1C13.9 2.1 17.1 4.2 19.6 8.5C17.1 12.8 13.9 14.9 10.5 14.9C7.1 14.9 3.9 12.8 1.4 8.5Z', sw: 1.6 },
      { d: circle(10.5, 8.5, 2.7), fill: true },
      { d: 'M3.3 1.2L17.7 15.8', sw: 1.7 },
    ],
  },
}
