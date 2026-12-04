// The code panels' excerpts: [file in letter-shelf/, a line to start at, a line to end at, lines
// more after it]. Cut from the real files at build time (vite.config.js), so the page always
// shows the code as it is; a marker that's gone fails the build rather than showing stale code.
export const EXCERPTS = {
  // the dial
  'dial-curved': ['src/render/dial.js', 'function curvedName(', 'c.drawTextBlob(Skia.TextBlob.MakeFromRSXformGlyphs', 1],
  'dial-ruler': ['src/lib/dial.js', 'export function rulerTicks(', '=return out', 1],
  'dial-hold': ['src/components/CategoryDial.jsx', 'const hold = Gesture.Pan()', "api.rulerTo(U0.get() + eSum.get())", 1],
  // the strips
  'piece-matrix': ['src/lib/homography.js', 'export function pieceMatrix(', 'return [1, b, tx - b * v0', 1],
  'paint-order': ['src/lib/fold.js', 'export function paintOrder(', '=return order', 1],
  'creases': ['src/lib/sheetFold.js', 'for (let k = 1; k < K; k++) {', "out.push({ v: k * panel, phi: Math.PI * shut", 1],
  'fold-opens': ['src/lib/sheetFold.js', 'export function foldOpens(f, K)', '=return out', 1],
  // the paper
  'ink-into-paper': ['src/look/material.js', '// --- the ink, printed INTO the paper', 'col = mix(col, col * ic, density);', 0],
  'die': ['src/look/material.js', "// a die's shoulder", 'return smoothstep(0.12, 0.88, a);', 1],
  'glare': ['src/look/material.js', '// and a highlight never blows out', 'col = min(col, float3(0.86)', 0],
  'through': ['src/look/material.js', 'float fine = fbm(q * 0.21 + seed * 4.0 + 17.0);', 'alpha *= mix(clamp(1.0 - through', 0],
  // the flap and the frost
  'flap-angle': ['src/lib/flapBend.js', 'export function flapAngle(', 'return Math.min(Math.PI, Math.max(0, theta + k * (g - 2 / 3) - memory))', 1],
  'frost-under': ['src/lib/frost.js', 'export function frostUnder(', 'c.restore()', 2],
  // the stamps
  'vis': ['src/look/artPrint.js', '// how much of a structure pitch pt across', 'float vis(float pitch)', 0],
  'halftone': ['src/look/artPrint.js', '// a halftone dot covering cov of its cell', 'return smoothstep(t - aa, t + aa, s);', 1],
  'rosette': ['src/look/artPrint.js', 'float dc = halftone(p + r, cc, 0.2618, pitch);', 'return half4(half3(paper * mix(t, dots, v * 0.6)), 1.0);', 0],
  'stamp-words': ['src/look/posterArtworks.js', 'export function stampWords(P, mail, a) {', 'imprint: P.imprint === false', 2],
  'rights': ['scripts/lib/museums.mjs', 'export function rightsOf(w) {', "return { ok: true, note: w.died ?", 1],
  'torn': ['src/look/stamps.js', 'const j = (k) => {', 'c.drawPath(b.build(), punch)', 0],
  // the motion
  'close-times': ['src/lib/sheetMotion.js', 'export function sheetCloseTimes() {', 'total: 990,', 2],
  'release': ['src/lib/sheetMotion.js', '// A critically damped spring released toward 1', 'return spring(ms, settle, 1) / spring(settle, settle, 1)', 1],
  'throw': ['src/lib/spring.js', 'export function throwTarget(', 'return Math.round(Math.max(start - throwMax', 1],
  'stack-pose': ['src/lib/cylinder.js', '// the spine round the drum', 'z0: r * Math.cos(a) - R,', 0],
  'curled': ['src/lib/cylinder.js', 'export function curledStrips(', 'return { strips, tip: { y, z, theta: th } }', 1],
  'shred': ['src/render/shred.js', 'const ease = (1 - Math.exp(-k * tau)) / k', 'const y = p0.y + vt * tau + (vy0 - vt) * ease', 0],
}
