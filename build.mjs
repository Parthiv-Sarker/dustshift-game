import fs from 'node:fs'
import { build } from 'esbuild'
const read = (f) => fs.readFileSync(f, 'utf8')
const fonts = [
  ['exo-2', 900, 'italic', 'Title'],
  ['space-grotesk', 500, 'normal', 'Space'],
  ['space-grotesk', 700, 'normal', 'Space'],
  ['dm-mono', 400, 'normal', 'Mono'],
  ['barlow-condensed', 700, 'normal', 'Tall'],
]
let css = ''
for (const [face, weight, style, name] of fonts) {
  const folder = 'node_modules/@fontsource/' + face
  const b64 = fs
    .readFileSync(folder + '/files/' + face + '-latin-' + weight + '-' + style + '.woff2')
    .toString('base64')
  css +=
    '@font-face{font-family:' +
    name +
    ';src:url(data:font/woff2;base64,' +
    b64 +
    ') format("woff2");font-weight:' +
    weight +
    ';}'
  fs.copyFileSync(folder + '/LICENSE', 'licenses/' + face + '.txt')
}
for (const pkg of ['three', 'ws'])
  fs.copyFileSync('node_modules/' + pkg + '/LICENSE', 'licenses/' + pkg + '.txt')
const out = await build({
  entryPoints: ['src/game.js'],
  bundle: true,
  minify: true,
  write: false,
  format: 'iife',
  target: 'es2021',
})
const legal = fs
  .readdirSync('licenses')
  .map((f) => f + '\n' + read('licenses/' + f))
  .join('\n')
fs.mkdirSync('dist', { recursive: true })
fs.writeFileSync(
  'dist/Dustshift.html',
  read('src/game.html')
    .replace('/*style*/', () => css + read('src/style.css'))
    .replace('/*script*/', () => out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))
    .replace('<!--legal-->', () => '<!--' + legal.replaceAll('--', '—') + '-->'),
)
await build({
  entryPoints: ['src/crew.js'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outfile: 'crew.cjs',
  target: 'node20',
  external: ['bufferutil', 'utf-8-validate'],
})
