// Builds the Peek API for Vercel using the Build Output API (https://vercel.com/docs/build-output-api).
// We write .vercel/output ourselves, so the function exists even though nothing under api/ is committed:
// Vercel only auto-detects api/ files that are in the repository before the build runs.
//
// esbuild bundles src/node-entry.ts with every dependency, including the verdict logic shared with the app
// (../app/src/verdict), so the function needs no node_modules and no files outside this folder at runtime.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'

const out = '.vercel/output'
const fn = `${out}/functions/index.func`

rmSync(out, { recursive: true, force: true })
mkdirSync(fn, { recursive: true })
mkdirSync(`${out}/static`, { recursive: true })

await build({
  entryPoints: ['src/node-entry.ts'],
  outfile: `${fn}/index.mjs`,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  // Some dependencies are CommonJS and call require(); give the ESM bundle one.
  banner: { js: "import { createRequire as __peekCreateRequire } from 'node:module'; const require = __peekCreateRequire(import.meta.url);" },
  logLevel: 'info',
})

writeFileSync(
  `${fn}/.vc-config.json`,
  JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false }, null, 2),
)

// Every path goes to the one function; src/index.ts does the routing.
writeFileSync(
  `${out}/config.json`,
  JSON.stringify({ version: 3, routes: [{ handle: 'filesystem' }, { src: '/(.*)', dest: '/index' }] }, null, 2),
)
