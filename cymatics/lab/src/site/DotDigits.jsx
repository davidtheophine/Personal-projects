// Numbers on the display, as grains on a 5×7 grid: the display's one specific detail, an echo of the
// salt. Unlit dots stay faintly there, as on a real dot-matrix screen.
//
//   <DotDigits text="0:12" dot={2} pitch={2.75} />
const GLYPHS = {
  0: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  1: ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  3: ['#####', '...#.', '..#..', '...#.', '....#', '#...#', '.###.'],
  4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  6: ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
  7: ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  9: ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
  ':': ['.', '.', '#', '.', '#', '.', '.'],
  '−': ['....', '....', '....', '####', '....', '....', '....'],
  ' ': ['..', '..', '..', '..', '..', '..', '..'],
}

/** The dots for a string: [{ x, y, on }] in grid units, and its width in columns. */
export function dotsOf(text) {
  const dots = []
  let x = 0
  for (const ch of String(text)) {
    const g = GLYPHS[ch] ?? GLYPHS[' ']
    for (let r = 0; r < 7; r++) for (let c = 0; c < g[r].length; c++) dots.push({ x: x + c, y: r, on: g[r][c] === '#' })
    x += g[0].length + 1
  }
  return { dots, cols: Math.max(0, x - 1) }
}

export default function DotDigits({ text, dot = 2, pitch = 2.75, className = '', label }) {
  const { dots, cols } = dotsOf(text)
  const w = (cols - 1) * pitch + dot
  const h = 6 * pitch + dot
  const r = dot / 2
  return (
    <svg className={`dots ${className}`} width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label ?? text}>
      {dots.map((d, i) => (
        <circle key={i} cx={r + d.x * pitch} cy={r + d.y * pitch} r={r} className={d.on ? 'on' : 'off'} />
      ))}
    </svg>
  )
}
