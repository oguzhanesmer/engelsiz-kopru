import { readdirSync, rmSync } from 'node:fs'
import { build } from 'esbuild'

const { metafile } = await build({
  entryPoints: { app: 'src/main.tsx' },
  bundle: true,
  splitting: true,
  format: 'esm',
  external: ['/ornek.webp', '/istanbul-tid.webp'],
  minify: true,
  charset: 'utf8',
  outdir: 'public',
  chunkNames: 'chunk-[name]-[hash]',
  loader: { '.woff2': 'file', '.png': 'dataurl' },
  assetNames: '[name]',
  target: 'es2022',
  legalComments: 'linked',
  metafile: true,
})
// Chunk names change with their content; drop the ones this build no longer uses.
const current = Object.keys(metafile.outputs).map((path) => path.replace('public/', ''))
for (const file of readdirSync('public'))
  if (file.startsWith('chunk-') && !current.includes(file)) rmSync('public/' + file)
