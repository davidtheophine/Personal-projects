import { useId } from "react"

/**
 * The machine, front-on, printed in one ink: the smoked-glass hopper as a screen (it's tinted glass), the clear tank
 * behind as a line, the column solid, the one round control knocked out with its ring, the glass carafe as a line on
 * a flat base. `state`: searching (all screen, not found yet), found (printed), connected (the ring lit: drawn full).
 */
export function Machine({ state, size = 200 }: { state: "searching" | "found" | "connected"; size?: number }) {
  const id = useId().replace(/:/g, "")
  const solid = state === "searching" ? `url(#s${id})` : "currentColor"
  const w = size * 0.6
  return (
    <svg width={w} height={size} viewBox="0 0 120 200" fill="none" aria-hidden>
      <defs>
        <pattern id={`s${id}`} patternUnits="userSpaceOnUse" width="3.2" height="3.2">
          {[[0, 0], [3.2, 0], [0, 3.2], [3.2, 3.2], [1.6, 1.6]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r=".55" fill="currentColor" />
          ))}
        </pattern>
        <mask id={`m${id}`}>
          <rect width="120" height="200" fill="white" />
          {/* the recess the carafe stands in */}
          <rect x="40" y="108" width="40" height="64" rx="3" fill="black" />
          {/* the control */}
          <circle cx="60" cy="80" r="11" fill="black" />
          {state === "connected" && <circle cx="60" cy="80" r="15.5" fill="none" stroke="black" strokeWidth="3" />}
        </mask>
      </defs>
      {/* the clear tank, behind */}
      <rect x="24" y="56" width="72" height="46" rx="6" stroke="currentColor" strokeWidth="1.5" />
      {/* the smoked-glass hopper and its lid */}
      <path d="M36 14 H84 L78 50 H42 Z" fill={`url(#s${id})`} />
      <rect x="33" y="8" width="54" height="6" rx="3" fill={solid} />
      {/* the column, with its recess and control cut out */}
      <rect x="34" y="50" width="52" height="128" rx="8" fill={solid} mask={`url(#m${id})`} />
      {/* the carafe */}
      <path d="M46 126 H70 L72 168 H44 Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M70.5 134 h3 a2.5 2.5 0 0 1 2.5 2.5 v13 a2.5 2.5 0 0 1 -2.5 2.5 h-2.5" stroke="currentColor" strokeWidth="1.5" />
      {/* the flat base */}
      <rect x="22" y="178" width="76" height="8" rx="2" fill={solid} />
    </svg>
  )
}
