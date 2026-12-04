// The shelf: one card in focus in the middle of the screen, the rest on two shelves above
// and below it, each card turned about its OUTER edge into the page so its face looks toward
// the focus — files in a cabinet. A vertical port of the playground's two-sided shelf
// (portfolio src/lib/shelf.ts, `shelfPose`, with the y-axis branch it had before commit
// 7b77da3), with the same path, the same solved front-of-shelf slot and the same fitted gap.
//
// The playground built a CSS chain per card:
//   translateY(move) perspective(P) translate3d(0, back, -push) rotateX(±turn)
// about the card's outer edge. Here the same card is described as a piece for
// homography.js: where its outer edge (the hinge) is in 3D, how far it's turned, and where
// the eye of its shelf is. Each shelf has its own eye, on its own line (vanish = 1), exactly
// as each CSS card's perspective() sat at its shelf's vanishing point.

/** How fast a card leaves the focus, against the average speed of its trip to the shelf. */
const LEAVE = 1.25

// How far out from the front of its shelf, on screen, a card `behind` places past the front
// sits: a gap per place — or, past the first `p.near` cards (the ones with a caption under
// them), the tighter far gap (no caption's room), easing from one to the other over a place so
// a card moving through there never changes speed with a jolt.
function behindSeen(behind, gapSeen, farSeen, p) {
  'worklet'
  if (p.near == null || farSeen >= gapSeen) return behind * gapSeen
  const y = behind - (p.near - 0.5)
  const ramp = y <= 0 ? 0 : y < 1 ? 0.5 * y * y : y - 0.5
  return behind * gapSeen - (gapSeen - farSeen) * ramp
}

// The bottom shelf arranged like the top one (p.cascade): every card hinged at its TOP edge,
// its body swinging back into the page below, so each card shows its top — sender and
// subject — above the next one, exactly as the top shelf does, and a card scrolling through
// the focus turns about its top edge all the way, like a page of a flip file. Its faces look
// down the way the top shelf's do, so the shelf is seen from an eye at the foot of the room.
function cascadePose(place, t, t2, t3, ease, behind, extent, frame, p, P, rad, opacity) {
  'worklet'
  const line = frame.centre + frame.reach
  const room = p.roomBottom
  const eyeY = line + room * (p.eyeDrop ?? 1)
  const atDepth = P / (P + p.depth)
  // how far below its hinge a shelved card reaches on screen
  const bodySeen = extent * Math.cos(rad) * (P / (P + p.depth + extent * Math.sin(rad)))
  const most = p.gap * atDepth
  // fitted to the room, unless the shelf runs on past it (p.fit false: every card at its full gap)
  const gapSeen = p.visible <= 1 || p.fit === false ? most : Math.max(8, Math.min(most, (room - bodySeen) / (p.visible - 1)))
  // outward (down) from the line: the focus card's top edge, then the hinge at the line
  const u0 = -(frame.reach + extent / 2)
  const span = -u0
  const leave = Math.min(span * LEAVE, 3 * span)
  const farSeen = p.farGap != null ? Math.min(gapSeen, p.farGap * atDepth) : gapSeen
  const seen = (2 * t3 - 3 * t2 + 1) * u0 + (t3 - 2 * t2 + t) * leave + (t3 - t2) * gapSeen + behindSeen(behind, gapSeen, farSeen, p)
  const push = p.depth * ease
  // the hinge's screen y, taken back through this shelf's lens to where it is at its depth
  const hingeY = eyeY + ((line + seen - eyeY) * (P + push)) / P
  return { y0: hingeY, z0: -push, theta: -rad * ease, eyeY, opacity, place, side: 1 }
}

/**
 * The pose of a card `d` places from the focus (negative: the top shelf, positive: the
 * bottom one, fractional while moving).
 *
 * extent: the card's height. frame: { centre, reach, vanish } — the focus card's centre y,
 * the distance from it to each shelf's line, and where the eye looks (1 = each shelf's
 * line). p: { angle (deg), depth, gap, perspective, visible, roomTop, roomBottom, fit, near,
 * farGap, eyeDrop }: the gap is fitted so the last visible card stays in the room, unless fit is
 * false (the shelf runs on past the room's edge at its full gap; the room still places the bottom
 * shelf's eye, eyeDrop rooms below its line). Past the first `near` cards the gap closes to
 * `farGap` (cards with no caption under them stack tighter).
 *
 * Returns the piece: its top edge (v = 0) at (y0, z0), turned by theta (radians, the
 * homography's heading), seen from the eye at eyeY; plus its opacity and place.
 */
export function shelfPose(d, extent, frame, p) {
  'worklet'
  const place = Math.abs(d)
  if (place < 1e-4) {
    return { y0: frame.centre - extent / 2, z0: 0, theta: 0, eyeY: frame.centre, opacity: 1, place: 0, side: 0 }
  }
  const side = d < 0 ? -1 : 1
  const t = Math.min(place, 1)
  const behind = Math.max(place - 1, 0)
  const P = p.perspective
  const rad = (p.angle * Math.PI) / 180
  const t2 = t * t
  const t3 = t2 * t
  const ease = t2 * (3 - 2 * t)
  const opacity = Math.min(1, Math.max(0, 1 - (place - p.visible)))
  if (side > 0 && p.cascade) return cascadePose(place, t, t2, t3, ease, behind, extent, frame, p, P, rad, opacity)

  // Outward coordinates: distance from this side's line, positive away from the focus. The
  // pivot is the card's outer edge, which stays nearest the viewer as it turns in.
  const line = frame.centre + side * frame.reach
  const u0 = extent / 2 - frame.reach
  const uV = -(1 - frame.vanish) * frame.reach
  // The outer edge's slot at the front of the shelf: the inner edge, turned, pushed back and
  // seen through the lens, lands exactly on the line.
  const lens = P / (P + p.depth + extent * Math.sin(rad))
  const front = uV + extent * Math.cos(rad) - uV / lens
  const atDepth = P / (P + p.depth)
  const frontSeen = uV + (front - uV) * atDepth
  // The gap, fitted: no wider than the dial, and tight enough that the last visible card is
  // still inside the room on screen.
  const most = p.gap * atDepth
  const room = side < 0 ? p.roomTop : p.roomBottom
  const gapSeen = p.visible <= 1 || p.fit === false ? most : Math.max(8, Math.min(most, (room - frontSeen) / (p.visible - 1)))
  const span = Math.max(frontSeen - u0, 0)
  const leave = Math.min(span * LEAVE, 3 * span)
  const farSeen = p.farGap != null ? Math.min(gapSeen, p.farGap * atDepth) : gapSeen

  // Planned on screen: a cubic Hermite from the focus to the front of the shelf, then one gap
  // per place behind it — then taken back through the lens.
  const seen =
    (2 * t3 - 3 * t2 + 1) * u0 +
    (t3 - 2 * t2 + t) * leave +
    (3 * t2 - 2 * t3) * frontSeen +
    (t3 - t2) * gapSeen +
    behindSeen(behind, gapSeen, farSeen, p)
  const push = p.depth * ease
  const u = uV + ((seen - uV) * (P + push)) / P
  const hinge = line + side * u // the outer edge's y, before projection
  const eyeY = line + side * uV
  // The body swings into the page: on the top shelf (hinge at the top) the far end goes back
  // as v grows (theta < 0); on the bottom shelf the hinge is at v = extent.
  const theta = side * rad * ease
  const z = -push
  const y0 = side < 0 ? hinge : hinge - extent * Math.cos(theta)
  const z0 = side < 0 ? z : z - extent * Math.sin(theta)
  return { y0, z0, theta, eyeY, opacity, place, side }
}

/**
 * The phone's shelves, balanced about the card in focus in the middle of the screen: `visible`
 * cards on each shelf, both fitted to the same room — the bottom one a caption shorter, so its last
 * card's caption stays on screen. view: { cy, h, margin (pt from the screen's top, and its foot),
 * footer (pt kept clear at the foot instead, for the dial) };
 * t: the tuning (angle, depth, gap, perspective, space, captionGap, captionSpace, captionTurn);
 * recede: the shelves falling back behind an open letter (0 … 1).
 */
export function phoneShelf(view, t, cardH, captions, visible, recede) {
  'worklet'
  const cap = captions ? 1 : 0
  const frame = { centre: view.cy, reach: cardH / 2 + t.space + cap * t.captionSpace, vanish: 1 }
  return {
    frame,
    params: {
      angle: Math.min(89, t.angle + cap * t.captionTurn + 14 * recede),
      depth: t.depth + 150 * recede,
      gap: t.gap + cap * t.captionGap,
      perspective: t.perspective,
      visible,
      roomTop: frame.centre - frame.reach - view.margin,
      roomBottom: view.h - (view.footer ?? view.margin) - cap * t.captionSpace - (frame.centre + frame.reach),
      cascade: true,
    },
  }
}

/** Where the bottom shelf's eye sits when it's arranged like the top (p.cascade). */
export function cascadeEye(frame, p) {
  'worklet'
  return frame.centre + frame.reach + p.roomBottom * (p.eyeDrop ?? 1)
}

/** The shortest way round the loop from the focus to card i (or straight, when not looping). */
export function loopDistance(i, s, n, loop) {
  'worklet'
  const raw = i - s
  if (!loop || n <= 0) return raw
  return raw - n * Math.round(raw / n)
}

/** `i` within 0..n, for a position that runs on forever in either direction. */
export function wrap(i, n) {
  'worklet'
  return ((i % n) + n) % n
}

/**
 * Whether the shelf loops, and how many cards each shelf shows, for n cards. The card
 * crossing the loop's seam (half the loop away) stays hidden only while n ≥ 2·visible + 3;
 * past that the shelves show fewer cards, and below 5 the shelf stops looping.
 */
export function shelfCapacity(n, wantVisible, wantLoop) {
  'worklet'
  if (!wantLoop || n < 5) return { loop: false, visible: wantVisible }
  return { loop: true, visible: Math.max(1, Math.min(wantVisible, Math.floor((n - 3) / 2))) }
}
