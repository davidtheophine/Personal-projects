import type { Lane } from "./film"
import { carouselX, LENGTH } from "./Post1"

/**
 * Post 1's film laid out as lanes for the rig: what's on screen when, each piece with its times, so a note left on one
 * says exactly what it's about. Times are the film's seconds; footage also says which seconds of its source play.
 */

/** When the carousel's word over phone `i` starts to rise (its phone's centre crosses x 1560) */
function wordRise(i: number) {
  for (let t = 4.55; t < 7.6; t += 1 / 120) if (carouselX(i, t) < 1560) return +t.toFixed(2)
  return 7.6
}

export const LANES: Lane[] = [
  {
    id: "scenes",
    label: "Scenes",
    pieces: [
      { id: "s-title", from: 0, to: 2.2, label: "Title", detail: "8 months at Wealthsimple., diving into its green full stop" },
      { id: "s-swipe", from: 2.2, to: 4.75, label: "Swipe", detail: "The green; a phone flung in from four times its size, the swipe playing on it" },
      { id: "s-carousel", from: 4.75, to: 7.6, label: "Carousel", detail: "Three phones drifting left, each turning to you as it passes: Tap. Flip. Swipe." },
      { id: "s-wall", from: 7.6, to: 10.3, label: "Wall", detail: "A pull back to a tilted wall of the work under a count of 35" },
      { id: "s-margin", from: 10.3, to: 12.8, label: "Margin", detail: "The margin screens rising, built in 3 hours" },
      { id: "s-lockup", from: 12.8, to: LENGTH, label: "Lockup", detail: "The island's 35 ticks; Shipped, May to December, 1 of 4" },
    ],
  },
  {
    id: "moves",
    label: "Moves",
    pieces: [
      { id: "m-push", from: 0, to: 1.75, label: "Push 1→1.07×", detail: "A slow push on the title" },
      { id: "m-dive", from: 1.72, to: 2.3, label: "Dive", detail: "Exponential zoom into the full stop, 90×" },
      { id: "m-fling", from: 2.24, to: 3.05, label: "Fling", detail: "The phone lands from 4.2× with a 3D tilt" },
      { id: "m-whip", from: 4.5, to: 5.0, label: "Whip", detail: "Everything flung left with motion blur; the carousel arrives at that speed" },
      { id: "m-drift", from: 5.0, to: 7.6, label: "Drift left", detail: "The carousel's one current, each phone turning as it passes the middle" },
      { id: "m-pull", from: 7.6, to: 8.4, label: "Pull back", detail: "A hard cut to the wall, pulling back from 1.35×" },
      { id: "m-dive2", from: 9.85, to: 10.4, label: "Dive", detail: "Into one tile, the margin screen, 14×" },
      { id: "m-rise", from: 10.35, to: 11.2, label: "Rise", detail: "The margin screens rise from the foot (up is the payoff)" },
      { id: "m-collapse", from: 12.55, to: 13.3, label: "Collapse", detail: "The screens shrink into the island's ticks" },
    ],
  },
  {
    id: "words",
    label: "Words",
    pieces: [
      { id: "w-8months", from: 0.06, to: 2.3, label: "8 months", detail: "Comes into focus out of a blur" },
      { id: "w-at", from: 0.86, to: 2.3, label: "at Wealthsimple.", detail: "Its full stop is the post's green" },
      { id: "w-swipe", from: 3.05, to: 4.55, label: "Swipe to watch.", detail: "Rises from its mask edge" },
      { id: "w-10prs", from: 3.45, to: 4.55, label: "10 pull requests, one gesture" },
      { id: "w-tap", from: wordRise(0), to: 7.6, label: "Tap." },
      { id: "w-flip", from: wordRise(1), to: 7.6, label: "Flip." },
      { id: "w-swipe2", from: wordRise(2), to: 7.6, label: "Swipe." },
      { id: "w-35", from: 7.6, to: 10.1, label: "35", detail: "Counts 0 → 35 once, from the PR list" },
      { id: "w-merged", from: 8.3, to: 10.1, label: "pull requests, merged." },
      { id: "w-margin", from: 10.75, to: 13.3, label: "Margin screens, built in 3 hours." },
      { id: "w-every", from: 11.3, to: 13.3, label: "Every client sees them now." },
      { id: "w-shipped", from: 13.25, to: LENGTH, label: "Shipped" },
      { id: "w-may", from: 13.6, to: LENGTH, label: "May to December · 1 of 4" },
    ],
  },
  {
    id: "footage",
    label: "Footage",
    pieces: [
      { id: "f-swipe", from: 2.24, to: 4.75, label: "swipe-securities.mp4", detail: "Posts · its 1.0–4.4 s, the screen cropped out of its mockup" },
      { id: "f-chart", from: 4.75, to: 7.6, label: "select-charts.mp4", detail: "Posts · its 3.3–6.6 s" },
      { id: "f-flip", from: 4.75, to: 7.6, label: "credit card flip.mov", detail: "Prototypes · its 0–3.4 s; the last four digits blurred while the back shows" },
      { id: "f-swipe2", from: 5.6, to: 7.6, label: "swipe-securities.mp4", detail: "Posts · its 1.4–4.2 s" },
      { id: "f-wall", from: 7.6, to: 10.45, label: "28 stills of the work", detail: "From the recap site; unreleased ones out of focus in Public" },
      { id: "f-margin", from: 10.3, to: 13.5, label: "margin-power, margin-rates", detail: "Stills from the recap site" },
    ],
  },
]
