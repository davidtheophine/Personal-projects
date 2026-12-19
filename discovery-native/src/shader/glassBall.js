import { Skia } from '@shopify/react-native-skia'
import { GLASS_BALL_SKSL } from './glassBall.sksl.js'

// The glass ball each cover is drawn in (see glassBall.sksl.js). Null if it fails to compile;
// the grid then draws flat covers.
export const glassBallEffect = Skia.RuntimeEffect.Make(GLASS_BALL_SKSL)
