const fs = require('fs')
const os = require('os')
const path = require('path')
const {spawnSync} = require('child_process')
const {Buffer} = require('buffer')

const ROOT = path.resolve(__dirname, '..')
const SVG_COUNT = 300
const PNG_COUNT = 20
const PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64'
)

const tmp = process.env.BENCH_TMP || fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'icon-bench-'))
const ownsTmp = !process.env.BENCH_TMP

function svg(i) {
  const kind = i % 3
  const d = `M${i % 20} 2L22 ${i % 15 + 4}L12 22Z M4 4h${i % 9 + 2}v6`
  const attrs = [
    'fill="#000000"',
    'stroke="#000000" fill="none" stroke-width="2"',
    'fill="#111111" stroke="#222222"'
  ][kind]
  return `<svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path ${attrs} d="${d}"/></svg>`
}

function makeSynthetic(dir) {
  fs.mkdirSync(dir, {recursive: true})
  for (let i = 0; i < SVG_COUNT; i++) {
    fs.writeFileSync(path.join(dir, `icon_${i}.svg`), svg(i))
  }
  for (let i = 0; i < PNG_COUNT; i++) {
    fs.writeFileSync(path.join(dir, `image_${i}.png`), PNG_BYTES)
  }
}

function copyAssets(from, to) {
  let count = 0
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        walk(full)
      } else if (/\.(svg|png|jpe?g)$/i.test(entry.name)) {
        fs.mkdirSync(to, {recursive: true})
        fs.copyFileSync(full, path.join(to, `${count++}_${entry.name}`))
      }
    }
  }
  walk(from)
  return count
}

function generate(projectDir, outDir) {
  const res = spawnSync(
    'node',
    [path.join(ROOT, 'scripts/icons/generate.js'), projectDir, '--output', outDir],
    {encoding: 'utf8'}
  )
  if (res.status !== 0) {
    throw new Error(`generate failed: ${res.stdout}${res.stderr}`)
  }
}

function main() {
  const synthSrc = path.join(tmp, 'synthetic-src')
  const synthOut = path.join(tmp, 'synthetic-out')
  makeSynthetic(synthSrc)
  generate(synthSrc, synthOut)

  const env = {
    ...process.env,
    BENCH_TMP: tmp,
    BENCH_APPICON: path.join(synthOut, 'AppIcon.tsx'),
    BENCH_SYNTH_COUNT: String(SVG_COUNT + PNG_COUNT)
  }

  const realDir = process.env.BENCH_ICONS_DIR
  if (realDir && fs.existsSync(realDir)) {
    const realSrc = path.join(tmp, 'real-src')
    const realOut = path.join(tmp, 'real-out')
    const count = copyAssets(realDir, realSrc)
    generate(realSrc, realOut)
    env.BENCH_REAL_APPICON = path.join(realOut, 'AppIcon.tsx')
    env.BENCH_REAL_COUNT = String(count)
  }

  const res = spawnSync(
    path.join(ROOT, 'node_modules/.bin/jest'),
    ['--runInBand', '--no-watchman', '--config', path.join(__dirname, 'jest.bench.config.js')],
    {env, stdio: 'inherit'}
  )
  return res.status
}

let status = 1
try {
  status = main()
} finally {
  if (ownsTmp) fs.rmSync(tmp, {recursive: true, force: true})
  else {
    for (const name of ['synthetic-src', 'synthetic-out', 'real-src', 'real-out']) {
      fs.rmSync(path.join(tmp, name), {recursive: true, force: true})
    }
  }
}
process.exit(status)
