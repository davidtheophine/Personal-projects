// The crossover's cuts for a band split, read off a pattern's settings (patterns/design.js): one cut
// between each pair of neighbouring plates, low to high, so plate 1 hears below the first cut and
// the last plate above the last.
//
//   two plates    one cut, half-way (in pitch) between xoverLo and xoverHi
//   three         xoverLo and xoverHi
//   four          xoverLo, xoverMid and xoverHi. An unset middle cut (0), or one that no longer lies
//                 between the other two, is half-way between them, as it was before it could be set
//
// The rig (rigChain.js, through design.js rigSpec) and the twin (twin.js rigPartials) both cut here.
export function crossovers(d) {
  const n = d.split === 'none' ? 1 : d.plates
  if (n <= 1) return []
  const lo = d.xoverLo
  const hi = Math.max(lo, d.xoverHi)
  const half = Math.sqrt(lo * hi)
  if (n === 2) return [half]
  if (n === 3) return [lo, hi]
  const mid = d.xoverMid
  return [lo, mid > lo && mid < hi ? mid : half, hi]
}
