const path = require('node:path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)

// three is ESM-only. Its package `main` still points at build/three.cjs, which is now only a
// deprecation shim that calls `process.emitWarning(...)` before re-exporting the module.
// Hermes has no `process.emitWarning`, so evaluating it throws on the device (it bundles
// fine, because bundling never evaluates). Send every bare `three` request to the ES module
// itself. Subpaths (three/addons/*) are left alone. (Found in Beer Compass v1, Sept 2026.)
const THREE_ESM = path.resolve(__dirname, 'node_modules/three/build/three.module.js')
const upstream = config.resolver.resolveRequest

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'three') return { type: 'sourceFile', filePath: THREE_ESM }
  return (upstream ?? context.resolveRequest)(context, moduleName, platform)
}

// The lab (a separate Vite app) lives in ./lab with its own node_modules; keep Metro out of it.
config.resolver.blockList = [/\/lab\/.*/, /\/\.lab\/.*/]

module.exports = config
