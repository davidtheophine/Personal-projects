/**
 * Night's variables, for the SVG parts (night.module.css holds the same values as custom properties, which is what
 * the HTML parts read). One collection in Figma, `night`, one mode.
 */
export const N = {
  /** the screen: OLED off */
  ground: "#000000",
  /** a sheet, the pull-up, the coffee's tile */
  s1: "#0E0E0E",
  /** an open cup in the ring, a segmented track */
  s2: "#171717",
  /** a dark button, the segmented thumb */
  s3: "#232323",
  /** hairlines: the ring with nothing live */
  line: "#2C2C2C",
  /** the one white focus: titles, the figure, this brew's cups, the primary pill */
  ink1: "#F2F2F2",
  /** body */
  ink2: "#A6A6A6",
  /** meta, units */
  ink3: "#707070",
  /** faint: disabled, past the water */
  ink4: "#474747",
  /** water, and only water */
  water: "#4C9BFF",
  /** the low-water shortfall, and only that: a clear red */
  short: "#FF3B42",
  /** words on the primary pill */
  onFocus: "#0A0A0A",
} as const

export const MOTION = {
  /** any press: in within 120 ms */
  press: { type: "spring" as const, stiffness: 600, damping: 40 },
  /** a cup changing what it shows */
  cup: { duration: 0.22, ease: [0.2, 0, 0, 1] as [number, number, number, number] },
  /** words changing in place */
  fade: { duration: 0.16, ease: [0.2, 0, 0, 1] as [number, number, number, number] },
}

export const cupsWord = (n: number) => `${n} ${n === 1 ? "cup" : "cups"}`
