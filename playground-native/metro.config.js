// Learn more: https://docs.expo.dev/guides/customizing-metro/
const path = require('path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)

// Every prototype under prototypes/ imports react-native-safe-area-context.
// Point those imports (and only those) at a shim whose SafeAreaProvider is a
// passthrough. Why: a prototype mounts inside the hub's stage while the stage
// is scaled down to its card, and a nested native provider measures itself
// under that transform: it reports the card's insets (top 0) and keeps them.
// With the shim, prototypes read the hub's root provider, which always
// measures the full, untransformed window. See src/hub/shims/.
const PROTOTYPES = path.join(__dirname, 'prototypes') + path.sep
const SAFE_AREA_SHIM = path.join(__dirname, 'src', 'hub', 'shims', 'safe-area-context.js')

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (
    moduleName === 'react-native-safe-area-context' &&
    context.originModulePath.startsWith(PROTOTYPES)
  ) {
    return { type: 'sourceFile', filePath: SAFE_AREA_SHIM }
  }
  return context.resolveRequest(context, moduleName, platform)
}

module.exports = config
