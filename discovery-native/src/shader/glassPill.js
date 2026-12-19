import { Skia } from '@shopify/react-native-skia'
import { GLASS_PILL_SKSL } from './glassPill.sksl.js'

// The FAB's glass (see glassPill.sksl.js). Null if it fails to compile; the grid then skips it.
export const glassPillEffect = Skia.RuntimeEffect.Make(GLASS_PILL_SKSL)
