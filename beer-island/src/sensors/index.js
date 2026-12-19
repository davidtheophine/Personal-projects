// The sensors layer's public API. Import it without a file extension ('../sensors', or
// '../sensors/useMotion'): Metro only picks useMotion.web.js on the web for extensionless paths.
// Pure modules (heading.js, motion.js) can be imported directly, with '.js', from Node too.
export { useHeading } from './useHeading'
export { useMotion, requestMotionPermission } from './useMotion'
export { createHeadingFilter, createHeadingFusion, createTurnTracker, magHeadingFromAttitude, screenAzimuth } from './heading.js'
export { apparentGravity, fromDeviceMotion } from './motion.js'
