// Single source of truth for the card's dimensions + finishes.
// Renderer-agnostic numbers so the 3D scene, the 2D compositor, and print
// export all agree on proportions.

// Trading-card proportions: 63mm x 88mm (portrait), ratio w/h ≈ 0.716.
// 3D units keep the long edge ~3.35 (matching the metal-card scene scale).
export const CARD = {
  width: 2.4,
  height: 3.35,
  radius: 0.16,
  depth: 0.05,
  inset: 0.02, // face overlay inset from the beveled rim
  // Resting pose: a slight top-back tilt to catch the overhead light.
  homeTiltX: 0.12,
  homeTiltY: 0,
} as const

// Aspect ratio (width / height) — the compositor authors at this ratio.
export const CARD_ASPECT = CARD.width / CARD.height // ≈ 0.716

// Live 3D texture size (portrait). Kept modest for fast rebuilds.
export const TEXTURE_SIZE = { w: 1024, h: Math.round(1024 / CARD_ASPECT) } // 1024 x 1430

// Print: 63x88mm @ 300 DPI trim, +3mm bleed all round.
const MM_TO_PX = (mm: number, dpi = 300) => Math.round((mm * dpi) / 25.4)
export const PRINT = {
  dpi: 300,
  trim: { w: MM_TO_PX(63), h: MM_TO_PX(88) },        // 744 x 1039
  bleed: { w: MM_TO_PX(69), h: MM_TO_PX(94) },        // 815 x 1110 (3mm each side)
  bleedFrac: MM_TO_PX(3) / MM_TO_PX(63),              // bleed as fraction of trim width
}

export type Finish = "matte" | "glossy" | "holo"

// Finish -> MeshPhysicalMaterial surface params for the card faces + body.
export interface FinishPreset {
  label: string
  metalness: number
  roughness: number
  clearcoat: number
  clearcoatRoughness: number
  envMapIntensity: number
  holo: boolean
}

export const FINISHES: Record<Finish, FinishPreset> = {
  matte: {
    label: "Matte",
    metalness: 0.0,
    roughness: 0.9,
    clearcoat: 0.0,
    clearcoatRoughness: 0.6,
    envMapIntensity: 0.25,
    holo: false,
  },
  glossy: {
    label: "Glossy",
    metalness: 0.0,
    roughness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    envMapIntensity: 0.6,
    holo: false,
  },
  holo: {
    label: "Holographic",
    metalness: 0.5,
    roughness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.2,
    holo: true,
  },
}

export const FINISH_ORDER: Finish[] = ["matte", "glossy", "holo"]

export const MOTION = {
  tiltStrength: 1,
  parallax: 0.32,
  smooth: 0.26, // tilt follow damping (lower = snappier)
  flip: 0.16, // flip damping
  sweep: 1.0, // environment sweep from tilt
  idle: 0.03,
  idleSpeed: 0.13,
}

export const POST = {
  postFX: true,
  bloom: 0.18,
  vignette: 0.42,
}
