import { EDGE, MENU, SCREEN_RADIUS, TYPE } from './config.js'

// The menu's geometry for a window. Pure, so it's tested in Node.
//
// Cards are each prototype's first screen, so they keep the window's own
// aspect ratio: the stage can then grow from a card to the full screen with
// a single uniform scale.
export function menuLayout({ width: W, height: H, insets }) {
  const top = insets.top
  const bottom = Math.max(insets.bottom, 16)
  const headerTop = top + 10
  const headerH = TYPE.display.line
  const captionH = TYPE.title.line + 2 + TYPE.tagline.line
  const cardTop = headerTop + headerH + MENU.gapAboveCard
  const room = H - cardTop - MENU.gapBelowCard - captionH - bottom - 18

  let cardH = room
  let cardW = (cardH * W) / H
  if (cardW > W * MENU.maxWidth) {
    cardW = W * MENU.maxWidth
    cardH = (cardW * H) / W
  }
  cardW = Math.round(cardW)
  cardH = Math.round((cardW * H) / W)
  const cardLeft = (W - cardW) / 2
  const scale = cardW / W
  const screenRadius = insets.bottom > 0 ? SCREEN_RADIUS : 0
  return {
    W,
    H,
    headerTop,
    cardTop,
    cardLeft,
    cardW,
    cardH,
    captionTop: cardTop + cardH + MENU.gapBelowCard,
    gap: MENU.gap,
    interval: cardW + MENU.gap,
    scale,
    screenRadius,
    cardRadius: screenRadius * scale,
  }
}

// The stage's transform (translate, then scale about its centre) that lays a
// full-window view exactly over `rect`, a card in window coordinates.
export function poseFor(rect, W, H, press = 1) {
  'worklet'
  return {
    s: (rect.w / W) * press,
    x: rect.x + rect.w / 2 - W / 2,
    y: rect.y + rect.h / 2 - H / 2,
  }
}

export const FULL_POSE = { s: 1, x: 0, y: 0 }

export function mixPose(a, b, t) {
  'worklet'
  return { s: a.s + (b.s - a.s) * t, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}

// Where the live prototype sits while a finger drags the left edge.
export function dragPose(dx, dy, W) {
  'worklet'
  const d = Math.max(0, dx) / W
  const shrink = Math.min(1, d / EDGE.scaleBy)
  return {
    s: 1 - (1 - EDGE.minScale) * shrink,
    x: Math.max(0, dx) * EDGE.follow,
    y: dy * EDGE.followY,
  }
}

export function shouldCommit(dx, vx, W) {
  'worklet'
  return dx > W * EDGE.commitShare || vx > EDGE.commitVelocity
}
