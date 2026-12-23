import type { Transition } from 'motion/react';

/**
 * Shared spring presets (Apple-style: crisp, low bounce, short visual duration).
 * Keep bounce in 0.05–0.25 for UI. Reduced motion is handled by <MotionConfig
 * reducedMotion="user"> at the island root, which collapses these to instant.
 */
export const spring: Record<'menuOpen' | 'menuClose' | 'active' | 'toggle', Transition> = {
  menuOpen: { type: 'spring', duration: 0.42, bounce: 0.22 },
  menuClose: { type: 'spring', duration: 0.3, bounce: 0.05 },
  active: { type: 'spring', duration: 0.4, bounce: 0.16 },
  toggle: { type: 'spring', duration: 0.35, bounce: 0.25 },
};

/** Strong UI easings (matching --ease-* tokens) for non-spring tweens. */
export const ease = {
  out: [0.23, 1, 0.32, 1] as [number, number, number, number],
  inOut: [0.77, 0, 0.175, 1] as [number, number, number, number],
};
