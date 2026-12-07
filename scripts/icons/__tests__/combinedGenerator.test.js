const fs = require('fs')
const os = require('os')
const path = require('path')
const vm = require('vm')
const { Buffer } = require('buffer')
const { spawnSync } = require('child_process')
const { generate, sanitizeName, toImportPath } = require('../combinedGenerator')
const { renderAppIcon, quote } = require('../template')
const { main, parseArgs } = require('../generate')

const ROOT = path.resolve(__dirname, '../../..')
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64'
)
const WEBP_3X2 = Buffer.from(
  'UklGRhoAAABXRUJQVlA4TA0AAAAvAkAAEAcQERGIiP4HAA==',
  'base64'
)
const GIF_3X2 = Buffer.from('R0lGODlhAwACAAAAADs=', 'base64')
const FILL_SVG =
  '<svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M4 4h16v16H4z" fill="#000000"/></svg>'
const STROKE_SVG =
  '<svg width="16" height="12" viewBox="0 0 16 12" xmlns="http://www.w3.org/2000/svg"><path d="M2 6h12" stroke="#000000" stroke-width="2" fill="none"/></svg>'

const roots = []

function tmpDir(prefix) {
  const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), prefix))
  roots.push(dir)
  return dir
}

function project(files) {
  const dir = tmpDir('icons-proj-')
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel)
    fs.mkdirSync(path.dirname(full), { recursive: true })
    fs.writeFileSync(full, content)
  }
  return dir
}

function run(files, extra = {}) {
  const projectDir = project(files)
  const outDir = tmpDir('icons-out-')
  const result = generate({ projectDir, outDir, ...extra })
  return {
    projectDir,
    outDir,
    result,
    out: fs.readFileSync(path.join(outDir, 'AppIcon.tsx'), 'utf-8'),
  }
}

afterAll(() => {
  for (const dir of roots) fs.rmSync(dir, { recursive: true, force: true })
})

describe('sanitizeName', () => {
  it('keeps the legacy naming', () => {
    expect(sanitizeName('arrowLeft')).toBe('arrow_left')
    expect(sanitizeName('my icon-2')).toBe('my_icon_2')
    expect(sanitizeName('1st')).toBe('i_1st')
    expect(sanitizeName('a$b')).toBe('ab')
  })
})

describe('raster icons', () => {
  const files = { 'a.svg': FILL_SVG, 'p.png': PNG, 'w.webp': WEBP_3X2 }

  it('limits AppImageIconType to raster names', () => {
    const { out } = run(files)
    expect(out).toContain("export type AppIconType = 'a' | 'p' | 'w'")
    expect(out).toContain("export type AppImageIconType = 'p' | 'w'")
  })

  it('sorts AppImageIconType names regardless of folder order', () => {
    const { out } = run({ 'a/z.png': PNG, 'b/y.png': PNG })
    expect(out).toContain("export type AppImageIconType = 'y' | 'z'")
  })

  it('makes AppImageIconType never without rasters', () => {
    const { out } = run({ 'a.svg': FILL_SVG })
    expect(out).toContain('export type AppImageIconType = never')
  })

  it('exports iconImageSource next to the require sources', () => {
    const { out } = run(files)
    expect(out).toContain('export function iconImageSource(icon: AppImageIconType)')
    expect(out).toMatch(/IMAGE_SOURCES[^\n]*\n {2}'p': require/)
    expect(out).not.toMatch(/IMAGE_SOURCES[^}]*'a': require/)
  })

  it('stores scale 1 by default and the given scale with imageScale', () => {
    expect(run(files).out).toContain(
      "'w': { kind: 'image', width: 3, height: 2, scale: 1 }"
    )
    const { out } = run(files, { imageScale: 3 })
    expect(out).toContain("'p': { kind: 'image', width: 1, height: 1, scale: 3 }")
    expect(out).toContain("'a': { kind: 'svg', svgType: 'fill', width: 24, height: 24 }")
  })

  it('rejects a bad image scale', () => {
    expect(() => run(files, { imageScale: 0 })).toThrow('Invalid image scale')
    expect(() => run(files, { imageScale: NaN })).toThrow('Invalid image scale')
  })

  it('passes --image-scale through main', () => {
    const projectDir = project({ 'p.png': PNG })
    const outDir = tmpDir('icons-out-')
    jest.spyOn(console, 'log').mockImplementation(() => {})
    expect(main([projectDir, '-o', outDir, '--image-scale', '2'])).toBe(0)
    expect(fs.readFileSync(path.join(outDir, 'AppIcon.tsx'), 'utf-8')).toContain(
      'scale: 2 }'
    )
    jest.restoreAllMocks()
  })

  it.each(['x', '0', '-1'])('fails main on --image-scale %s', (value) => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {})
    const outDir = tmpDir('icons-out-')
    const args = [project({ 'p.png': PNG }), '-o', outDir]
    expect(main([...args, '--image-scale', value])).toBe(1)
    expect(error).toHaveBeenCalledTimes(1)
    expect(error).toHaveBeenCalledWith(expect.stringContaining('--image-scale'))
    expect(fs.existsSync(path.join(outDir, 'AppIcon.tsx'))).toBe(false)
    jest.restoreAllMocks()
  })
})

describe('generate', () => {
  it('returns counts and the written path', () => {
    const { result, outDir } = run({
      'a.svg': FILL_SVG,
      'b.svg': STROKE_SVG,
      'c.png': PNG,
    })
    expect(result.svgCount).toBe(2)
    expect(result.imageCount).toBe(1)
    expect(result.filePath).toBe(path.join(outDir, 'AppIcon.tsx'))
    expect(result.warnings).toEqual([])
  })

  it('records svgType and viewBox dimensions', () => {
    const { out } = run({ 'fill_icon.svg': FILL_SVG, 'line.svg': STROKE_SVG })
    expect(out).toContain(
      "'fill_icon': { kind: 'svg', svgType: 'fill', width: 24, height: 24 }"
    )
    expect(out).toContain(
      "'line': { kind: 'svg', svgType: 'stroke', width: 16, height: 12 }"
    )
  })

  it('records PNG and JPG dimensions and require sources', () => {
    const { out } = run({ 'p.png': PNG, 'j.jpg': PNG })
    expect(out).toContain("'p': { kind: 'image', width: 1, height: 1, scale: 1 }")
    expect(out).toContain("'j': { kind: 'image', width: 1, height: 1, scale: 1 }")
    expect(out).toMatch(/'p': require\('\.\.?\/.*p\.png'\),/)
  })

  it('warns and falls back to 0x0 for an unreadable image', () => {
    const { out, result } = run({ 'bad.png': 'not an image' })
    expect(result.warnings).toHaveLength(1)
    expect(result.warnings[0]).toContain('bad.png')
    expect(out).toContain("'bad': { kind: 'image', width: 0, height: 0, scale: 1 }")
  })

  it('keeps ArrowLeft.svg and arrow-left.svg apart', () => {
    const { out } = run(
      { 'ArrowLeft.svg': FILL_SVG, 'x/arrow-left.svg': STROKE_SVG },
      {}
    )
    const idents = [...out.matchAll(/^import (\w+) from/gm)].map((m) => m[1])
    expect(new Set(idents).size).toBe(2)
    expect(idents).toEqual(['Svg0', 'Svg1'])
  })

  it('does not clash with reserved identifiers', () => {
    const { out } = run({
      'image.svg': FILL_SVG,
      'view.svg': FILL_SVG,
      'react.svg': FILL_SVG,
      'app_icon.svg': FILL_SVG,
      'memo.svg': FILL_SVG,
    })
    expect(out).not.toMatch(/^import (Image|View|React|AppIcon|Memo) from/m)
    expect(out).toContain("case 'image': return <Svg1 {...props} />")
    expect(out).toContain("case 'view': return <Svg4 {...props} />")
    expect(out).toContain("case 'react': return <Svg3 {...props} />")
  })

  it('assigns identifiers in sorted relative path order', () => {
    const { out } = run({
      'z.svg': FILL_SVG,
      'a/m.svg': FILL_SVG,
      'b.svg': FILL_SVG,
    })
    expect(out).toMatch(/import Svg0 from '.*a\/m\.svg'/)
    expect(out).toMatch(/import Svg1 from '.*b\.svg'/)
    expect(out).toMatch(/import Svg2 from '.*z\.svg'/)
  })

  it('throws on duplicate sanitized names and lists both paths', () => {
    const projectDir = project({
      'a/arrowLeft.svg': FILL_SVG,
      'b/arrow-left.svg': STROKE_SVG,
    })
    const outDir = tmpDir('icons-out-')
    expect(() => generate({ projectDir, outDir })).toThrow(
      /arrow_left.*a\/arrowLeft\.svg.*b\/arrow-left\.svg/
    )
  })

  it('throws on a name shared by an svg and an image', () => {
    const projectDir = project({ 'x.svg': FILL_SVG, 'x.png': PNG })
    expect(() =>
      generate({ projectDir, outDir: tmpDir('icons-out-') })
    ).toThrow(/Duplicate icon name "x"/)
  })

  it('skips root level ios, android, build, artifacts, node_modules, .git', () => {
    const files = {}
    for (const d of [
      'ios',
      'android',
      'build',
      'artifacts',
      'node_modules/pkg',
      '.git',
    ]) {
      files[`${d}/skipped_${d.replace(/\W/g, '')}.svg`] = FILL_SVG
    }
    files['kept.svg'] = FILL_SVG
    const { result, out } = run(files)
    expect(result.svgCount).toBe(1)
    expect(out).not.toContain('skipped')
  })

  it('includes nested ios and build dirs but skips nested node_modules and .git', () => {
    const { out } = run({
      'src/assets/ios/x.svg': FILL_SVG,
      'src/build/y.svg': FILL_SVG,
      'src/node_modules/z.svg': FILL_SVG,
      'src/.git/w.svg': FILL_SVG,
    })
    expect(out).toContain("case 'x'")
    expect(out).toContain("case 'y'")
    expect(out).not.toContain("case 'z'")
    expect(out).not.toContain("case 'w'")
  })

  it('honours ignore entries as directories, files and globs', () => {
    const { out } = run(
      {
        'keep.svg': FILL_SVG,
        'legacy/old.svg': FILL_SVG,
        'a/draft_one.svg': FILL_SVG,
        'a/b/draft_two.svg': FILL_SVG,
        'single.svg': FILL_SVG,
        'other/single2.svg': FILL_SVG,
      },
      { ignore: ['legacy', '**/draft_*.svg', './single.svg'] }
    )
    expect(out).toContain("case 'keep'")
    expect(out).toContain("case 'single2'")
    expect(out).not.toContain("case 'old'")
    expect(out).not.toContain('draft')
    expect(out).not.toContain("case 'single'")
  })

  it('skips nested android and ios folders with the documented globs', () => {
    const { out } = run(
      {
        'keep.svg': FILL_SVG,
        'modules/native/android/res/mipmap/ic.png': PNG,
        'modules/native/ios/Assets/ic.png': PNG,
        'android/app/ic.png': PNG,
      },
      { ignore: ['**/android', '**/ios'] }
    )
    expect(out).toContain("case 'keep'")
    expect(out).not.toContain("'ic'")
  })

  it('scans a nested android folder without the globs', () => {
    const { out } = run({
      'keep.svg': FILL_SVG,
      'modules/native/android/ic.png': PNG,
    })
    expect(out).toContain("'ic'")
  })

  it('ignores a single-star glob only within one directory level', () => {
    const { out } = run(
      {
        'tmp_a.svg': FILL_SVG,
        'deep/tmp_b.svg': FILL_SVG,
        'qx.svg': FILL_SVG,
        'q.svg': FILL_SVG,
      },
      { ignore: ['tmp_*.svg', 'q?.svg'] }
    )
    expect(out).not.toContain("case 'tmp_a'")
    expect(out).toContain("case 'tmp_b'")
    expect(out).not.toContain("case 'qx'")
    expect(out).toContain("case 'q'")
  })

  it('does not treat an ignore dir as a name prefix', () => {
    const { out } = run(
      { 'leg/a.svg': FILL_SVG, 'legacy/b.svg': FILL_SVG },
      { ignore: ['leg'] }
    )
    expect(out).not.toContain("case 'a'")
    expect(out).toContain("case 'b'")
  })

  it('quotes paths with quotes and backslashes in directory names', () => {
    const { out } = run({
      "it's/a\\b.svg": FILL_SVG,
    })
    expect(out).toContain("it\\'s/a\\\\b.svg'")
    const importLine = out.split('\n').find((l) => l.startsWith('import Svg0'))
    const literal = importLine.slice(importLine.indexOf("'"))
    expect(vm.runInNewContext(literal)).toMatch(/^\.\.?\/.*it's\/a\\b\.svg$/)
  })

  it('writes a valid never-typed file when there are no icons', () => {
    const { out, result } = run({ 'readme.txt': 'x' })
    expect(result.svgCount + result.imageCount).toBe(0)
    expect(out).toContain('export type AppIconType = never')
    expect(out).toContain('ICON_META: Record<AppIconType, IconMeta> = {\n}')
  })

  it('replaces a stale file when icons disappear', () => {
    const projectDir = project({ 'a.svg': FILL_SVG })
    const outDir = tmpDir('icons-out-')
    generate({ projectDir, outDir })
    fs.rmSync(path.join(projectDir, 'a.svg'))
    generate({ projectDir, outDir })
    const out = fs.readFileSync(path.join(outDir, 'AppIcon.tsx'), 'utf-8')
    expect(out).toContain('AppIconType = never')
    expect(out).not.toContain("'a'")
  })

  it('is deterministic and leaves the second run untouched', () => {
    const projectDir = project({
      'b.svg': STROKE_SVG,
      'a.svg': FILL_SVG,
      'c.png': PNG,
    })
    const outDir = tmpDir('icons-out-')
    generate({ projectDir, outDir })
    const file = path.join(outDir, 'AppIcon.tsx')
    const first = fs.readFileSync(file)
    const mtime = fs.statSync(file).mtimeMs
    generate({ projectDir, outDir })
    expect(fs.readFileSync(file).equals(first)).toBe(true)
    expect(fs.statSync(file).mtimeMs).toBe(mtime)
  })

  it('matches the snapshot for a small icon set', () => {
    const projectDir = project({
      'fill_icon.svg': FILL_SVG,
      'icons/stroke_icon.svg': STROKE_SVG,
      'photo.png': PNG,
    })
    const outDir = path.join(projectDir, 'src/types')
    generate({ projectDir, outDir })
    generate({ projectDir, outDir })
    const out = fs.readFileSync(path.join(outDir, 'AppIcon.tsx'), 'utf-8')
    expect(out).toMatchSnapshot()
  })

  it('collapses runs of spaces and dashes in names', () => {
    expect(sanitizeName('a - b')).toBe('a_b')
  })

  it('anchors ** and * globs correctly', () => {
    const { out } = run(
      {
        'root.svg': FILL_SVG,
        'd/deep.svg': FILL_SVG,
        'docs/x/y/z.svg': FILL_SVG,
        'draft_root.svg': FILL_SVG,
        'a/draft_deep.svg': FILL_SVG,
        'keep.svg': FILL_SVG,
      },
      { ignore: ['*.svg', 'docs/**', '**/draft_*.svg'] }
    )
    expect(out).not.toContain("case 'root'")
    expect(out).not.toContain("case 'draft_root'")
    expect(out).not.toContain("case 'draft_deep'")
    expect(out).not.toContain("case 'z'")
    expect(out).toContain("case 'deep'")
  })

  it('normalizes ignore entries with ./ and trailing slashes', () => {
    const { out } = run(
      {
        'one/a.svg': FILL_SVG,
        'two/three/b.svg': FILL_SVG,
        'four/c.svg': FILL_SVG,
        'keep.svg': FILL_SVG,
      },
      { ignore: ['one/', './two/three//', 'four/'] }
    )
    expect(out).not.toContain("case 'a'")
    expect(out).not.toContain("case 'b'")
    expect(out).not.toContain("case 'c'")
    expect(out).toContain("case 'keep'")
  })

  it('does not let a literal dot in ignore match any character', () => {
    const { out } = run(
      { 'axsvg.svg': FILL_SVG, 'a.svg': FILL_SVG },
      { ignore: ['a.svg'] }
    )
    expect(out).toContain("case 'axsvg'")
    expect(out).not.toContain("case 'a'")
  })

  it('orders identifiers by relative path, not by traversal order', () => {
    const { out } = run({ 'a/y.svg': FILL_SVG, 'a-b/x.svg': FILL_SVG })
    expect(out).toMatch(/import Svg0 from '.*a-b\/x\.svg'/)
    expect(out).toMatch(/import Svg1 from '.*a\/y\.svg'/)
  })

  it('picks up jpeg and upper case extensions', () => {
    const { out, result } = run({
      'one.jpeg': PNG,
      'two.PNG': PNG,
      'three.JPG': PNG,
      'four.bmp': PNG,
    })
    expect(result.imageCount).toBe(3)
    expect(out).toContain("'one': require(")
    expect(out).not.toContain('four')
  })

  it('records webp dimensions and a require source', () => {
    const { out, result } = run({ 'w.webp': WEBP_3X2 })
    expect(result.imageCount).toBe(1)
    expect(result.warnings).toEqual([])
    expect(out).toContain("'w': { kind: 'image', width: 3, height: 2, scale: 1 }")
    expect(out).toMatch(/'w': require\('\.\.?\/.*w\.webp'\),/)
  })

  it('picks up an upper case webp extension', () => {
    const { out, result } = run({ 'big.WEBP': WEBP_3X2 })
    expect(result.imageCount).toBe(1)
    expect(out).toContain("'big': { kind: 'image', width: 3, height: 2, scale: 1 }")
  })

  it('records gif dimensions, scale and a require source', () => {
    const { out, result } = run({ 'a.svg': FILL_SVG, 'g.gif': GIF_3X2 })
    expect(result.imageCount).toBe(1)
    expect(result.warnings).toEqual([])
    expect(out).toContain("export type AppImageIconType = 'g'")
    expect(out).toContain("'g': { kind: 'image', width: 3, height: 2, scale: 1 }")
    expect(out).toMatch(/IMAGE_SOURCES[^\n]*\n {2}'g': require\('\.\.?\/.*g\.gif'\)/)
    const scaled = run({ 'g.gif': GIF_3X2 }, { imageScale: 3 })
    expect(scaled.out).toContain("'g': { kind: 'image', width: 3, height: 2, scale: 3 }")
  })

  it('picks up an upper case gif extension', () => {
    const { out, result } = run({ 'anim.GIF': GIF_3X2 })
    expect(result.imageCount).toBe(1)
    expect(out).toContain("'anim': { kind: 'image', width: 3, height: 2, scale: 1 }")
  })

  it('types every ref as the portable element ref of View', () => {
    const { out } = run({ 'a.svg': FILL_SVG })
    expect(out).toContain('ref: React.Ref<React.ElementRef<typeof View>>')
    expect(out).toContain(
      'forwardRef<React.ElementRef<typeof View>, AppIconProps>'
    )
    expect(out).not.toMatch(/Ref<View>|forwardRef<View/)
  })

  it('omits dimensions for an svg without viewBox or size', () => {
    const { out } = run({
      'bare.svg':
        '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h1v1z" fill="#000000"/></svg>',
    })
    expect(out).toMatch(/'bare': \{ kind: 'svg', svgType: '\w+' \},/)
  })

  it('counts modified svgs', () => {
    const projectDir = project({ 'a.svg': FILL_SVG, 'b.svg': STROKE_SVG })
    const before = ['a.svg', 'b.svg'].filter(
      (f) => fs.readFileSync(path.join(projectDir, f), 'utf-8') !== ''
    )
    const outDir = tmpDir('icons-out-')
    const first = generate({ projectDir, outDir })
    const changed = [
      [FILL_SVG, 'a.svg'],
      [STROKE_SVG, 'b.svg'],
    ].filter(
      ([original, f]) =>
        fs.readFileSync(path.join(projectDir, f), 'utf-8') !== original
    ).length
    expect(before).toHaveLength(2)
    expect(first.modifiedCount).toBe(changed)
    expect(generate({ projectDir, outDir }).modifiedCount).toBe(0)
  })

  it('separates several image sources', () => {
    const { out } = run({ 'a.png': PNG, 'b.png': PNG })
    expect(out).toMatch(/'a': require\('[^']*'\),\n  'b': require\(/)
  })

  it('treats ** between directories as zero or more directories', () => {
    const { out } = run(
      {
        'a/b.svg': FILL_SVG,
        'a/x/y/c.svg': FILL_SVG,
        'a/xd.svg': FILL_SVG,
        'a/d.svg': FILL_SVG,
      },
      { ignore: ['a/**/b.svg', 'a/**/c.svg'] }
    )
    expect(out).not.toContain("case 'b'")
    expect(out).not.toContain("case 'c'")
    expect(out).toContain("case 'd'")
    expect(out).toContain("case 'xd'")
  })

  it('does not strip ./ from the middle of an ignore entry', () => {
    const { out } = run({ 'sub/x.svg': FILL_SVG }, { ignore: ['sub/./x.svg'] })
    expect(out).toContain("case 'x'")
  })

  it('keeps a single star inside one directory level', () => {
    const { out } = run(
      { 'x/a.svg': FILL_SVG, 'x/y/b.svg': FILL_SVG },
      { ignore: ['x/*.svg'] }
    )
    expect(out).not.toContain("case 'a'")
    expect(out).toContain("case 'b'")
  })

  it('creates a missing output directory', () => {
    const projectDir = project({ 'a.svg': FILL_SVG })
    const outDir = path.join(tmpDir('icons-out-'), 'deep/er')
    generate({ projectDir, outDir })
    expect(fs.existsSync(path.join(outDir, 'AppIcon.tsx'))).toBe(true)
  })
})

describe('toImportPath', () => {
  it('uses POSIX separators for Windows paths', () => {
    expect(
      toImportPath(
        'C:\\app\\src\\types',
        'C:\\app\\assets\\icons\\a.svg',
        path.win32
      )
    ).toBe('../../assets/icons/a.svg')
    expect(
      toImportPath('C:\\app\\out', 'C:\\app\\out\\icons\\a.svg', path.win32)
    ).toBe('./icons/a.svg')
  })

  it('prefixes sibling paths with ./ and keeps parent paths as is', () => {
    expect(toImportPath('/a/out', '/a/out/x.svg', path.posix)).toBe('./x.svg')
    expect(toImportPath('/a/out', '/a/x.svg', path.posix)).toBe('../x.svg')
    expect(toImportPath('/a/out', '/a/out/.hidden/x.svg', path.posix)).toBe(
      './.hidden/x.svg'
    )
  })
})

describe('quote', () => {
  it('escapes quotes, backslashes and line breaks', () => {
    expect(quote("a'b")).toBe("'a\\'b'")
    expect(quote('a\\b')).toBe("'a\\\\b'")
    expect(quote('a\nb\rc')).toBe("'a\\nb\\rc'")
  })
})

describe('renderAppIcon', () => {
  const model = {
    icons: [
      {
        name: 'a',
        kind: 'svg',
        ident: 'Svg0',
        importPath: './a.svg',
        svgType: 'both',
      },
    ],
  }

  it('omits dimensions for an svg without them', () => {
    expect(renderAppIcon(model)).toContain(
      "  'a': { kind: 'svg', svgType: 'both' },\n"
    )
  })

  it('treats size, width and height of 0 as given', () => {
    const out = renderAppIcon(model)
    expect(out).toContain('if (size !== undefined) {')
    expect(out).toContain('...(width !== undefined && { width })')
    expect(out).toContain('...(height !== undefined && { height })')
  })

  it('puts testID on the root and the label only through accessibilityLabel', () => {
    const out = renderAppIcon(model)
    expect(out).toContain('testID={testID}')
    expect(out).not.toContain('accessibilityLabel={testID}')
    expect(out).toContain('readonly accessibilityLabel?: string')
  })
})

describe('generated file type check', () => {
  const ts = require('typescript')

  function check(dir, name = 'AppIcon.tsx') {
    const file = path.join(dir, name)
    const program = ts.createProgram([file], {
      jsx: ts.JsxEmit.React,
      strict: true,
      noUnusedLocals: true,
      noUnusedParameters: true,
      noImplicitReturns: true,
      noUncheckedIndexedAccess: true,
      esModuleInterop: true,
      skipLibCheck: true,
      noEmit: true,
      target: ts.ScriptTarget.ESNext,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Node10,
      typeRoots: [path.join(ROOT, 'node_modules/@types')],
      baseUrl: ROOT,
      paths: { '*': [path.join(ROOT, 'node_modules/*')] },
    })
    return ts
      .getPreEmitDiagnostics(program)
      .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
  }

  it('compiles with zero icons', () => {
    const { outDir } = run({})
    expect(check(outDir)).toEqual([])
  })

  it('compiles IconView against a zero-icon AppIcon', () => {
    const { outDir } = run({})
    const src = tmpDir('icons-src-')
    fs.mkdirSync(path.join(src, 'types'))
    for (const name of ['IconView.tsx', 'resolveIconSize.ts']) {
      fs.copyFileSync(path.join(ROOT, 'src', name), path.join(src, name))
    }
    fs.copyFileSync(
      path.join(outDir, 'AppIcon.tsx'),
      path.join(src, 'types/AppIcon.tsx')
    )
    expect(check(src, 'IconView.tsx')).toEqual([])
  })

  it('compiles with svg and image icons', () => {
    const { outDir } = run({
      'a.svg': FILL_SVG,
      'b.png': PNG,
    })
    fs.mkdirSync(path.join(outDir, 'x'))
    expect(check(outDir).filter((m) => !/Cannot find module/.test(m))).toEqual(
      []
    )
  })
})

describe('size 0 in the generated component', () => {
  const React = require('react')
  const ReactNative = require('react-native')
  const TestRenderer = require('react-test-renderer')
  const ts = require('typescript')

  function load() {
    const { out } = run({ 'a.svg': FILL_SVG, 'b.png': PNG })
    const js = ts.transpileModule(out, {
      compilerOptions: {
        jsx: ts.JsxEmit.React,
        module: ts.ModuleKind.CommonJS,
        esModuleInterop: true,
      },
    }).outputText
    const Svg = (props) => React.createElement('Svg', props)
    const mod = { exports: {} }
    const req = (id) => {
      if (id === 'react') return React
      if (id === 'react-native') return ReactNative
      if (id.endsWith('.svg')) return { __esModule: true, default: Svg }
      return 1
    }
    vm.runInThisContext(`(function (module, exports, require) {${js}\n})`)(
      mod,
      mod.exports,
      req
    )
    return mod.exports.default
  }

  function render(AppIcon, props) {
    let tree
    TestRenderer.act(() => {
      tree = TestRenderer.create(React.createElement(AppIcon, props))
    })
    return tree
  }

  it('passes size 0 to the svg', () => {
    const tree = render(load(), { type: 'a', size: 0 })
    const svg = tree.root.findByType('Svg')
    expect(svg.props.width).toBe(0)
    expect(svg.props.height).toBe(0)
  })

  it('passes width and height 0 to the svg', () => {
    const tree = render(load(), { type: 'a', width: 0, height: 0, size: 10 })
    const svg = tree.root.findByType('Svg')
    expect(svg.props.width).toBe(0)
    expect(svg.props.height).toBe(0)
  })

  it('passes size 0 to the image', () => {
    const tree = render(load(), { type: 'b', size: 0 })
    const image = tree.root.findByType(ReactNative.Image)
    expect(image.props.style[0].width).toBe(0)
    expect(image.props.style[0].height).toBe(0)
  })

  it('uses the intrinsic size when nothing is given', () => {
    const tree = render(load(), { type: 'a', scale: 2 })
    const svg = tree.root.findByType('Svg')
    expect(svg.props.width).toBe(12)
  })

  it('puts the testID on the svg root, not the label', () => {
    const tree = render(load(), { type: 'a', testID: 'x', nativeID: 'n' })
    const props = tree.root.findByType('Svg').props
    expect(props.testID).toBe('x')
    expect(props.nativeID).toBe('n')
    expect(props.pointerEvents).toBe('none')
    expect(props.accessibilityLabel).toBeUndefined()
    expect(props.accessible).toBe(false)
    expect(tree.root.findAllByType(ReactNative.View)).toHaveLength(0)
  })

  it('puts the testID and pointerEvents on a bare image', () => {
    const tree = render(load(), { type: 'b', testID: 'x' })
    const props = tree.root.findByType(ReactNative.Image).props
    expect(props.testID).toBe('x')
    expect(props.pointerEvents).toBe('none')
    expect(props.accessible).toBe(false)
    expect(tree.root.findAllByType(ReactNative.View)).toHaveLength(0)
  })

  it('exposes the label as an image when given', () => {
    const tree = render(load(), { type: 'a', accessibilityLabel: 'Home' })
    expect(tree.root.findByType('Svg').props).toMatchObject({
      accessible: true,
      accessibilityRole: 'image',
      accessibilityLabel: 'Home',
    })
  })

  it('keeps a View root when containerStyle is given', () => {
    const tree = render(load(), {
      type: 'a',
      testID: 'x',
      containerStyle: { padding: 4 },
    })
    const view = tree.root.findByType(ReactNative.View)
    expect(view.props).toMatchObject({
      testID: 'x',
      pointerEvents: 'none',
      style: { padding: 4 },
    })
    expect(tree.root.findByType('Svg').props.testID).toBeUndefined()
  })

  it('keeps a View root that the ref can reach', () => {
    const ref = React.createRef()
    let tree
    TestRenderer.act(() => {
      tree = TestRenderer.create(
        React.createElement(load(), { type: 'a', testID: 'x', ref })
      )
    })
    expect(tree.root.findByType(ReactNative.View).props.testID).toBe('x')
    expect(ref.current).not.toBeNull()
  })
})

describe('generate.js CLI', () => {
  const cli = path.join(ROOT, 'scripts/icons/generate.js')
  let log
  let warn
  let error

  beforeEach(() => {
    log = jest.spyOn(console, 'log').mockImplementation(() => {})
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    error = jest.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('parses --image-scale', () => {
    expect(parseArgs(['p', '--image-scale', '3']).imageScale).toBe(3)
  })

  it('parses positional, --project, --output and --ignore arguments', () => {
    expect(parseArgs(['p'])).toEqual({
      projectDir: 'p',
      outDir: null,
      ignore: [],
      imageScale: 1,
    })
    expect(
      parseArgs(['-p', 'a', '-o', 'b', '--ignore', 'x', '--ignore', 'y'])
    ).toEqual({ projectDir: 'a', outDir: 'b', ignore: ['x', 'y'], imageScale: 1 })
    expect(parseArgs(['--project', 'a', '--output', 'b'])).toEqual({
      projectDir: 'a',
      outDir: 'b',
      ignore: [],
      imageScale: 1,
    })
    expect(parseArgs(['first', 'second']).projectDir).toBe('first')
    expect(parseArgs(['first', '-p', 'second']).projectDir).toBe('second')
  })

  it('writes to --output and honours repeated --ignore', () => {
    const projectDir = project({
      'a.svg': FILL_SVG,
      'x/b.svg': FILL_SVG,
      'y/c.svg': FILL_SVG,
    })
    const outDir = tmpDir('icons-out-')
    const code = main([
      projectDir,
      '--output',
      outDir,
      '--ignore',
      'x',
      '--ignore',
      'y',
    ])
    expect(code).toBe(0)
    const out = fs.readFileSync(path.join(outDir, 'AppIcon.tsx'), 'utf-8')
    expect(out).toContain("case 'a'")
    expect(out).not.toContain("case 'b'")
    expect(out).not.toContain("case 'c'")
    expect(log).toHaveBeenCalledWith(
      `Generated ${path.join(outDir, 'AppIcon.tsx')}`
    )
    expect(log).toHaveBeenCalledWith(expect.stringContaining('1 SVG icons'))
  })

  it('prints warnings from the generator', () => {
    const projectDir = project({ 'bad.png': 'nope' })
    main([projectDir, '--output', tmpDir('icons-out-')])
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('bad.png'))
  })

  it('exits 1 with usage when no project is given', () => {
    expect(main([])).toBe(1)
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('Usage: node generate.js')
    )
  })

  it('exits 1 when the project directory is missing', () => {
    const missing = path.join(tmpDir('icons-none-'), 'nope')
    expect(main([missing])).toBe(1)
    expect(error).toHaveBeenCalledWith(
      `Error: Project directory not found: ${missing}`
    )
  })

  it('exits 1 and names both files on duplicate names', () => {
    const projectDir = project({ 'a/x.svg': FILL_SVG, 'b/x.svg': FILL_SVG })
    expect(main([projectDir, '--output', tmpDir('icons-out-')])).toBe(1)
    const message = error.mock.calls[0][0]
    expect(message).toContain('Icons generation failed')
    expect(message).toContain('a/x.svg')
    expect(message).toContain('b/x.svg')
  })

  it('exits 1 when --ignore has no value', () => {
    expect(main([project({}), '--ignore'])).toBe(1)
    expect(error).toHaveBeenCalled()
  })

  it('exits 1 when --output has no value', () => {
    expect(main([project({}), '--output'])).toBe(1)
    expect(error).toHaveBeenCalled()
  })

  it('defaults the output to src/types of the package', () => {
    const projectDir = project({ 'a.svg': FILL_SVG })
    const target = path.join(ROOT, 'src/types/AppIcon.tsx')
    const existed = fs.existsSync(target)
    const previous = existed ? fs.readFileSync(target) : null
    try {
      expect(main([projectDir])).toBe(0)
      expect(log).toHaveBeenCalledWith(`Generated ${fs.realpathSync(target)}`)
    } finally {
      if (existed) fs.writeFileSync(target, previous)
      else fs.rmSync(target, { force: true })
    }
  })

  it('still runs as a script with the old invocation', () => {
    const projectDir = project({ 'a.svg': FILL_SVG })
    const outDir = tmpDir('icons-out-')
    const res = spawnSync('node', [cli, projectDir, '--output', outDir], {
      encoding: 'utf8',
    })
    expect(res.status).toBe(0)
    expect(fs.existsSync(path.join(outDir, 'AppIcon.tsx'))).toBe(true)
    const failed = spawnSync('node', [cli], { encoding: 'utf8' })
    expect(failed.status).toBe(1)
    expect(failed.stderr).toContain('Usage')
  })
})

const FLAG_SVG =
  '<svg width="24" height="24" viewBox="0 0 24 24"><rect width="24" height="8" fill="#FFFFFF"/><rect y="8" width="24" height="8" fill="#0000FF"/><rect y="16" width="24" height="8" fill="#FF0000"/></svg>'
const TWO_TONE_SVG =
  '<svg width="16" height="16" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="#FFCC00" fill-opacity="0.3"/><path d="M4 8l3 3 5-6" fill="none" stroke="#222222" stroke-width="2"/><rect width="4" height="4" fill="#FF0000"/></svg>'

const monoFiles = (outDir) => {
  const dir = path.join(outDir, '__mono__')
  return fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []
}

describe('multi-colour icons', () => {
  it('writes a monochrome variant, imports it and flags the icon', () => {
    const { out, outDir } = run({ 'flag.svg': FLAG_SVG, 'plain.svg': FILL_SVG })
    expect(monoFiles(outDir)).toEqual(['__mono__flag.svg'])
    const mono = fs.readFileSync(path.join(outDir, '__mono__/__mono__flag.svg'), 'utf-8')
    expect(mono).toBe(
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="#FFFFFF"><rect width="24" height="8"/><rect y="8" width="24" height="8"/><rect y="16" width="24" height="8"/></svg>'
    )
    expect(out).toContain("import SvgMono0 from './__mono__/__mono__flag.svg'")
    expect(out).not.toContain('SvgMono1')
    expect(out).toContain(
      "'flag': { kind: 'svg', svgType: 'fill', multi: true, width: 24, height: 24 }"
    )
    expect(out).toContain(
      "case 'flag': return tintColor ? <SvgMono0 {...props} /> : <Svg0 {...props} />"
    )
    expect(out).toContain("case 'plain': return <Svg1 {...props} />")
  })

  it('keeps every colour in the source svg', () => {
    const { projectDir } = run({ 'flag.svg': FLAG_SVG })
    const source = fs.readFileSync(path.join(projectDir, 'flag.svg'), 'utf-8')
    expect(source).toContain('#0000FF')
    expect(source).toContain('#FF0000')
    expect(source).toContain('#FFFFFF')
  })

  it('uses the colour type of the monochrome variant as svgType', () => {
    const { out } = run({ 'two_tone.svg': TWO_TONE_SVG })
    expect(out).toContain(
      "'two_tone': { kind: 'svg', svgType: 'both', multi: true, width: 16, height: 16 }"
    )
  })

  it('does not write a mono directory when no icon is multi-colour', () => {
    const { outDir } = run({ 'a.svg': FILL_SVG, 'b.svg': STROKE_SVG })
    expect(fs.existsSync(path.join(outDir, '__mono__'))).toBe(false)
  })

  it('does not take the generated mono files for icons when the output is inside the project', () => {
    const projectDir = project({ 'flag.svg': FLAG_SVG })
    const outDir = path.join(projectDir, 'src/types')
    generate({ projectDir, outDir })
    const second = generate({ projectDir, outDir })
    expect(second.svgCount).toBe(1)
    expect(monoFiles(outDir)).toEqual(['__mono__flag.svg'])
  })

  it('removes stale mono files and the empty mono directory', () => {
    const projectDir = project({
      'a.svg': FLAG_SVG,
      'b.svg': TWO_TONE_SVG,
    })
    const outDir = tmpDir('icons-out-')
    generate({ projectDir, outDir })
    expect(monoFiles(outDir)).toEqual(['__mono__a.svg', '__mono__b.svg'])
    fs.rmSync(path.join(projectDir, 'a.svg'))
    generate({ projectDir, outDir })
    expect(monoFiles(outDir)).toEqual(['__mono__b.svg'])
    fs.rmSync(path.join(projectDir, 'b.svg'))
    fs.writeFileSync(path.join(projectDir, 'c.svg'), FILL_SVG)
    generate({ projectDir, outDir })
    expect(fs.existsSync(path.join(outDir, '__mono__'))).toBe(false)
  })

  it('only deletes its own prefixed files in the mono directory', () => {
    const projectDir = project({ 'a.svg': FILL_SVG })
    const outDir = path.join(projectDir, 'out')
    fs.mkdirSync(path.join(outDir, '__mono__'), { recursive: true })
    fs.writeFileSync(path.join(outDir, '__mono__/notes.txt'), 'keep')
    fs.writeFileSync(path.join(outDir, '__mono__/mine.svg'), '<svg/>')
    fs.writeFileSync(path.join(outDir, '__mono__/__mono__gone.svg'), '<svg/>')
    const result = generate({ projectDir, outDir })
    expect(result.svgCount).toBe(2)
    expect(monoFiles(outDir)).toEqual(['mine.svg', 'notes.txt'])
  })

  it('scans a prefixed svg that lies outside the mono directory', () => {
    const projectDir = project({
      'a.svg': FILL_SVG,
      '__mono__b.svg': FILL_SVG,
    })
    const outDir = tmpDir('icons-out-')
    expect(generate({ projectDir, outDir }).svgCount).toBe(2)
  })

  it('never deletes user svg files in the output directory', () => {
    const projectDir = project({ 'a.svg': FILL_SVG })
    const outDir = path.join(projectDir, 'src/icons')
    fs.mkdirSync(path.join(outDir, 'mono'), { recursive: true })
    fs.mkdirSync(path.join(outDir, 'sub'))
    fs.writeFileSync(path.join(outDir, 'mono/user_a.svg'), '<svg/>')
    fs.writeFileSync(path.join(outDir, 'sub/user_b.svg'), '<svg/>')
    fs.writeFileSync(path.join(outDir, 'top.svg'), '<svg/>')
    const first = generate({ projectDir, outDir })
    expect(first.svgCount).toBe(4)
    expect(fs.existsSync(path.join(outDir, 'mono/user_a.svg'))).toBe(true)
    expect(fs.existsSync(path.join(outDir, 'sub/user_b.svg'))).toBe(true)
    expect(fs.existsSync(path.join(outDir, 'top.svg'))).toBe(true)
  })

  it('names the mono file after the icon, not its index', () => {
    const { outDir } = run({ 'plain.svg': FILL_SVG, 'flag.svg': FLAG_SVG })
    expect(monoFiles(outDir)).toEqual(['__mono__flag.svg'])
  })

  it('is deterministic and leaves the second run untouched', () => {
    const projectDir = project({ 'flag.svg': FLAG_SVG })
    const outDir = tmpDir('icons-out-')
    generate({ projectDir, outDir })
    const file = path.join(outDir, '__mono__/__mono__flag.svg')
    const first = fs.readFileSync(file)
    const mtime = fs.statSync(file).mtimeMs
    const app = fs.statSync(path.join(outDir, 'AppIcon.tsx')).mtimeMs
    generate({ projectDir, outDir })
    expect(fs.readFileSync(file).equals(first)).toBe(true)
    expect(fs.statSync(file).mtimeMs).toBe(mtime)
    expect(fs.statSync(path.join(outDir, 'AppIcon.tsx')).mtimeMs).toBe(app)
  })

  it('matches the snapshot for a mixed icon set', () => {
    const projectDir = project({
      'fill_icon.svg': FILL_SVG,
      'flag.svg': FLAG_SVG,
      'icons/two_tone.svg': TWO_TONE_SVG,
    })
    const outDir = path.join(projectDir, 'src/types')
    generate({ projectDir, outDir })
    generate({ projectDir, outDir })
    expect(
      fs.readFileSync(path.join(outDir, 'AppIcon.tsx'), 'utf-8')
    ).toMatchSnapshot()
  })
})
