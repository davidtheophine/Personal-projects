const path = require('node:path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)

// three is ESM-only from 0.186 on. Its package `main` still points at build/three.cjs, but
// that file is now nothing but a deprecation shim:
//
//     process.emitWarning('`require("three")` is deprecated...')
//     module.exports = require('./three.module.js')
//
// `process.emitWarning` is a Node API. Hermes doesn't have it, so evaluating that module
// throws — and since @react-three/fiber's published bundle does `require("three")`, and
// Metro resolves bare specifiers through `main` by default, the whole app dies on the first
// require. It bundles perfectly, because bundling never evaluates anything: the failure
// only shows up on a device.
//
// So send every bare `three` request straight to the ES module the shim would have
// re-exported. Subpaths (three/addons/*) are left alone, and this also guarantees the app
// and @react-three/fiber share one three instance rather than one each.
const THREE_ESM = path.resolve(__dirname, 'node_modules/three/build/three.module.js')
const upstreamResolveRequest = config.resolver.resolveRequest

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'three') {
    return { type: 'sourceFile', filePath: THREE_ESM }
  }
  return (upstreamResolveRequest ?? context.resolveRequest)(context, moduleName, platform)
}

module.exports = config
