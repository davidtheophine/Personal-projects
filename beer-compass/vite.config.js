import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The shared three.js scene lives in the EXPO app, not here. Metro can't resolve outside
// its own project root, so the native app has to own the files and the lab reaches in.
// (This is the reverse of island-dj/island-dj-native.)
const NATIVE = path.resolve(import.meta.dirname, '../beer-compass-native/src')

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@scene': path.join(NATIVE, 'scene'),
      '@lib': path.join(NATIVE, 'lib'),
      '@data': path.join(NATIVE, 'data'),
      '@assets': path.resolve(NATIVE, '../assets'),
    },
  },
  server: { fs: { allow: [import.meta.dirname, NATIVE] } },
})
