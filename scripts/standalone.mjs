import { build } from 'vite'
import { readFile, mkdir, writeFile } from 'node:fs/promises'

// Both downloads include fonts, art, and validated data. Only portable mode
// checks the upstream data files on opening the page.
const mode = process.argv[2]
if (!['offline', 'portable'].includes(mode)) throw Error('Invalid single-file build mode')
const { output } = await build({
  mode,
  build: { write: false, assetsInlineLimit: 2_000_000, modulePreload: false, rolldownOptions: { output: { codeSplitting: false } } },
})
const js = output.find(file => file.type === 'chunk' && file.isEntry)
const css = output.find(file => file.fileName.endsWith('.css'))
const page = output.find(file => file.fileName === 'index.html')
const notices = await readFile('public/THIRD-PARTY-NOTICES.txt', 'utf8')
const icon = output.find(file => file.fileName.endsWith('.svg'))
const html = page.source
  .replace('./' + icon.fileName, 'data:image/svg+xml;base64,' + Buffer.from(icon.source).toString('base64'))
  .replace(/<script type="module"[^>]+><\/script>/, () =>
    '<script type="module">' + js.code.replaceAll('</script', '<\\/script') + '</script>')
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + css.source + '</style>')
  .replace('</body>', () => '<script type="text/plain" id="licenses">' + notices + '</script></body>')
if (output.length !== 4 || html.includes('href="./assets/') || html.includes('src="./assets/')) {
  throw Error('Single-file build still has external dependencies')
}
await mkdir('dist', { recursive: true })
await writeFile(mode === 'portable' ? 'dist/RankAI.html' : 'dist/RankAI-offline.html', html)
