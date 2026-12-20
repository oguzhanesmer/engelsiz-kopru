import { build } from 'esbuild'
await build({
  entryPoints: ['src/main.tsx'],
  bundle: true,
  minify: true,
  external: ['node:*', './ornek.webp', './istanbul-tid.webp'],
  outfile: '../Web/app.js',
  loader: { '.woff2': 'dataurl', '.png': 'dataurl', '.sql': 'text' },
  target: 'safari16',
  legalComments: 'linked',
})
