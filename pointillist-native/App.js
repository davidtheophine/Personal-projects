import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Animated,
  AppState,
  Dimensions,
  Image,
  PixelRatio,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { File, Paths } from 'expo-file-system'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import { GLView } from 'expo-gl'
import * as Haptics from 'expo-haptics'
import * as MediaLibrary from 'expo-media-library'
import * as MediaLibraryLegacy from 'expo-media-library/legacy'
import * as ScreenOrientation from 'expo-screen-orientation'
import { Accelerometer } from 'expo-sensors'
import { StatusBar } from 'expo-status-bar'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import Reanimated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'

import {
  CAMERA_TEXTURE_ASPECT,
  CAMERA_TEXTURE_MIRRORED,
  CLIP,
  CLIP_FRAMES,
  CONTROLS,
  DEFAULT_MODE,
  DEFAULT_ORIENTATION,
  LOOK,
  MAX_PHOTO_PX,
  MODES,
  PAPERS,
  PHOTO_ORIENTATION,
  SHAPES,
  SNAPSHOT_FLIP,
  toDevicePx,
} from './src/config'
import { createRenderer } from './src/gl/renderer'
import { ORIENTATIONS, fitScale, pictureRect } from './src/lib/camera-transform'
import { cropFrame, rotateFrame } from './src/lib/frames'
import { encodeGif } from './src/lib/gif'
import { useDevLinks } from './src/dev/devLinks'
import DevPanel from './src/components/DevPanel'
import { Glass, GlassLabel } from './src/components/Glass'
import FlipButton from './src/components/FlipButton'
import ModeStrip, { STRIP_HEIGHT } from './src/components/ModeStrip'
import PickerSheet from './src/components/PickerSheet'
import RollButton from './src/components/RollButton'
import ShutterButton from './src/components/ShutterButton'

// Module scope keeps these stable across renders, same reason as the setters.
const formatSize = (v) => `${v.toFixed(1)}pt`
const formatColour = (v) => (v < 0.03 ? 'mono' : v.toFixed(2))
const formatPalette = (v) => (v > 16 ? 'full' : `${Math.round(v)}`)
const FORMATS = {
  dotSize: formatSize,
  colour: formatColour,
  palette: formatPalette,
  paper: (i) => PAPERS[i]?.name ?? '',
  shape: (i) => SHAPES[i]?.name ?? '',
}

// Bottom-of-screen geometry, in points. The strip sits STRIP_BOTTOM above the
// home indicator; the sheet hangs SHEET_INSET above the screen's own edge, as
// the stock camera's does, so its corners follow the display's.
const STRIP_BOTTOM = 10
const SHUTTER_GAP = 14 // between the shutter row and the strip, or the sheet
const SHEET_INSET = 8
// A finger opened it, so it may settle with a touch of give; closing is a
// plain return.
const OPEN_SPRING = { duration: 300, dampingRatio: 0.8 }
const CLOSE_SPRING = { duration: 240, dampingRatio: 1 }

/**
 * Whether to mirror the camera picture, given which camera is in use. A normal
 * camera reads the right way round from the back and shows a mirror from the
 * front. The texture's own mirroring (CAMERA_TEXTURE_MIRRORED: on iOS, expo-gl
 * mirrors both) decides which of the two needs flipping to get there.
 */
// A still turns with the phone over this long, eased in and out — the way the
// Photos app turns a picture, and short enough to feel like it follows you.
const STILL_TURN_MS = 360
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const quarterOf = (deg) => (((Math.round(deg / 90) * 90) % 360) + 360) % 360

const mirrorFor = (facing) => (CAMERA_TEXTURE_MIRRORED ? facing === 'back' : facing === 'front')

/**
 * Which way the phone is physically turned, read from gravity: 0 upright, 90
 * turned clockwise (its top to the right), -90 anticlockwise, 180 upside down.
 *
 * The interface is locked to portrait, like the stock camera's (see the
 * `lockAsync` effect), so nothing else knows how the phone is held. This turns
 * the small buttons to stay upright, and turns photos and clips upright as they
 * are saved. The live picture needs nothing: the camera texture is pinned to
 * the device and so is the screen, so it is right however the phone is held.
 *
 * CoreMotion's axes: x to the right, y towards the top of the phone, in g with
 * gravity included — upright reads y ≈ -1, so gravity along +x means the right
 * edge is down, i.e. the phone turned clockwise. expo-sensors passes those
 * straight through on iOS (AccelerometerModule.swift); on Android it reports
 * the upward reaction instead (AccelerometerModule.kt), so the signs flip.
 */
function turnFromGravity(x, y, current) {
  const gx = Platform.OS === 'android' ? -x : x
  const gy = Platform.OS === 'android' ? -y : y
  const ax = Math.abs(gx)
  const ay = Math.abs(gy)
  // Flat on a table, or caught near a diagonal mid-turn: keep what we have, so
  // the buttons do not flicker between two orientations.
  if (Math.max(ax, ay) < 0.55 || Math.abs(ax - ay) < 0.3) return current
  if (ax > ay) return gx > 0 ? 90 : -90
  return gy > 0 ? 180 : 0
}

/**
 * The class-based `Asset.create` is new in SDK 57 and is the documented path,
 * but fall back to the legacy writer if it fails — it is still shipped, still
 * works, and a photo reaching the camera roll matters more than which API got
 * it there. The original error is what surfaces if both fail.
 */
async function writeToLibrary(uri) {
  try {
    await MediaLibrary.Asset.create(uri)
  } catch (primary) {
    try {
      await MediaLibraryLegacy.saveToLibraryAsync(uri)
    } catch {
      throw primary
    }
  }
}

const toSurface = ({ width, height }) => ({
  width: PixelRatio.getPixelSizeForLayoutSize(width || 0),
  height: PixelRatio.getPixelSizeForLayoutSize(height || 0),
})

function Studio() {
  const insets = useSafeAreaInsets()
  const window = useWindowDimensions()
  const [camPerm, requestCamPerm] = useCameraPermissions()
  MediaLibrary.usePermissions({ writeOnly: true, granularPermissions: ['photo'] })

  const cameraRef = useRef(null)
  const glViewRef = useRef(null)
  const glRef = useRef(null)
  const rendererRef = useRef(null)
  const textureRef = useRef(null)
  const rafRef = useRef(null)
  const pausedRef = useRef(false)
  // Dev switch: paint flat paper and ignore the camera entirely. If the screen
  // changes colour with this on, the canvas is on screen and the camera is the
  // problem; if it stays black, the canvas is not being composited.
  const canvasTestRef = useRef(false)
  // Device-pixel size of the GL surface. The canvas fills the window, so the
  // window is a reliable source that is available on the very first render —
  // `onLayout` only ever refines it. Kept in a ref so it survives a context
  // (and therefore renderer) recreation.
  const surfaceRef = useRef(toSurface(Dimensions.get('window')))
  // Clip recording. Frames accumulate as raw RGBA in a ref — one setState per
  // frame would re-render the dock twelve times a second — and the progress
  // bar is driven by an Animated.Value for the same reason.
  // A still brought in from the camera roll, and which source the loop samples.
  const photoTexRef = useRef(null)
  const photoRef = useRef(null) // { uri, aspect } — outlives the GL context
  const sourceRef = useRef('camera')
  const cameraAspectRef = useRef(CAMERA_TEXTURE_ASPECT)
  const recordingRef = useRef(false)
  const framesRef = useRef([])
  const lastGrabRef = useRef(0)
  const clipSizeRef = useRef({ width: CLIP.width, height: CLIP.width })
  const clipProgress = useRef(new Animated.Value(0)).current
  const loadingStillRef = useRef(false)
  const clipTurnRef = useRef(0) // how the phone was held when a clip began
  const clipStillScaleRef = useRef(null) // a still's fit when its clip began; null for the camera

  // Everything the render loop reads lives in a ref, so dragging a slider never
  // re-renders React — it just changes what the next frame draws.
  const stateRef = useRef({
    dotSize: toDevicePx(CONTROLS.dotSize.value),
    saturation: CONTROLS.colour.value,
    levels: CONTROLS.palette.value,
    paper: PAPERS[0].colour,
    shape: SHAPES[0].value,
    mirror: mirrorFor('back'),
    texAspect: CAMERA_TEXTURE_ASPECT,
    orientation: ORIENTATIONS[DEFAULT_ORIENTATION],
    orientationIndex: DEFAULT_ORIENTATION,
    snapshotFlip: SNAPSHOT_FLIP,
    source: 'camera',
    ...LOOK,
  })

  const [facing, setFacing] = useState('back')
  const [modeIndex, setModeIndex] = useState(DEFAULT_MODE)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [cameraReady, setCameraReady] = useState(false)
  const [textureReady, setTextureReady] = useState(false)
  const [glReady, setGlReady] = useState(false)
  const [source, setSource] = useState('camera')
  const [pickedUri, setPickedUri] = useState(null)
  const [recording, setRecording] = useState(false)
  const [encoding, setEncoding] = useState(false)
  const [stillBusy, setStillBusy] = useState(false)
  const [error, setError] = useState(null)

  const [dev, setDev] = useState(null) // null = hidden
  const devOpenRef = useRef(false)
  // `centre` is the colour under the middle of the frame, read straight off the
  // grid texture. It lives in the dev panel, sampled with the stats: it costs a
  // blocking readPixels, and as a header chip it re-rendered the whole screen
  // at frame rate (sensor noise changes it nearly every frame).
  const [stats, setStats] = useState({ cols: 0, rows: 0, fps: 0, centre: null })

  // A still is static, so it is drawn only when something it depends on
  // changes; the camera is drawn every frame. Anything that writes `stateRef`
  // in a way that changes the picture sets this.
  const dirtyRef = useRef(true)
  // expo-gl skips its flush while the app is inactive (EXGLContext.mm), so a
  // blocking GL call made then would hold JS until the app comes back.
  const activeRef = useRef(AppState.currentState === 'active')

  useEffect(() => {
    if (!camPerm) return
    if (!camPerm.granted && camPerm.canAskAgain) requestCamPerm()
  }, [camPerm, requestCamPerm])

  useEffect(() => {
    // A still from the roll is never mirrored; the camera is, per mirrorFor.
    stateRef.current.mirror = sourceRef.current === 'camera' && mirrorFor(facing)
    dirtyRef.current = true
  }, [facing, source])

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      activeRef.current = state === 'active'
      if (activeRef.current) dirtyRef.current = true
    })
    return () => sub.remove()
  }, [])

  // The transform for the current source. Nothing here depends on how the
  // phone is held: the interface is locked to portrait and the camera texture
  // is pinned to the device (expo-gl's EXGLCameraObject re-applies portrait on
  // every frame), so the picture is right in every pose — the screen and the
  // camera turn together. That replaced a device-angle compensation whose sign
  // could not be observed from JS and came out upside down more than once.
  //
  // A still is different: it is not pinned to anything, so it is shown the way
  // the Photos app shows a picture — whole, fitted inside the screen (never
  // cropped), and turned to stay upright as the phone turns, so a landscape
  // photo is a band across the screen held upright and fills it held sideways.
  // Its turn is `rot = turn` (proven with scripts/check-orientation.mjs; the
  // opposite sign shows it upside down), eased between quarter turns.
  const stillTurnRef = useRef({ from: 0, to: 0, fromScale: [1, 1], toScale: [1, 1], start: 0, duration: 0 })
  const stillPoseRef = useRef({ angle: 0, scale: [1, 1] })
  const composeOrientation = useCallback(() => {
    const { orientationIndex, source: src } = stateRef.current
    if (src !== 'photo') {
      stateRef.current.orientation = ORIENTATIONS[orientationIndex]
    } else {
      const spin = stillTurnRef.current
      const t = spin.duration > 0 ? Math.min(1, (Date.now() - spin.start) / spin.duration) : 1
      const k = easeInOut(t)
      const angle = spin.from + (spin.to - spin.from) * k
      const scale = [
        spin.fromScale[0] + (spin.toScale[0] - spin.fromScale[0]) * k,
        spin.fromScale[1] + (spin.toScale[1] - spin.fromScale[1]) * k,
      ]
      stillPoseRef.current = { angle, scale }
      const settled = { ...PHOTO_ORIENTATION, rot: quarterOf(spin.to), fit: 'contain' }
      stateRef.current.orientation = t >= 1 ? settled : { ...settled, angle, scale }
    }
    dirtyRef.current = true
  }, [])

  // How the still sits in the surface once settled for a way of holding the
  // phone: the turn eases towards it, and a save keeps only the picture's
  // rectangle in it (`pictureRect`), never the bare paper round it.
  const stillScaleFor = useCallback((turnDeg) => {
    const { width, height } = surfaceRef.current
    return fitScale({
      rot: quarterOf(turnDeg),
      viewAspect: width > 0 && height > 0 ? width / height : 1,
      texAspect: stateRef.current.texAspect,
      fit: 'contain',
    })
  }, [])

  /** Turn the still to match the phone; `duration` 0 snaps (a fresh still). */
  const turnStillTo = useCallback(
    (turnDeg, duration) => {
      const pose = stillPoseRef.current
      // The equivalent angle nearest where the picture is now, so it always
      // turns the short way round.
      let to = turnDeg
      while (to - pose.angle > 180) to -= 360
      while (to - pose.angle < -180) to += 360
      const toScale = stillScaleFor(to)
      stillTurnRef.current = {
        from: duration > 0 ? pose.angle : to,
        to,
        fromScale: duration > 0 ? pose.scale : toScale,
        toScale,
        start: Date.now(),
        duration,
      }
      composeOrientation()
    },
    [composeOrientation, stillScaleFor],
  )

  // Portrait, always, the way the stock camera keeps its interface. Expo Go
  // also defaults to portrait; locking says so explicitly, in case an earlier
  // run in the same Expo Go unlocked it.
  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {})
  }, [])

  // How the phone is physically held, for the few things that care: the small
  // buttons turn to stay upright, and photos and clips are saved upright.
  // `turn` only changes on a real quarter turn, so this re-renders rarely.
  const turnRef = useRef(0)
  const forcedTurnRef = useRef(null) // dev deep link: `?turn=90`
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    Accelerometer.setUpdateInterval(200)
    const sub = Accelerometer.addListener(({ x, y }) => {
      if (forcedTurnRef.current !== null) return
      const next = turnFromGravity(x, y, turnRef.current)
      if (next === turnRef.current) return
      turnRef.current = next
      setTurn(next)
    })
    return () => sub.remove()
  }, [])

  // The two small buttons beside the shutter turn to stay upright as the phone
  // turns, like the stock camera's. Nothing else rotates.
  const upright = useSharedValue(0)
  const reducedRotation = useReducedMotion()
  useEffect(() => {
    if (reducedRotation) upright.set(-turn)
    else upright.set(withSpring(-turn, { duration: 350, dampingRatio: 1 }))
  }, [reducedRotation, turn, upright])
  // A still on screen turns with the phone too. (`turnMsRef`: dev deep link
  // `?turnMs=`, to slow the turn down enough to inspect mid-way.)
  const turnMsRef = useRef(STILL_TURN_MS)
  useEffect(() => {
    if (sourceRef.current === 'photo') turnStillTo(turn, reducedRotation ? 0 : turnMsRef.current)
  }, [reducedRotation, turn, turnStillTo])
  const uprightStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${upright.get()}deg` }] }))

  const flipCamera = useCallback(() => setFacing((f) => (f === 'back' ? 'front' : 'back')), [])

  // --- GL ------------------------------------------------------------------

  /**
   * Decode a still into a texture on `gl`.
   *
   * `expo-gl` decodes the file natively rather than accepting pixels from JS,
   * and its `loadImage` takes only a `localUri` on the `file://` scheme — handed
   * anything else it returns a null bitmap and the texture comes out black with
   * no error raised. The scheme is asserted because that failure is silent.
   *
   * Always makes a new texture: a handle from a previous context is not valid
   * on this one, and reusing it is indistinguishable from success until nothing
   * draws.
   */
  const uploadPhoto = useCallback((gl, uri) => {
    if (!uri.startsWith('file://')) {
      throw new Error(`expo-gl can only decode file:// paths, got ${uri}`)
    }
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    // No flip: stb_image returns rows top-down, which is the layout
    // PHOTO_ORIENTATION is written for.
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, { localUri: uri })
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return texture
  }, [])

  /**
   * The texture the loop should sample: the live camera, or a still picked from
   * the camera roll.
   */
  const activeTexture = useCallback(
    () => (sourceRef.current === 'photo' ? photoTexRef.current : textureRef.current),
    [],
  )

  /**
   * Size the offscreen target that clip frames are read back from. It tracks
   * the preview's aspect so a clip frames exactly like what is on screen, and
   * stays small because `readPixels` costs time in proportion to the area read.
   */
  const applyClipSize = useCallback(() => {
    const { width: sw, height: sh } = surfaceRef.current
    if (!(sw > 0 && sh > 0)) return
    const width = CLIP.width
    const height = Math.max(1, Math.round(width * (sh / sw)))
    clipSizeRef.current = { width, height }
    rendererRef.current?.setClipSize(width, height)
  }, [])

  // Both calls report whether they actually drew: until the view has been laid
  // out the surface is 0x0 and there is nothing to present.
  const draw = useCallback(() => {
    const gl = glRef.current
    const renderer = rendererRef.current
    if (!gl || !renderer) return null
    const texture = activeTexture()
    if (!texture || canvasTestRef.current) {
      if (renderer.clear(stateRef.current.paper)) gl.endFrameEXP()
      return null
    }
    const grid = renderer.render({ ...stateRef.current, cameraTexture: texture })
    if (grid) gl.endFrameEXP()
    return grid
  }, [activeTexture])

  const onContextCreate = useCallback(
    (gl) => {
      glRef.current = gl
      if (__DEV__) {
        console.log('[pointillist] GL', {
          renderer: gl.getParameter(gl.RENDERER),
          maxTexture: gl.getParameter(gl.MAX_TEXTURE_SIZE),
        })
      }
      // One GLView fires this once — expo-gl clears `onSurfaceCreate` after the
      // first call (GLView.swift) — so it only runs again when the view itself
      // is remounted, with a brand-new context. Everything built on the old one
      // is invalid then, including a picked still, which is rebuilt from its
      // file. (The system photo picker does not get here: it presents as a page
      // sheet, so the GLView never leaves the window.)
      rendererRef.current?.dispose()
      textureRef.current = null
      setTextureReady(false)
      dirtyRef.current = true

      photoTexRef.current = null
      if (photoRef.current) {
        try {
          photoTexRef.current = uploadPhoto(gl, photoRef.current.uri)
        } catch {
          // Better the live camera than a blank screen.
          sourceRef.current = 'camera'
          stateRef.current.source = 'camera'
          setSource('camera')
        }
      }
      try {
        const renderer = createRenderer(gl)
        // Layout may well have landed before the context did.
        renderer.setSize(surfaceRef.current.width, surfaceRef.current.height)
        rendererRef.current = renderer
        applyClipSize()
        setGlReady(true)
      } catch (e) {
        setError(e.message)
      }
    },
    [applyClipSize, uploadPhoto],
  )

  // The camera texture can only be created once both the GL surface and the
  // camera session exist, which happen in an unpredictable order.
  useEffect(() => {
    if (!glReady || !cameraReady || textureRef.current) return
    let cancelled = false
    ;(async () => {
      // The native camera view can register a beat after `onCameraReady`, so
      // give it a few tries before declaring failure.
      for (let attempt = 0; attempt < 4 && !cancelled; attempt++) {
        try {
          const texture = await glViewRef.current.createCameraTextureAsync(cameraRef.current)
          if (cancelled) return
          textureRef.current = texture
          setTextureReady(true)
          return
        } catch (e) {
          if (attempt === 3) setError(`camera texture: ${e.message}`)
          else await new Promise((r) => setTimeout(r, 350))
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [glReady, cameraReady])

  /**
   * Write a file to the camera roll.
   *
   * Permission is asked of the module directly rather than read off the hook,
   * whose cached answer can be a render behind, and "add photos only" is
   * exactly the access this needs. Throws on refusal so the caller can say so:
   * a save that silently does nothing is indistinguishable from a dead shutter.
   */
  const saveToRoll = useCallback(async (uri) => {
    let permission = await MediaLibrary.getPermissionsAsync(true, ['photo'])
    if (!permission.granted && permission.canAskAgain) {
      permission = await MediaLibrary.requestPermissionsAsync(true, ['photo'])
    }
    if (!permission.granted) {
      throw new Error('Photos access is off. Enable "Add Photos Only" for Expo Go in Settings.')
    }
    await writeToLibrary(uri)
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
  }, [])

  // --- clips ---------------------------------------------------------------

  /**
   * Encode what was captured and write it straight to the camera roll. A clip
   * is an animated GIF because Expo Go cannot write a video — see
   * `src/lib/gif.js` for why that is not a shortcut.
   */
  const finishClip = useCallback(async () => {
    const frames = framesRef.current
    framesRef.current = []
    recordingRef.current = false
    setRecording(false)
    clipProgress.setValue(0)

    // A tap rather than a recording; nothing worth encoding.
    if (frames.length < 2) {
      pausedRef.current = false
      return
    }

    // Hold the loop: the encode is one long synchronous block, and the preview
    // would only compete with it for the JS thread.
    pausedRef.current = true
    setEncoding(true)
    // Yield once so the encoding state paints before the thread blocks.
    await new Promise((resolve) => setTimeout(resolve, 0))

    try {
      // Stood up the same way a photo is: by how the phone was held when the
      // hold began, so a clip never comes out half one way, half the other —
      // and, of a still, cropped to the picture first, as a photo of it is.
      const { width: w, height: h } = clipSizeRef.current
      const stillScale = clipStillScaleRef.current
      const rect = stillScale ? pictureRect(stillScale, w, h) : null
      const turned = frames.map((frame) => {
        const cut = rect ? cropFrame(frame, w, h, rect) : { data: frame, width: w, height: h }
        return rotateFrame(cut.data, cut.width, cut.height, clipTurnRef.current)
      })
      const { width, height } = turned[0]
      const bytes = encodeGif(
        turned.map((f) => f.data),
        width,
        height,
        { fps: CLIP.fps, colours: CLIP.colours },
      )
      const file = new File(Paths.cache, `pointillist-${Date.now()}.gif`)
      file.create({ overwrite: true })
      // Uint8Array goes straight across: the native `write` takes a typed array
      // as well as a string, so there is no base64 round trip to pay for. It is
      // async from SDK 58 — unawaited, the save below could race the write and
      // hand the camera roll a half-written GIF.
      await file.write(bytes)
      await saveToRoll(file.uri)
    } catch (e) {
      Alert.alert('Could not save that clip', e?.message ? String(e.message) : 'Unknown error')
    } finally {
      setEncoding(false)
      pausedRef.current = false
    }
  }, [clipProgress, saveToRoll])

  /** One recorded frame, throttled to the clip's frame rate. */
  const captureClipFrame = useCallback(() => {
    const renderer = rendererRef.current
    const texture = activeTexture()
    if (!renderer || !texture) return
    const now = Date.now()
    if (now - lastGrabRef.current < 1000 / CLIP.fps) return
    const frame = renderer.grabFrame({
      ...stateRef.current,
      cameraTexture: texture,
    })
    if (!frame) return
    lastGrabRef.current = now
    framesRef.current.push(frame)
    clipProgress.setValue(framesRef.current.length / CLIP_FRAMES)
    if (framesRef.current.length >= CLIP_FRAMES) finishClip()
  }, [activeTexture, clipProgress, finishClip])

  /** Held the shutter: begin a clip. */
  const startClip = useCallback(() => {
    if (recordingRef.current) return
    framesRef.current = []
    lastGrabRef.current = 0
    clipTurnRef.current = turnRef.current
    // A still's clip is cropped to the picture as it sits now, so it starts
    // settled rather than part-way through a turn (see `capture`).
    const still = stateRef.current.source === 'photo'
    clipStillScaleRef.current = still ? stillScaleFor(turnRef.current) : null
    if (still) turnStillTo(turnRef.current, 0)
    clipProgress.setValue(0)
    recordingRef.current = true
    setRecording(true)
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
  }, [clipProgress, stillScaleFor, turnStillTo])

  /**
   * Let go: end the clip. Guarded because `onPressOut` also fires for an
   * ordinary tap, which must stay a photo rather than a zero-length clip.
   */
  const stopClipIfRecording = useCallback(() => {
    if (recordingRef.current) finishClip()
  }, [finishClip])

  useEffect(() => {
    if (!glReady) return
    let frames = 0
    let since = Date.now()

    const tick = () => {
      rafRef.current = requestAnimationFrame(tick)
      if (pausedRef.current || !activeRef.current) return
      const live = sourceRef.current === 'camera'
      const recording = recordingRef.current
      // A still part-way through turning with the phone needs a frame each tick
      // until it has been drawn settled. Keyed on "not yet drawn settled", not
      // on a time window: a slow frame (or the Simulator's multi-second ones)
      // can overshoot any window, and then the final pose would never be drawn.
      const spin = stillTurnRef.current
      if (!live && spin.duration > 0) {
        composeOrientation() // the pose for now; exactly the quarter turn once due
        if (Date.now() - spin.start >= spin.duration) spin.duration = 0
      }
      // A still only changes when something it depends on does.
      if (!live && !recording && !dirtyRef.current) return
      dirtyRef.current = false

      // Backpressure. `endFrameEXP` only queues work for the GL thread
      // (EXWebGLMethodsDraw.cpp) and nothing else in a frame waits for it, so
      // a GPU slower than requestAnimationFrame would let the queue — and the
      // delay between moving a control and seeing it — grow without bound.
      // One blocking flush per drawn frame keeps JS at most a frame ahead.
      glRef.current?.flushEXP()

      // Grab before presenting, so the on-screen pass is the tick's last GL
      // work and `endFrameEXP` is not followed by offscreen draws.
      if (recording) captureClipFrame()
      const grid = draw()

      frames += 1
      const now = Date.now()
      if (now - since > 700) {
        // Only while the dev panel is up: the probe is a blocking readPixels,
        // and the setState would otherwise re-render the screen for nothing.
        if (grid && devOpenRef.current) {
          setStats({
            ...grid,
            fps: Math.round((frames * 1000) / (now - since)),
            centre: rendererRef.current?.probe() ?? null,
          })
        }
        frames = 0
        since = now
      }
    }
    tick()
    return () => cancelAnimationFrame(rafRef.current)
  }, [captureClipFrame, composeOrientation, draw, glReady])

  useEffect(() => () => rendererRef.current?.dispose(), [])

  // expo-gl cannot report its own surface size, so we tell it. Window dimensions
  // land immediately and survive rotation; `onLayout` refines them if the view
  // ever stops being exactly full screen.
  const applySize = useCallback((size) => {
    if (!(size.width > 0 && size.height > 0)) return
    surfaceRef.current = size
    rendererRef.current?.setSize(size.width, size.height)
    applyClipSize()
    // A still's fit depends on the view's shape; refit it to the new size.
    if (sourceRef.current === 'photo') turnStillTo(turnRef.current, 0)
    dirtyRef.current = true
  }, [applyClipSize, turnStillTo])

  useEffect(() => {
    applySize(toSurface(window))
  }, [applySize, window])

  const onCanvasLayout = useCallback(
    (e) => applySize(toSurface(e.nativeEvent.layout)),
    [applySize],
  )

  // --- capture -------------------------------------------------------------

  /**
   * Tap the shutter: freeze a frame, write it to the camera roll, carry on.
   *
   * There is no review step. The only acknowledgement is haptic — an impact as
   * the shutter goes and a success tick once the file lands — so shooting never
   * leaves the viewfinder. Failures do still raise an alert: the alternative is
   * a shutter that looks like it works and saves nothing.
   */
  const capture = useCallback(async () => {
    const renderer = rendererRef.current
    if (!renderer || !activeTexture()) return
    const { width, height } = renderer.size()
    if (width <= 0 || height <= 0) return

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
    // Read once, so the frame drawn, its crop and its turn all agree.
    const held = turnRef.current
    // A still is saved as the picture alone. It is settled for how the phone
    // is held first (a turn still under way snaps home for the shot), which
    // keeps the picture an upright rectangle to crop to.
    const stillScale = stateRef.current.source === 'photo' ? stillScaleFor(held) : null
    if (stillScale) turnStillTo(held, 0)
    // Held only while the framebuffer is read — `takeSnapshotAsync` must not
    // have the surface redrawn underneath it — and released before the file is
    // written, so the viewfinder never freezes for the Photos write (a
    // permission check and a library insert, hundreds of ms on a phone).
    pausedRef.current = true
    let snapshot
    try {
      draw() // make sure the framebuffer holds a fresh frame before reading it
      snapshot = await glViewRef.current.takeSnapshotAsync({
        format: 'png',
        flip: stateRef.current.snapshotFlip,
        // Explicit rect: left to itself expo-gl snapshots the ambient GL
        // viewport, i.e. whatever the last draw call happened to leave bound.
        rect: { x: 0, y: 0, width, height },
      })
    } catch (e) {
      Alert.alert('Could not save that photo', e?.message ? String(e.message) : 'Unknown error')
      return
    } finally {
      pausedRef.current = false
    }
    // Where a fitted still does not reach is bare paper: not part of the
    // picture, so not part of the photo.
    const shotW = snapshot.width || width
    const shotH = snapshot.height || height
    const crop = stillScale ? pictureRect(stillScale, shotW, shotH) : null
    const cropping = crop !== null && (crop.width < shotW || crop.height < shotH)
    if (__DEV__) {
      console.log('[pointillist] captured', {
        width: shotW,
        height: shotH,
        turn: held,
        crop: cropping ? crop : null,
      })
    }
    // The interface never turns, so a frame shot with the phone sideways is a
    // portrait buffer with the world on its side. Turning it by the way the
    // phone was held stands it up: held turned clockwise, the world's "up" is
    // the buffer's left edge, which a clockwise quarter turn puts on top.
    // The manipulator applies its steps in order: crop the buffer, then turn.
    const handles = []
    try {
      let uri = snapshot.localUri || snapshot.uri
      if (cropping || held !== 0) {
        const edit = ImageManipulator.manipulate(uri)
        handles.push(edit)
        if (cropping) {
          edit.crop({ originX: crop.x, originY: crop.y, width: crop.width, height: crop.height })
        }
        if (held !== 0) edit.rotate(held)
        const rendered = await edit.renderAsync()
        handles.push(rendered)
        uri = (await rendered.saveAsync({ format: SaveFormat.PNG })).uri
      }
      await saveToRoll(uri)
    } catch (e) {
      Alert.alert('Could not save that photo', e?.message ? String(e.message) : 'Unknown error')
    } finally {
      for (const handle of handles) {
        try {
          handle.release()
        } catch {
          // Already released.
        }
      }
    }
  }, [activeTexture, draw, saveToRoll, stillScaleFor, turnStillTo])

  // --- camera roll ---------------------------------------------------------

  /**
   * Point the shader at a still: everything that happens after the picker hands
   * back a file. Shared by the picker and the dev deep link, so the Simulator
   * exercises exactly the path a real pick takes.
   *
   * The file is normalised before it reaches GL, and that step is the fix, not
   * a nicety. Asked for `quality: 1`, `expo-image-picker` takes its fast path
   * and copies the library's *original* file (`MediaHandler.swift`), so an
   * iPhone photo arrives as HEIC. expo-gl decodes with stb_image compiled for
   * JPEG and PNG only (`EXGLImageUtils.cpp`), so a HEIC upload yields an empty
   * texture with no error: black dabs on the Ink paper, and every control looks
   * dead because black on black never changes. Re-encoding through the
   * manipulator guarantees a JPEG, applies EXIF orientation (the fast path does
   * not — the original's pixels can be stored sideways) and caps the texture
   * size, since a 48MP original would be a ~190MB upload.
   *
   * The size is measured after decoding, from the upright bitmap, rather than
   * trusted from the picker, so a sideways-tagged original cannot be squashed.
   *
   * `raw` skips normalisation. It exists only for the dev deep link, to show
   * the failure this guards against.
   */
  const loadStill = useCallback(
    async ({ uri }, { raw = false } = {}) => {
      // One at a time: a big original takes a second to decode, and a second
      // tap meanwhile would race two uploads onto the same texture slot.
      if (loadingStillRef.current) return
      loadingStillRef.current = true
      setStillBusy(true)
      const handles = []
      try {
        let file
        if (raw) {
          const { width, height } = await new Promise((resolve, reject) =>
            Image.getSize(uri, (w, h) => resolve({ width: w, height: h }), reject),
          )
          file = { uri, width, height }
        } else {
          const decode = ImageManipulator.manipulate(uri)
          handles.push(decode)
          const upright = await decode.renderAsync()
          handles.push(upright)
          let image = upright
          const longest = Math.max(upright.width, upright.height)
          if (longest > MAX_PHOTO_PX) {
            const scale = MAX_PHOTO_PX / longest
            const shrink = ImageManipulator.manipulate(upright).resize({
              width: Math.round(upright.width * scale),
              height: Math.round(upright.height * scale),
            })
            handles.push(shrink)
            image = await shrink.renderAsync()
            handles.push(image)
          }
          file = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.92 })
        }

        const gl = glRef.current
        if (!gl) throw new Error('the GL surface is not ready yet')

        // No dimensions would give a NaN aspect, which propagates through the
        // transform and renders nothing at all.
        const aspect = file.width > 0 && file.height > 0 ? file.width / file.height : 3 / 4

        const texture = uploadPhoto(gl, file.uri)
        if (photoTexRef.current) gl.deleteTexture(photoTexRef.current)
        photoTexRef.current = texture
        photoRef.current = { uri: file.uri, aspect }
        console.log('[pointillist] photo ready', {
          source: uri,
          prepared: file.uri,
          size: `${file.width}x${file.height}`,
          raw,
        })

        // Remember the camera's own aspect so returning to it keeps any dev-panel
        // calibration rather than snapping back to the compiled-in default.
        if (sourceRef.current === 'camera') cameraAspectRef.current = stateRef.current.texAspect
        stateRef.current.texAspect = aspect
        stateRef.current.mirror = false
        stateRef.current.source = 'photo'
        sourceRef.current = 'photo'
        turnStillTo(turnRef.current, 0)
        setPickedUri(file.uri)
        setSource('photo')
      } catch (e) {
        Alert.alert('Could not load that photo', String(e?.message ?? e))
      } finally {
        // Native image buffers are held until released, and a decoded original
        // is the biggest allocation this app makes.
        for (const handle of handles) {
          try {
            handle.release()
          } catch {
            // Already released or never materialised; nothing to free.
          }
        }
        loadingStillRef.current = false
        setStillBusy(false)
      }
    },
    [turnStillTo, uploadPhoto],
  )

  /** Bring a still in from the camera roll and point the shader at it. */
  const pickPhoto = useCallback(async () => {
    let result
    try {
      result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 })
    } catch (e) {
      Alert.alert('Could not open the camera roll', String(e?.message ?? e))
      return
    }
    if (result.canceled || !result.assets?.length) return
    await loadStill(result.assets[0])
  }, [loadStill])

  /** Back to the live camera, restoring its own geometry. */
  const returnToCamera = useCallback(() => {
    stateRef.current.texAspect = cameraAspectRef.current
    stateRef.current.mirror = mirrorFor(facing)
    stateRef.current.source = 'camera'
    sourceRef.current = 'camera'
    composeOrientation()
    setSource('camera')
  }, [composeOrientation, facing])

  // --- dev panel -----------------------------------------------------------

  const openDev = useCallback(() => {
    const { orientationIndex, texAspect, snapshotFlip, stagger } = stateRef.current
    devOpenRef.current = true
    setDev({
      orientationIndex,
      texAspect,
      snapshotFlip,
      stagger,
      canvasTest: canvasTestRef.current,
    })
  }, [])

  const closeDev = useCallback(() => {
    devOpenRef.current = false
    setDev(null)
  }, [])

  // Where each parameter currently sits, so reopening its picker starts from
  // the value in force rather than the compiled-in default.
  // (Paper and shape are indices into PAPERS and SHAPES.)
  const valuesRef = useRef({
    paper: 0,
    shape: 0,
    dotSize: CONTROLS.dotSize.value,
    colour: CONTROLS.colour.value,
    palette: CONTROLS.palette.value,
  })

  // Every mode in the strip writes through here, so the render loop and a
  // reopened sheet agree. Stable identity, because the sheet is memoised and
  // must not re-render while it is being dragged.
  const applyMode = useCallback((id, next) => {
    valuesRef.current[id] = next
    const state = stateRef.current
    if (id === 'dotSize') state.dotSize = toDevicePx(next)
    else if (id === 'colour') state.saturation = next
    else if (id === 'palette') state.levels = next
    else if (id === 'paper') state.paper = PAPERS[next].colour
    else if (id === 'shape') state.shape = SHAPES[next].value
    dirtyRef.current = true
  }, [])

  // Writes only what the patch changes. Writing the panel's whole snapshot
  // back would restore values captured when it opened — a still picked since
  // would get the camera's aspect and stretch.
  const setDevValue = useCallback(
    (patch) => {
      const state = stateRef.current
      for (const key of ['orientationIndex', 'texAspect', 'snapshotFlip', 'stagger']) {
        if (key in patch) state[key] = patch[key]
      }
      if ('canvasTest' in patch) canvasTestRef.current = patch.canvasTest
      composeOrientation()
      dirtyRef.current = true
      setDev((prev) => ({ ...prev, ...patch }))
    },
    [composeOrientation],
  )

  // --- strip ↔ sheet ---------------------------------------------------------

  const openPicker = useCallback(() => {
    setPickerOpen(true)
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
  }, [])
  const closePicker = useCallback(() => setPickerOpen(false), [])

  // One value drives the swap: the strip fades down and out, the sheet rises
  // into its place, and in portrait the shutter row lifts just enough to clear
  // the sheet, so the shutter is never covered and drops back on close. Only
  // opacity and transform animate, which Reanimated applies on its fast path.
  const open = useSharedValue(0)
  const reducedMotion = useReducedMotion()
  useEffect(() => {
    const to = pickerOpen ? 1 : 0
    // Reduced motion: the swap happens, nothing travels.
    if (reducedMotion) open.set(to)
    else open.set(withSpring(to, pickerOpen ? OPEN_SPRING : CLOSE_SPRING))
  }, [open, pickerOpen, reducedMotion])

  const [sheetHeight, setSheetHeight] = useState(0)
  const onSheetLayout = useCallback((e) => setSheetHeight(Math.round(e.nativeEvent.layout.height)), [])
  const lift = useSharedValue(0)
  // Far enough to put the sheet wholly below the screen's edge; a generous
  // guess until its height has been measured.
  const parked = useSharedValue(600)
  const portrait = window.width <= window.height
  useEffect(() => {
    // Where the shutter row's bottom edge sits with the strip showing, against
    // where it has to be to clear the open sheet.
    const shutterBottom = insets.bottom + STRIP_BOTTOM + STRIP_HEIGHT + SHUTTER_GAP
    const sheetTop = SHEET_INSET + sheetHeight + SHUTTER_GAP
    lift.set(portrait ? Math.max(0, sheetTop - shutterBottom) : 0)
    if (sheetHeight > 0) parked.set(sheetHeight + SHEET_INSET + 24)
  }, [insets.bottom, lift, parked, portrait, sheetHeight])

  const stripStyle = useAnimatedStyle(() => ({
    opacity: 1 - open.get(),
    transform: [{ translateY: reducedMotion ? 0 : 8 * open.get() }],
  }))
  // The sheet rises from below the edge rather than fading in. Its glass is
  // created while it is hidden, and a visual-effect view first put on screen
  // inside a container at opacity 0 never renders its material — the strip,
  // first shown at full opacity, fades out and back without harm, but a sheet
  // mounted invisible came up as bare text over the picture. So the sheet
  // never changes opacity: it is parked off screen at full opacity instead.
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - open.get()) * parked.get() }],
  }))
  const liftStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -lift.get() * open.get() }],
  }))

  // --- dev deep links (Simulator only; see src/dev/devLinks.js) -----------

  useEffect(() => {
    // Where `?still=fixture:<name>` looks: copy fixtures into this directory.
    if (__DEV__) console.log('[pointillist] dev cache', Paths.cache.uri)
  }, [])

  const onDevLink = useCallback(
    async (params) => {
      // Range-checked: an index out of range (or NaN) would crash the render
      // that reads MODES[n] / PAPERS[n].
      const index = (raw, length) => {
        const n = Number(raw)
        return Number.isInteger(n) && n >= 0 && n < length ? n : null
      }
      const value = (raw, { min, max }) => {
        const n = Number(raw)
        return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null
      }
      const paperAt = index(params.paper, PAPERS.length)
      if (paperAt !== null) applyMode('paper', paperAt)
      const shapeAt = index(params.shape, SHAPES.length)
      if (shapeAt !== null) applyMode('shape', shapeAt)
      const slow = Number(params.turnMs)
      if (Number.isFinite(slow) && slow >= 0) turnMsRef.current = slow
      // Pretend the phone is held a given way (0, 90, -90, 180), since the
      // Simulator has no accelerometer; `turn=off` hands back to the sensor.
      if (params.turn === 'off') {
        forcedTurnRef.current = null
      } else if (['0', '90', '-90', '180'].includes(params.turn)) {
        forcedTurnRef.current = Number(params.turn)
        turnRef.current = forcedTurnRef.current
        setTurn(forcedTurnRef.current)
      }
      for (const [key, id] of [['size', 'dotSize'], ['colour', 'colour'], ['palette', 'palette']]) {
        const v = params[key] != null ? value(params[key], CONTROLS[id]) : null
        if (v !== null) applyMode(id, v)
      }
      const modeAt = index(params.mode, MODES.length)
      if (modeAt !== null) setModeIndex(modeAt)
      if (params.sheet === 'open') openPicker()
      else if (params.sheet != null) closePicker()
      if (params.still) {
        const name = params.still.replace(/^fixture:/, '')
        await loadStill({ uri: new File(Paths.cache, name).uri }, { raw: params.raw === '1' })
      }
      if (params.dev === 'open') openDev()
      else if (params.dev != null) closeDev()
      // The shutter, as a tap would press it: a real snapshot and a real save.
      if (params.capture != null) await capture()
    },
    [applyMode, capture, closeDev, closePicker, loadStill, openDev, openPicker],
  )
  useDevLinks(onDevLink)

  // --- render --------------------------------------------------------------

  if (camPerm && !camPerm.granted) {
    return (
      <View style={styles.gate}>
        <Text style={styles.gateTitle}>Pointillist needs the camera</Text>
        <Text style={styles.gateBody}>
          Everything is rendered on-device. Nothing is uploaded, and photos only leave the app when
          you save them to your camera roll.
        </Text>
        <Pressable onPress={requestCamPerm} style={styles.gateButton}>
          <Text style={styles.gateButtonText}>Allow camera</Text>
        </Pressable>
      </View>
    )
  }

  // In photo mode there is no camera texture to wait on — the still is the source.
  const canShoot = source === 'photo' ? Boolean(pickedUri) : textureReady

  const mode = MODES[modeIndex]
  const devPanel = dev ? (
    <DevPanel state={dev} set={setDevValue} stats={stats} onClose={closeDev} />
  ) : null

  const roll = (
    <Reanimated.View style={uprightStyle}>
      <RollButton
        onPress={pickPhoto}
        uri={pickedUri}
        active={source === 'photo'}
        busy={recording || encoding}
        loading={stillBusy}
      />
    </Reanimated.View>
  )
  const flip = (
    <Reanimated.View style={uprightStyle}>
      <FlipButton
        live={source === 'photo'}
        onPress={source === 'photo' ? returnToCamera : flipCamera}
        onLongPress={openDev}
      />
    </Reanimated.View>
  )
  const shutter = (
    <ShutterButton
      onPress={capture}
      onLongPress={startClip}
      onPressOut={stopClipIfRecording}
      busy={!canShoot || encoding}
      recording={recording}
      progress={clipProgress}
    />
  )

  // The strip and the sheet share one place: opening a parameter swaps one for
  // the other, so whichever is hidden must not take touches or VoiceOver focus.
  const strip = (
    <Reanimated.View
      style={stripStyle}
      pointerEvents={pickerOpen ? 'none' : 'auto'}
      accessibilityElementsHidden={pickerOpen}
      importantForAccessibility={pickerOpen ? 'no-hide-descendants' : 'auto'}
    >
      <ModeStrip modes={MODES} index={modeIndex} onChange={setModeIndex} onOpen={openPicker} />
    </Reanimated.View>
  )
  const sheet = (
    <Reanimated.View
      style={[styles.sheetLayer, sheetStyle]}
      pointerEvents={pickerOpen ? 'box-none' : 'none'}
      accessibilityElementsHidden={!pickerOpen}
      importantForAccessibility={pickerOpen ? 'auto' : 'no-hide-descendants'}
      onLayout={onSheetLayout}
    >
      <View style={styles.sheetInner}>
        <PickerSheet
          mode={mode}
          value={valuesRef.current[mode.id]}
          format={FORMATS[mode.id]}
          onChange={applyMode}
          onClose={closePicker}
          visible={pickerOpen}
        />
      </View>
    </Reanimated.View>
  )
  return (
    <View style={styles.root}>
      {/* Order matters and `zIndex` must not be used anywhere in this tree.
          React Native implements zIndex on iOS by reordering subviews, which
          calls `removeFromSuperview` — and expo-gl's GLView destroys its GL
          context there, deleting the framebuffer it presents from. The symptom
          is vicious: our own offscreen pass keeps working, so the pipeline
          looks healthy while nothing ever reaches the screen. Plain document
          order already stacks these correctly. */}
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing={facing}
        onCameraReady={() => setCameraReady(true)}
      />
      {/* No MSAA: everything here is one full-screen triangle, whose edges are
          off screen, so multisampling only added a 4x resolve every frame. The
          shader antialiases the dab edges itself. */}
      <GLView
        ref={glViewRef}
        style={StyleSheet.absoluteFill}
        msaaSamples={0}
        onLayout={onCanvasLayout}
        onContextCreate={onContextCreate}
      />

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {/* The interface is locked to portrait, as the stock camera's is, so this
          layout never changes: the shutter row — roll, shutter, flip — and the
          mode strip under it. Turning the phone turns only the two small
          buttons (`uprightStyle`); the picture needs nothing (see
          `composeOrientation`). */}
      <View
        style={[styles.shutterDock, { bottom: insets.bottom + STRIP_BOTTOM + STRIP_HEIGHT + SHUTTER_GAP }]}
        pointerEvents="box-none"
      >
        <Reanimated.View style={[styles.lifted, liftStyle]} pointerEvents="box-none">
          {devPanel}
          <View style={styles.shutterRow}>
            <View style={styles.sideSlot}>{roll}</View>
            {shutter}
            <View style={styles.sideSlot}>{flip}</View>
          </View>
        </Reanimated.View>
      </View>
      <View
        style={[styles.stripDock, { paddingBottom: insets.bottom + STRIP_BOTTOM }]}
        pointerEvents="box-none"
      >
        {strip}
      </View>

      {/* Last in document order, so it sits above both docks without zIndex. */}
      {sheet}

      {encoding ? (
        <View style={styles.encodingWrap} pointerEvents="none">
          <Glass radius={16} style={styles.encodingPill}>
            <ActivityIndicator color="#fff" />
            <GlassLabel>Developing the clip…</GlassLabel>
          </Glass>
        </View>
      ) : null}

      <StatusBar style="light" />
    </View>
  )
}

export default function App() {
  // Gesture Handler needs its root above everything that uses it. The tree
  // under it is static — nothing here is reordered around the GLView.
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <Studio />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  // The shutter row: anchored just above the strip (its `bottom` is set inline
  // from the safe area), and growing upward when the dev panel is up.
  shutterDock: { position: 'absolute', left: 0, right: 0, paddingHorizontal: 20 },
  lifted: { gap: 12 },
  stripDock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  // Hangs from the bottom of the screen in the strip's place; the strip itself
  // lives in its own dock.
  sheetLayer: {
    position: 'absolute',
    left: SHEET_INSET,
    right: SHEET_INSET,
    bottom: SHEET_INSET,
    alignItems: 'center',
  },
  sheetInner: { width: '100%', maxWidth: 420 },
  shutterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    paddingTop: 4,
  },
  sideSlot: { width: 60, alignItems: 'center' },
  encodingWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  encodingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 20,
  },
  errorBox: {
    position: 'absolute',
    left: 20,
    right: 20,
    top: '45%',
    padding: 16,
    borderRadius: 14,
    backgroundColor: 'rgba(120,20,16,0.85)',
  },
  errorText: { color: '#fff', fontSize: 12, lineHeight: 18 },
  gate: { flex: 1, backgroundColor: '#0a0a0b', alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14 },
  gateTitle: { color: '#fff', fontSize: 19, letterSpacing: 0.2 },
  gateBody: { color: '#fff', opacity: 0.6, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  gateButton: { marginTop: 10, backgroundColor: '#fff', borderRadius: 999, paddingVertical: 13, paddingHorizontal: 28 },
  gateButtonText: { color: '#0a0a0b', fontSize: 14, fontWeight: '600' },
})
