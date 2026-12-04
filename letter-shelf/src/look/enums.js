// The handful of Skia enum values the look code needs, as plain numbers, so the module runs
// unchanged on React Native Skia (the app), on CanvasKit (the browser studio) and in Node.
// look.test.mjs checks every value against React Native Skia's own enums.

export const TileMode = { Clamp: 0, Repeat: 1, Mirror: 2, Decal: 3 }
export const FilterMode = { Nearest: 0, Linear: 1 }
export const MipmapMode = { None: 0, Nearest: 1, Linear: 2 }
export const BlendMode = { Clear: 0, SrcOver: 3, SrcIn: 5, DstIn: 6, DstOut: 8, SrcATop: 9, Plus: 12, Modulate: 13, Screen: 14, Overlay: 15, Multiply: 24 }
export const PaintStyle = { Fill: 0, Stroke: 1 }
export const ClipOp = { Difference: 0, Intersect: 1 }
export const PathOp = { Difference: 0, Intersect: 1, Union: 2, XOR: 3, ReverseDifference: 4 }
export const BlurStyle = { Normal: 0, Solid: 1, Outer: 2, Inner: 3 }
export const TextAlign = { Left: 0, Right: 1, Center: 2, Justify: 3 }
export const FontSlant = { Upright: 0, Italic: 1 }
