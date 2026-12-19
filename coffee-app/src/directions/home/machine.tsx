import { ATTN, brewColour, RUBY, RUBY_DARK } from "./art"
import s from "./home.module.css"

/**
 * Ondo, front view: upright and symmetric, every part doing a job. A smoked-glass hopper on top (the beans show their
 * level), the clear tank behind (it shows past both sides of the column, its water visible), one round control with
 * its thin state ring (lit only for state), the brew head, the glass carafe on the flat base. Lit from the upper left.
 */
export function Machine({
  width = 120,
  water = 0.7,
  beans = 0.4,
  carafe = 0,
  ring = "off",
  progress = 0,
  strength = 0.5,
  dark,
}: {
  width?: number
  water?: number
  beans?: number
  carafe?: number
  ring?: "off" | "lit" | "attention"
  progress?: number
  strength?: number
  dark?: boolean
}) {
  const uid = `m${Math.round(width)}${ring}${Math.round(carafe * 100)}${Math.round(water * 100)}${Math.round(strength * 10)}${dark ? "d" : ""}`
  const h = width * (196 / 140)
  const tankTop = 58
  const tankBot = 176
  const wy = tankBot - (tankBot - tankTop - 8) * Math.max(0, Math.min(1, water))
  const beanTop = 47 - 36 * Math.max(0, Math.min(1, beans))
  const cTop = 138
  const cBot = 182
  const cy = cBot - (cBot - cTop - 6) * Math.max(0, Math.min(1, carafe))
  const liquid = brewColour(strength)
  const R = 13.5
  const C = 2 * Math.PI * R
  const line = dark ? "rgba(255,255,255,.32)" : "rgba(0,0,0,.26)"
  const jug = `M51 ${cTop} h38 l2.5 34 a10 10 0 0 1 -10 10 h-23 a10 10 0 0 1 -10 -10 Z`
  return (
    <svg width={width} height={h} viewBox="0 0 140 196" className={s.machine} aria-hidden>
      <defs>
        <linearGradient id={`${uid}body`} x1="0" x2="1">
          <stop offset="0" stopColor={dark ? "#3a3a3d" : "#d2d2d6"} />
          <stop offset="0.3" stopColor={dark ? "#5c5c60" : "#f7f7f8"} />
          <stop offset="0.72" stopColor={dark ? "#47474b" : "#e6e6e9"} />
          <stop offset="1" stopColor={dark ? "#2a2a2d" : "#c6c6cb"} />
        </linearGradient>
        <linearGradient id={`${uid}smoke`} x1="0" x2="1">
          <stop offset="0" stopColor="#1e1e21" stopOpacity="0.9" />
          <stop offset="0.3" stopColor="#47474c" stopOpacity="0.74" />
          <stop offset="1" stopColor="#18181b" stopOpacity="0.94" />
        </linearGradient>
        <linearGradient id={`${uid}tank`} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity={dark ? 0.12 : 0.7} />
          <stop offset="0.5" stopColor="#fff" stopOpacity={dark ? 0.03 : 0.25} />
          <stop offset="1" stopColor="#fff" stopOpacity={dark ? 0.1 : 0.6} />
        </linearGradient>
        <linearGradient id={`${uid}knob`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor={dark ? "#77777b" : "#ffffff"} />
          <stop offset="1" stopColor={dark ? "#3a3a3d" : "#d3d3d8"} />
        </linearGradient>
        <linearGradient id={`${uid}coffee`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={liquid} stopOpacity="0.85" />
          <stop offset="1" stopColor={liquid} />
        </linearGradient>
        <clipPath id={`${uid}tankclip`}>
          <rect x="12" y={tankTop} width="116" height={tankBot - tankTop} rx="10" />
        </clipPath>
        <clipPath id={`${uid}jug`}>
          <path d={jug} />
        </clipPath>
        <filter id={`${uid}contact`} x="-20%" y="-300%" width="140%" height="700%">
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
      </defs>
      {/* contact shadow where the base meets the counter */}
      <rect x="24" y="191" width="92" height="3" rx="1.5" fill="#000" opacity={dark ? 0.55 : 0.3} filter={`url(#${uid}contact)`} />
      {/* the clear tank behind */}
      <g clipPath={`url(#${uid}tankclip)`}>
        <rect x="12" y={tankTop} width="116" height={tankBot - tankTop} fill={`url(#${uid}tank)`} />
        <rect x="12" y={wy} width="116" height={tankBot - wy} fill={ring === "attention" ? ATTN : "#6aaee8"} opacity={ring === "attention" ? 0.42 : dark ? 0.32 : 0.3} />
        <rect x="12" y={wy} width="116" height="1" fill="#fff" opacity="0.8" />
      </g>
      <rect x="12.4" y={tankTop + 0.4} width="115.2" height={tankBot - tankTop - 0.8} rx="9.6" fill="none" stroke={dark ? "rgba(255,255,255,.22)" : "rgba(0,0,0,.13)"} strokeWidth="0.8" />
      {/* the hopper: smoked glass, a little wider at the mouth; the beans show their level */}
      <path d="M38 9h64l-4.5 41h-55Z" fill={`url(#${uid}smoke)`} />
      <path d={`M${38 + (beanTop - 9) * 0.11 + 1.2} ${beanTop}h${64 - 2 * (beanTop - 9) * 0.11 - 2.4}l${-(50 - beanTop) * 0.11} ${50 - beanTop}h-${55 - 2.4 + 0.2}Z`} fill="#0d0908" opacity="0.6" />
      <path d="M43 14l3 32" stroke="#fff" strokeOpacity="0.28" strokeWidth="1.4" strokeLinecap="round" />
      <rect x="36" y="3" width="68" height="6.5" rx="3" fill={dark ? "#4a4a4e" : "#2c2c2f"} />
      {/* the column */}
      <path d="M32 64a18 18 0 0 1 18-18h40a18 18 0 0 1 18 18v122a4 4 0 0 1-4 4H36a4 4 0 0 1-4-4Z" fill={`url(#${uid}body)`} />
      <path d="M32.5 64A17.5 17.5 0 0 1 50 46.5h40A17.5 17.5 0 0 1 107.5 64" fill="none" stroke="#fff" strokeOpacity={dark ? 0.2 : 0.85} />
      {/* the round control: press to brew, turn to adjust; the ring lights only for state */}
      <circle cx="70" cy="82" r={R} fill="none" stroke={ring === "off" ? (dark ? "rgba(255,255,255,.12)" : "rgba(0,0,0,.09)") : ring === "attention" ? ATTN : dark ? RUBY_DARK : RUBY} strokeOpacity={ring === "lit" ? 0.2 : 1} strokeWidth="1.8" />
      {ring === "lit" && <circle cx="70" cy="82" r={R} fill="none" stroke={dark ? RUBY_DARK : RUBY} strokeWidth="2" strokeLinecap="round" strokeDasharray={`${C * Math.max(0.02, progress)} ${C}`} transform="rotate(-90 70 82)" />}
      <circle cx="70" cy="82" r="10.5" fill="#000" opacity="0.1" transform="translate(0 0.8)" />
      <circle cx="70" cy="82" r="10.5" fill={`url(#${uid}knob)`} />
      <circle cx="70" cy="82" r="10.1" fill="none" stroke="#000" strokeOpacity="0.1" strokeWidth="0.7" />
      {/* the recess, the brew head over the carafe */}
      <path d="M42 128a8 8 0 0 1 8-8h40a8 8 0 0 1 8 8v58H42Z" fill={dark ? "#1a1a1c" : "#bfbfc4"} />
      <path d="M42.5 128a7.5 7.5 0 0 1 7.5-7.5h40a7.5 7.5 0 0 1 7.5 7.5" fill="none" stroke="#000" strokeOpacity="0.2" />
      <rect x="60" y="120.5" width="20" height="5.5" rx="2" fill={dark ? "#0c0c0e" : "#98989e"} />
      {/* the carafe: glass, its coffee to the brewed level */}
      <g clipPath={`url(#${uid}jug)`}>
        <rect x="46" y={cTop} width="50" height={cBot - cTop + 10} fill="#fff" opacity={dark ? 0.08 : 0.5} />
        {carafe > 0 && <rect x="46" y={cy} width="50" height={cBot - cy + 10} fill={`url(#${uid}coffee)`} />}
        {carafe > 0 && <rect x="46" y={cy} width="50" height="1" fill="#fff" opacity="0.4" />}
      </g>
      <rect x="49" y={cTop - 3} width="42" height="5" rx="1.6" fill={dark ? "#3a3a3d" : "#2c2c2f"} />
      <path d={jug} fill="none" stroke={line} strokeWidth="0.9" />
      <path d="M91.6 150h3.4a3.4 3.4 0 0 1 3.4 3.4v12a3.4 3.4 0 0 1-3.4 3.4h-2.4" fill="none" stroke={line} strokeWidth="1.6" />
      <path d="M55 145v26" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.3" strokeLinecap="round" />
      {/* the flat base */}
      <rect x="26" y="184" width="88" height="8" rx="3" fill={dark ? "#2a2a2d" : "#dcdce0"} />
      <rect x="26" y="184" width="88" height="1" fill="#fff" opacity={dark ? 0.12 : 0.85} />
    </svg>
  )
}
