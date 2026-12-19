// The newest pose from whichever useMotion is mounted, for readers that weren't handed its ref.
// useHeading reads gravity here (for the upright correction and the CoreMotion fallback) when
// the caller doesn't pass `motion`, so useHeading({ enabled }) next to useMotion({ enabled })
// just works. Null whenever no useMotion is listening.
export const sharedPose = { current: null }

let writers = 0

/** A useMotion starts listening; call the returned function when it stops. */
export function claimSharedPose() {
  writers += 1
  let released = false
  return () => {
    if (released) return
    released = true
    writers -= 1
    if (writers <= 0) {
      writers = 0
      sharedPose.current = null
    }
  }
}
