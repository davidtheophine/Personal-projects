// The iPhone's Taptic Engine through expo-haptics, as a tiny player the haptic patterns
// (drawHaptics, waterHaptics) are written against, so they can be tested with a fake. Web: silent.
import { Platform } from 'react-native'
import * as Haptics from 'expo-haptics'

const native = Platform.OS !== 'web'
const S = Haptics.ImpactFeedbackStyle
const STYLES = { soft: S.Soft, light: S.Light, medium: S.Medium, heavy: S.Heavy, rigid: S.Rigid }
const quiet = () => {}

export const hapticPlayer = {
  // the lightest, crispest tap there is (a selection tick): what the fizz is made of
  tick() {
    if (native) Haptics.selectionAsync().catch(quiet)
  },
  impact(style) {
    if (native) Haptics.impactAsync(STYLES[style] || S.Light).catch(quiet)
  },
  success() {
    if (native) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(quiet)
  },
}
