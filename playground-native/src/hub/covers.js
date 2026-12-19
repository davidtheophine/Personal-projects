// Covers are screenshots of each prototype's first screen, made by
// `npm run covers` into assets/covers/ (gitignored: two of them show album
// art). The generated index is optional: until it exists, cards are plain.
let generated = {}
try {
  generated = require('../../assets/covers/covers.generated.js').default ?? {}
} catch {
  generated = {}
}

export function coverFor(id) {
  return generated[id] ?? null
}
