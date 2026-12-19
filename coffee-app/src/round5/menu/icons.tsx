/**
 * The menu's icons: Lucide's outlines (lucide.dev), drawn here so Figma gets the same vectors. 24 on a 1.75 stroke in
 * the main rows, 20 in the foot's. Each names its page, never decoration
 */
const Svg = ({ size, children }: { size: number; children: React.ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
)

/** Coffees: a coffee bean, an oval with its S-shaped crease, tilted (his "make this a coffee bean": Lucide's "bean" is a
 * kidney bean). Drawn here, on Lucide's 24 grid and 1.75 stroke, so it sits with the others */
export const BeanIcon = ({ size = 24 }: { size?: number }) => (
  <Svg size={size}>
    <g transform="rotate(40 12 12)">
      <ellipse cx="12" cy="12" rx="6.25" ry="9.25" />
      <path d="M12 2.9c-2.1 2.9-2.1 6.1 0 9.1s2.1 6.2 0 9.1" />
    </g>
  </Svg>
)
/** Your brews: Lucide "calendar-clock" */
export const BrewsIcon = ({ size = 24 }: { size?: number }) => (
  <Svg size={size}>
    <path d="M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5" />
    <path d="M16 2v4" />
    <path d="M8 2v4" />
    <path d="M3 10h5" />
    <path d="M17.5 17.5 16 16.3V14" />
    <circle cx="16" cy="16" r="6" />
  </Svg>
)
/** Care: Lucide "droplet" */
export const CareIcon = ({ size = 24 }: { size?: number }) => (
  <Svg size={size}>
    <path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z" />
  </Svg>
)
/** What the taste means: Lucide "book-open" */
export const GuideIcon = ({ size = 24 }: { size?: number }) => (
  <Svg size={size}>
    <path d="M12 7v14" />
    <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
  </Svg>
)
/** Settings: Lucide "settings" */
export const GearIcon = ({ size = 24 }: { size?: number }) => (
  <Svg size={size}>
    <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
    <circle cx="12" cy="12" r="3" />
  </Svg>
)
