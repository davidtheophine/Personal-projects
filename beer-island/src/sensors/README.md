# src/sensors

Heading and motion for the bottle. Pure maths in plain modules (tested in Node), thin hooks
around them.

| file | what it does |
|---|---|
| `heading.js` | pure: circular low-pass, `screenAzimuth` (the needle's reference: the screen's top edge laid flat), the gyro's turn (`createTurnTracker`), gyro + compass (`createHeadingFusion`), CoreMotion attitude → heading |
| `motion.js` | pure: `fromDeviceMotion(sample, platform)` turns any DeviceMotion sample into the app's pose |
| `useHeading.js` | hook: the gyro's turn + CoreLocation heading (CoreMotion fallback) → the needle's heading; ref, `read()`, `sample()`, `subscribe()`, state ≤ 30 Hz |
| `useMotion.js` / `useMotion.web.js` | hook: expo-sensors DeviceMotion at ~60 Hz / the browser's `devicemotion`, into a ref (native: plus the gyro's `turn`, every sample) |
| `locationPermission.js` | one shared foreground-location request for this hook and `useNearbyBars` |
| `sharedPose.js` | the newest pose from whichever `useMotion` is mounted, so `useHeading({ enabled })` gets gravity without being handed the ref |
| `index.js` | the public API. Import extensionless (`../sensors`, `../sensors/useMotion`): Metro only picks `.web.js` files for paths without an extension. |

## Conventions

Device frame from AGENTS.md: x right, y to the top of the phone, z out of the screen.

- `gravity`: the gravity vector itself, m/s². Upright ≈ `[0, -9.81, 0]`, face-up ≈ `[0, 0, -9.81]`.
- `userAccel`: the phone's own acceleration, m/s². Push it to the right and x goes positive.
  The beer feels `gravity - userAccel` (`apparentGravity`), which is what the engine's
  `slosh.js` computes.
- `rotationRate`: rad/s about x, y, z, right-handed.
- Headings: degrees clockwise from north, [0, 360). `source` says which north: `'true'` (CoreLocation
  had a fix) or `'magnetic'`.

## Motion: what expo-sensors 58.0.5 actually sends

Read from `node_modules/expo-sensors/ios/DeviceMotionModule.swift`, `SensorsUtils.swift`,
`android/.../DeviceMotionModule.kt`, `build/ExponentDeviceMotion.web.js`, and WebKit's
`WebCoreMotionManager.mm` / `DeviceMotionClientIOS.mm` (main):

| | iOS (expo) | Android (expo) | iOS Safari (WebKit) | W3C browsers |
|---|---|---|---|---|
| `acceleration` | CoreMotion `userAcceleration` × 9.80665: **−a** | linear-acceleration sensor: +a | −a (CoreMotion passed on) | +a |
| `accelerationIncludingGravity` | (user + gravity) × g = **g − a**; face-up z ≈ −9.81 | accelerometer − 2·gravity sensor = g + a | g − a | a − g; face-up z ≈ **+9.81** |
| `gravity` field | **none** | none | none | none |
| `rotation` | `{alpha: yaw, beta: pitch, gamma: roll}` in **radians**, frame `XMagneticNorthZVertical` when available, else `XArbitraryCorrectedZVertical` | from the rotation-vector sensor, `{-azimuth, -pitch, roll}` | not emitted | not emitted |
| `rotationRate` (deg/s) | **alpha = z, beta = y, gamma = x** | alpha = x, beta = y, gamma = z | **alpha = x, beta = y, gamma = z** | alpha = z, beta = x, gamma = y |
| `interval` | seconds (the TS docs say ms) | the value passed to `setUpdateInterval` | ms | ms |

(a = the phone's acceleration, g = the gravity vector.)

- Gravity is recovered as the difference of the two acceleration fields (sign per platform).
  v1's `useDeviceUp` read `data.gravity`, which no platform sends, so its tilt never worked.
- CoreMotion's `userAcceleration` is −a: its accelerometer reads gravity-direction at rest
  (face-up (0,0,−1) g), i.e. the negated specific force, and `userAcceleration = total − gravity`.
  Free fall makes it concrete: the accelerometer reads 0, so `userAcceleration` = +1 g up while the
  phone falls down. `fromDeviceMotion` negates it so `userAccel` is the phone's acceleration.
- Is `alpha` north-referenced? On a real iPhone yes, to **magnetic** north, but `yaw = 0` when the
  device's **right edge** points north (Apple: "yaw is 0 when the X axis is aligned with magnetic
  north"), counter-clockwise positive: the top edge points at `270° − yaw` when flat. The Euler
  order is Z·X·Y (R = Rz(yaw)·Rx(pitch)·Ry(roll)), as WebKit composes CMAttitude.
  `magHeadingFromAttitude` uses that, and `fromDeviceMotion` checks the attitude against the
  measured gravity (within 20°) before trusting it.
- Simulator: `isDeviceMotionAvailable` is false, so no samples. Web: expo-sensors' web module
  has no `addListener` (subscribing throws), so `useMotion.web.js` reads `devicemotion` itself.

**Permission.** expo-sensors' "motion" permission is Motion & Fitness on iOS (it asks through
`CMPedometer`) and `ACTIVITY_RECOGNITION` on Android; DeviceMotion streams without either
(`startDeviceMotionUpdates` runs with no check). So `useMotion` doesn't ask by default: asking
only adds a system prompt. `useMotion({ askPermission: true })` asks, wrapped in try/catch like
v1. iOS Safari is different: motion needs `requestMotionPermission()` called from a tap, over HTTPS.

## Heading

The needle is drawn on the screen, at an angle from the screen's top edge. So the heading it needs
is **where that top edge points once the screen is laid flat** by the smallest rotation (call it the
screen azimuth). For a flat phone that's the top edge, for a phone held in front of you it's
straight ahead, and when you turn the phone in your hand it turns with it, as it must: turn the
phone 30° in your hand and the bottle has to turn 30° back across the screen to keep pointing at
the bar.

### What iOS reports

CoreLocation's heading is defined against "the top of the device in portrait" (Apple,
`headingOrientation`), and Apple says nothing about tilt. What it actually computes, per on-device
measurements in the locar.js project (iPhone 14 Pro, iOS 27, ~25 poses and sweeps, AR-js-org/locar.js#39)
of `webkitCompassHeading`, which WebKit reads straight from `CLLocationManager.heading.magneticHeading`:

> heading = the top edge's azimuth after the **smallest rotation that lays the screen flat**
> (the swing–twist "twist" of the attitude about vertical), and it switches to a back-of-device
> reference once the camera points more than 45° above the horizon.

A second report (bergeronK/Twilight#62) saw the same reference flip when an iPhone is raised past
vertical. So **CLHeading already is the screen azimuth**: flat, the top edge; upright, the back of
the phone (the way you face), continuous through vertical; turned in your hand, it turns with
it. It flips 180° only with the screen facing well down (camera > 45° up). CoreMotion's attitude
gives the same quantity (`magHeadingFromAttitude`, the twist of the attitude).

Android is different: expo-location there reports `SensorManager.getOrientation`'s azimuth, the
top edge projected flat, which is noise near upright and flips at vertical. `screenAzimuth`
turns it into the laid-flat edge with gravity.

**Until 2026-12-16 the needle used "the way you're facing"** (`facingAzimuth`: the back of an
upright phone, the top edge of a flat one), which took the hand turn back out. The bottle then
turned with the phone instead of holding still: tilted 60° and turned 30° in the hand it was 15°
off, upright it was off by the whole turn. David: "sometimes I rotate it enough and it doesn't
adjust". `screenAzimuth` replaced it.

### The gyro carries it, the compass gives it north

The compass alone is slow for a needle: CLHeading arrives late (its own smoothing) and in 1° steps,
the old low-pass added 0.12 s, and the needle's spring chased every turn of the phone. At 90°/s
the bottle trailed ~40–60° behind and took 0.6 s to catch up. Now:

1. **The gyro's turn** (`createTurnTracker`, fed every DeviceMotion sample in `useMotion`, on the
   sensor's clock): how far the screen azimuth has turned, exactly and at once, from the rotation
   rate and gravity alone. It keeps a world-fixed horizontal direction in the device frame, turns
   it back by −ω·dt each sample, and measures the laid-flat top edge's angle from it. It holds
   only near face down (u_z < −0.9) and starts again after a gap.
2. **The compass for north** (`createHeadingFusion`): heading = turn + offset. CLHeading (true
   north, else magnetic + WMM declination), else CoreMotion's attitude, pulls the offset with
   τ = 0.6 s while the phone is still, and barely mid-turn (τ × (1 + (spin / 0.35 rad/s)⁴),
   cautious for 0.5 s after), because it lags turns. Without the gyro it's the compass low-passed
   as before; switching never jumps.
3. **The needle is carried** (`turnCarry`, `engine.setTarget(angle, carry)`): each frame it turns
   back across the screen by exactly the gyro's turn, so it holds its direction in the world like a
   compass needle when you turn the compass. Only the rest of a change (a new bar, the compass
   correcting the gyro) goes through its spring. The circle's compass card is set from the same
   heading every frame (no spring), so north on the dial and the bottle never drift apart.

Holds: where the compass can't be trusted (iOS screen facing well down, Android near upright),
`screenAzimuth` is null and the gyro carries on alone.

`pointing.test.mjs` runs the whole chain against world-frame poses: turning round on the spot,
turning the phone in your hand at every tilt, both at once with a wobbly hand, and a compass
changing its mind. The bottle stays within 1.5° of the bar throughout.

CoreLocation's stream: on a heading failure (strong magnetic interference) CoreLocation "keeps
trying" (Apple), but expo-location ends the stream on any error, and v2 then stayed on CoreMotion
for the rest of the activation. `useHeading` now removes the dead stream and starts a new one
(1 s, doubling to 8 s while it keeps failing); CoreMotion's heading fills in meanwhile. A phone
with no compass (the Simulator) fails the same way, in the same words ("Heading updates not
available"), but before any reading: after four such tries it stops.

In SDK 57/58 `watchHeadingAsync` throws without foreground permission
(`LocationModule.swift: ensureForegroundLocationPermissions`), so it waits for the shared request.

### Rates

`useHeading` returns `{ heading, accuracy, source, ref, read, sample, subscribe }`. The GL loop
calls `sample()` per frame: `{ heading, turn }`, exact at that instant, no render; `turn` is the
gyro turn that heading is built on (what the needle is carried by). `ref.current` and `subscribe`
update at ~30 Hz. React state follows at most 30 Hz, and only when the heading moves 0.2° or more.

`accuracy` is expo-location's level: 3 (≤ 20°), 2 (≤ 35°), 1 (≤ 50°), 0 (worse), null for CoreMotion.
On the web there's no compass (`watchDeviceHeading` only warns), so `source` is `'none'` and the
app's dragged stand-in takes over. Metro logs `[beer] heading: …` when the source changes, when
CoreLocation's stream ends, and when the compass sits more than 15° from the gyro's heading while
the phone is still (interference, or a compass catching up).

### Worth checking on the phone

The maths is tested against world-frame poses, and the sensor axes and signs against Apple's
docs and expo-sensors' source, but not on a phone in my hand. Three checks:
- Hold it tilted in front of you and turn it 45° in your hand: the bottle should hold still in the
  world (turn back across the screen), and the compass card's N should stay north.
- Turn round briskly: the bottle should not lag behind and swing back.
- Indoors near a laptop or speakers, the compass itself can be off; Metro's `[beer] heading:` lines
  say when it disagrees with the gyro.

## Test

`npm test` runs `heading.test.mjs` (synthetic poses built as full rotations: the screen azimuth at
every tilt and hand turn, the bottle's direction in the world, the holds, Android's conversion; the
gyro's turn against the true one along random hand motions; the fusion; the attitude twist; the
filter), `pointing.test.mjs` (the whole chain, sensors to needle, measured in the world) and
`motion.test.mjs` (literal samples from Apple and the W3C spec, free fall, one motion encoded four
ways, rate axes, the sensor clock, the attitude guard, web detection). `poses.testkit.mjs` holds
the world-frame helpers they share; it shares no code with what it checks.
