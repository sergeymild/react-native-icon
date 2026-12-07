const fs = require('fs')
const { Buffer } = require('buffer')
const path = require('path')
const { spawnSync } = require('child_process')
const { generate } = require('../combinedGenerator')

const ROOT = path.resolve(__dirname, '../../..')
const BUILD = path.join(ROOT, '.build')
const TSC = require.resolve('typescript/bin/tsc')
const SVG =
  '<svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M4 4h16v16H4z" fill="#000000"/></svg>'
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64'
)
const RN_OVERLAY = `import { Image as RNImage, ImageSourcePropType } from '${path.join(
  ROOT,
  'node_modules/react-native'
)}'
export * from '${path.join(ROOT, 'node_modules/react-native')}'
export declare class Image extends RNImage {
  static resolveAssetSource(source: ImageSourcePropType): {
    readonly width: number | undefined
    readonly height: number | undefined
    readonly uri: string
    readonly scale: number
  } | undefined
}
`
const TSCONFIG = {
  compilerOptions: {
    strict: true,
    noUncheckedIndexedAccess: true,
    exactOptionalPropertyTypes: true,
    noImplicitReturns: true,
    noUnusedLocals: true,
    noEmit: true,
    jsx: 'react',
    lib: ['esnext'],
    module: 'esnext',
    moduleResolution: 'node',
    esModuleInterop: true,
    skipLibCheck: true,
    target: 'esnext',
    baseUrl: '.',
    paths: { 'react-native': ['./react-native.d.ts'] },
  },
  files: ['AppIcon.tsx', 'react-native.d.ts'],
}

const dirs = []

function typecheck(files) {
  fs.mkdirSync(BUILD, { recursive: true })
  const dir = fs.mkdtempSync(path.join(BUILD, 'typecheck-'))
  dirs.push(dir)
  const projectDir = path.join(dir, 'icons')
  const outDir = path.join(dir, 'out')
  fs.mkdirSync(projectDir)
  fs.mkdirSync(outDir)
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(projectDir, name), content)
  }
  generate({ projectDir, outDir })
  fs.writeFileSync(path.join(outDir, 'react-native.d.ts'), RN_OVERLAY)
  fs.writeFileSync(path.join(outDir, 'tsconfig.json'), JSON.stringify(TSCONFIG))
  const result = spawnSync(
    process.execPath,
    [TSC, '-p', path.join(outDir, 'tsconfig.json')],
    { encoding: 'utf8' }
  )
  return { status: result.status, output: result.stdout + result.stderr }
}

afterAll(() => {
  dirs.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true }))
})

describe('generated AppIcon type check', () => {
  it('compiles with an svg and a png under the strictest options', () => {
    const result = typecheck({ 'home.svg': SVG, 'photo.png': PNG })
    expect(result.output).toBe('')
    expect(result.status).toBe(0)
  }, 120000)

  it('compiles when there are only svg icons', () => {
    const result = typecheck({ 'home.svg': SVG })
    expect(result.output).toBe('')
    expect(result.status).toBe(0)
  }, 120000)

  it('compiles when there are only image icons', () => {
    const result = typecheck({ 'photo.png': PNG })
    expect(result.output).toBe('')
    expect(result.status).toBe(0)
  }, 120000)

  it('compiles when there are no icons', () => {
    const result = typecheck({})
    expect(result.output).toBe('')
    expect(result.status).toBe(0)
  }, 120000)
})
