import { FAB } from '../config.js'

// Where the FAB sits: a pill of fixed size, centred above the home indicator. The grid draws
// its glass and FocusLabel draws the label over it, so both use this.
export function fabRect(screenW, screenH, insetBottom) {
  'worklet'
  const width = Math.min(FAB.width, screenW - 2 * FAB.sideMargin)
  return {
    x: (screenW - width) / 2,
    y: screenH - insetBottom - FAB.bottomGap - FAB.height,
    width,
    height: FAB.height,
  }
}
