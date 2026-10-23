import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const labRoot = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  root: labRoot,
  publicDir: resolve(labRoot, 'public'),
  resolve: { alias: { '@shield-engine': resolve(labRoot, '../dist/index.js') } },
  server: {
    host: '127.0.0.1',
    port: 4179,
    strictPort: true,
    fs: { allow: [resolve(labRoot, '..')] },
    hmr: { host: '127.0.0.1', protocol: 'ws', clientPort: 4179 }
  },
  preview: { host: '127.0.0.1', port: 4179, strictPort: true },
  build: { outDir: resolve(labRoot, 'dist'), emptyOutDir: true }
})
