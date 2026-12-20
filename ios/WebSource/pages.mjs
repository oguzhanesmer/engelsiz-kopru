// Run only when publishing to GitHub Pages, which lets browsers keep files for ten minutes.
// The page gets a version, and an old copy moves to the new one as it opens.
import { readFileSync, writeFileSync } from 'node:fs'
const [folder, version] = process.argv.slice(2)
if (!folder || !/^\w+$/.test(version || '')) throw new Error('Kullanım: node pages.mjs <klasör> <sürüm>')
const file = folder + '/index.html'
let html = readFileSync(file, 'utf8')
function swap(from, to) {
  if (html.split(from).length !== 2) throw new Error('index.html içinde bulunamadı: ' + from)
  html = html.replace(from, () => to)
}
swap('href="app.css"', `href="app.css?v=${version}"`)
swap('src="app.js"', `src="app.js?v=${version}"`)
swap(
  '</title>',
  `</title>
    <script>
      fetch('version.txt?' + Date.now(), { cache: 'no-store' })
        .then((r) => (r.ok ? r.text() : ''))
        .then((v) => {
          if (/^\\w+$/.test(v) && v !== '${version}' && location.search !== '?v=' + v)
            location.replace('?v=' + v + location.hash)
        })
        .catch(() => {})
    </script>`,
)
writeFileSync(file, html)
writeFileSync(folder + '/version.txt', version)
