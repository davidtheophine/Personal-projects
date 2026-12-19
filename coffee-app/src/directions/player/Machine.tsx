/**
 * Ondo, front on: smoked-glass hopper (its beans show the level), the column, the clear tank behind, one round control
 * whose thin ring lights only for state, and the carafe on a flat base. Nothing else on it.
 */
export function Machine({ ring = "off", width = 120 }: { ring?: "off" | "search" | "on"; width?: number }) {
  const h = (width * 204) / 120
  return (
    <svg viewBox="0 0 120 204" width={width} height={h} aria-hidden style={{ display: "block", overflow: "visible" }}>
      <ellipse cx="57" cy="197" rx="44" ry="2.6" fill="rgb(0 0 0 / 0.22)" />
      <ellipse cx="57" cy="197" rx="56" ry="6" fill="rgb(0 0 0 / 0.05)" />
      {/* the tank, behind: clear, its water showing the level from the side */}
      <rect x="74" y="34" width="27" height="118" rx="6" fill="rgb(222 228 233 / 0.7)" stroke="rgb(120 128 136 / 0.45)" strokeWidth="0.7" />
      <rect x="75" y="82" width="25" height="69" rx="5" fill="rgb(176 196 212 / 0.6)" />
      <line x1="97.5" y1="38" x2="97.5" y2="146" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="0.7" />
      {/* the hopper: smoked glass, beans inside */}
      <path d="M27 9 Q27 6 30 6 H82 Q85 6 85 9 L80 42 H32 Z" fill="rgb(38 38 42 / 0.82)" />
      <path d="M33 30 Q56 24 79 30 L80 42 H32 Z" fill="rgb(22 18 16 / 0.9)" />
      {[36, 43, 50, 57, 64, 71, 76, 40, 47, 54, 61, 68].map((x, i) => (
        <ellipse key={i} cx={x} cy={i < 7 ? 34 : 38.5} rx="2.6" ry="1.6" fill="rgb(60 48 42 / 0.9)" transform={`rotate(${i * 37} ${x} ${i < 7 ? 34 : 38.5})`} />
      ))}
      <line x1="30.5" y1="9" x2="34.5" y2="40" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="0.8" />
      {/* the column */}
      <rect x="25" y="42" width="62" height="148" rx="8" fill="#E7E7E9" />
      <rect x="25" y="42" width="62" height="148" rx="8" fill="none" stroke="rgb(0 0 0 / 0.08)" strokeWidth="0.7" />
      <line x1="29" y1="44" x2="83" y2="44" stroke="#FFFFFF" strokeWidth="0.8" />
      {/* the one control: press to brew, turn to adjust; its ring lights for state */}
      <circle cx="56" cy="82" r="12.5" fill="#1B1B1D" />
      <circle cx="56" cy="82" r="10.4" fill="none" stroke="rgb(255 255 255 / 0.07)" strokeWidth="0.8" />
      {ring === "off" && <circle cx="56" cy="82" r="15.6" fill="none" stroke="rgb(0 0 0 / 0.14)" strokeWidth="1.1" />}
      {ring === "on" && <circle cx="56" cy="82" r="15.6" fill="none" stroke="#141414" strokeWidth="1.6" />}
      {ring === "search" && (
        <>
          <circle cx="56" cy="82" r="15.6" fill="none" stroke="rgb(0 0 0 / 0.14)" strokeWidth="1.1" />
          <circle cx="56" cy="82" r="15.6" fill="none" stroke="#141414" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="24 98" transform="rotate(-90 56 82)" />
        </>
      )}
      {/* the bay, and the carafe on the base */}
      <rect x="35" y="112" width="42" height="72" rx="6" fill="#2A2A2D" />
      <rect x="49" y="112" width="14" height="4" rx="1.5" fill="#3A3A3E" />
      <path d="M41 136 Q41 128 46 128 H66 Q71 128 71 136 V176 Q71 182 65 182 H47 Q41 182 41 176 Z" fill="rgb(255 255 255 / 0.1)" stroke="rgb(255 255 255 / 0.55)" strokeWidth="0.8" />
      <path d="M71 140 Q78 140 78 148 V162 Q78 168 71 168" fill="none" stroke="rgb(255 255 255 / 0.5)" strokeWidth="1.4" />
      <line x1="44.5" y1="134" x2="44.5" y2="176" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="0.8" />
      <rect x="22" y="184" width="68" height="8" rx="3" fill="#D6D6D9" />
    </svg>
  )
}
