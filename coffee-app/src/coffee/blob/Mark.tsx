import type { MarkProps } from "../types"
import { BlobSVG, radiusFor, specOf, type Look } from "./Blob"

/**
 * Blob: the coffee's mark. One closed shape: its outline from the five measures, its families as lobes of that same
 * outline in proportion, its colours as deep as its roast. At hero size its notes run round its edge like a coin's
 * legend; at card and row size it's the shape alone.
 */

function make(look: Look, words: boolean) {
  return function BlobMark({ coffee, size, w, h, dark }: MarkProps) {
    const withWords = words && size === "hero"
    return <BlobSVG spec={specOf(coffee, dark)} w={w} h={h} R={radiusFor(size, w, h, withWords)} look={look} words={withWords} dark={dark} />
  }
}

/** The mark: lobes, and its notes round the edge at hero size */
export const Mark = make("lobes", true)
/** The lobes alone, no words at any size */
export const LobesMark = make("lobes", false)
/** One gradient instead of lobes: curved bands that blend, with the notes */
export const GradientMark = make("gradient", true)
