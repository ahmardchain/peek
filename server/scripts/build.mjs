// Bundles the function into api/index.js (Vercel's build step, see vercel.json).
// Bundling inlines our own modules, including the verdict logic shared with the app (../app/src/verdict),
// so the deployed function has no extensionless ESM imports and no files outside this folder.
// npm packages stay external and are traced from node_modules by Vercel.
import { mkdirSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'

await build({
  entryPoints: ['src/entry.ts'],
  outfile: 'api/index.js',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  packages: 'external',
  logLevel: 'info',
})

// Vercel expects a static output folder when a build command is set. There are no static files:
// every path is rewritten to the function.
mkdirSync('public', { recursive: true })
writeFileSync('public/.gitkeep', '')
