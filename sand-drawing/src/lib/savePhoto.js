// Save to Photos (iPhone). expo-gl reads the last frame straight out of the engine's offscreen
// render target into a JPEG (that target's rows are top first, the opposite of GL's screen, hence
// flip), then expo-media-library adds it to the library. Only "add photos" access is asked for.
// It's the GL frame alone, so none of the buttons are in the picture.
import { GLView } from 'expo-gl'
import { Asset, requestPermissionsAsync } from 'expo-media-library'

export async function savePhoto(engine) {
  const perm = await requestPermissionsAsync(true)
  if (!perm.granted) {
    throw new Error(perm.canAskAgain === false ? 'Allow Expo Go to add to Photos in Settings' : 'Photos access is needed to save')
  }
  const target = engine.frameTarget
  if (!target) throw new Error('Nothing drawn yet')
  const shot = await GLView.takeSnapshotAsync(engine.gl, {
    framebuffer: target.framebuffer,
    rect: { x: 0, y: 0, width: target.width, height: target.height },
    flip: true,
    format: 'jpeg',
    compress: 0.92,
  })
  await Asset.create(shot.uri)
  return { width: shot.width, height: shot.height }
}
