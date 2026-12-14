const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawnSync } = require('child_process')
const { main, parseArgs, findUnused } = require('../unused')

const BIN = path.resolve(__dirname, '../../../bin/typed-icons.js')
const SVG =
  '<svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M4 4h16v16H4z" fill="#000000"/></svg>'

const roots = []

function project(files) {
  const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'unused-'))
  roots.push(dir)
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel)
    fs.mkdirSync(path.dirname(full), { recursive: true })
    fs.writeFileSync(full, content)
  }
  return dir
}

function names(dir, options = {}) {
  return findUnused({
    dir: path.join(dir, 'icons'),
    src: [path.join(dir, 'src')],
    ignore: [],
    ignoreName: [],
    ...options,
  })
    .map((icon) => icon.relative)
    .sort()
}

function runMain(dir, args) {
  const cwd = process.cwd()
  const log = jest.spyOn(console, 'log').mockImplementation(() => {})
  const error = jest.spyOn(console, 'error').mockImplementation(() => {})
  process.chdir(dir)
  try {
    const code = main(args)
    return {
      code,
      out: log.mock.calls.map((call) => call[0]),
      err: error.mock.calls.map((call) => call[0]),
    }
  } finally {
    process.chdir(cwd)
    log.mockRestore()
    error.mockRestore()
  }
}

afterAll(() => {
  for (const dir of roots) fs.rmSync(dir, { recursive: true, force: true })
})

describe('usage detection', () => {
  it('counts a name in a JSX attribute, a call, a map and a template', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'icons/b.svg': SVG,
      'icons/c.svg': SVG,
      'icons/d.svg': SVG,
      'icons/e.svg': SVG,
      'src/App.tsx': [
        '<IconView icon="a" />',
        "iconImageSource('b')",
        "const map = { x: 'c' }",
        'const t = `d`',
      ].join('\n'),
    })
    expect(names(dir)).toEqual(['e.svg'])
  })

  it('is not shifted by a backslash in a template before a name', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'src/App.tsx': 'const a = `Hello\\n`\n<Icon name="a" />\nconst b = `x`',
    })
    expect(names(dir)).toEqual([])
  })

  it('counts names inside an interpolation of a template', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'icons/b.svg': SVG,
      'src/App.tsx': "const x = `${isRtl ? 'a' : 'b'}`",
    })
    expect(names(dir)).toEqual([])
  })

  it('is not shifted by an apostrophe in JSX text', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'src/App.tsx': "<Text>Don't</Text><Icon icon='a' />",
    })
    expect(names(dir)).toEqual([])
  })

  it('is not shifted by a quote inside a regex literal', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'src/App.tsx': 'const r = /"/g; f("a")',
    })
    expect(names(dir)).toEqual([])
  })

  it('ignores a template literal with interpolation', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'src/App.tsx': 'const t = `a${x}`\nconst u = `${x}a`',
    })
    expect(names(dir)).toEqual(['a.svg'])
  })

  it('does not count a partial match', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'src/App.tsx': 'const t = "ab"; const u = "xa"',
    })
    expect(names(dir)).toEqual(['a.svg'])
  })

  it('is not broken by an apostrophe in a comment', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'src/App.tsx': "// don't do it\nconst t = 'a'",
    })
    expect(names(dir)).toEqual([])
  })

  it('is not broken by escaped quotes before a name', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'icons/b.svg': SVG,
      'src/App.tsx':
        'const s = "say \\"hi\\""; const t = "a"\nconst u = `x\\`y`; const v = `b`',
    })
    expect(names(dir)).toEqual([])
  })

  it('reads names from every supported extension and skips others', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'icons/b.svg': SVG,
      'icons/c.svg': SVG,
      'icons/d.svg': SVG,
      'icons/e.svg': SVG,
      'src/a.js': "'a'",
      'src/b.jsx': "'b'",
      'src/c.mjs': "'c'",
      'src/d.cjs': "'d'",
      'src/e.md': "'e'",
    })
    expect(names(dir)).toEqual(['e.svg'])
  })

  it('reads a file passed as a source', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'src/a.ts': "'a'",
    })
    expect(names(dir, { src: [path.join(dir, 'src/a.ts')] })).toEqual([])
  })

  it('skips node_modules and dot folders', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'icons/b.svg': SVG,
      'src/node_modules/x/index.js': "'a'",
      'src/.cache/x.js': "'b'",
    })
    expect(names(dir)).toEqual(['a.svg', 'b.svg'])
  })

  it('follows a symlinked folder once', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'icons/b.svg': SVG,
      'shared/b.ts': "'b'",
      'src/App.ts': "'a'",
    })
    fs.symlinkSync(path.join(dir, 'shared'), path.join(dir, 'src/shared'))
    fs.symlinkSync(path.join(dir, 'src'), path.join(dir, 'shared/loop'))
    expect(names(dir)).toEqual([])
  })

  it('does not read the generated AppIcon file', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'icons/b.svg': SVG,
      'src/gen/AppIcon.tsx': "'a' 'b'",
      'src/App.ts': "'b'",
    })
    expect(names(dir, { output: path.join(dir, 'src/gen') })).toEqual(['a.svg'])
    expect(names(dir, { output: path.join(dir, 'src/other') })).toEqual([])
  })

  it('does not read the generated AppIcon file passed as a source', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'src/gen/AppIcon.tsx': "'a'",
    })
    const src = [path.join(dir, 'src/gen/AppIcon.tsx')]
    expect(names(dir, { src, output: path.join(dir, 'src/gen') })).toEqual([
      'a.svg',
    ])
  })

  it('does not match a name between different quotes', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'src/App.ts': 'const s = "a\'"; const t = `a"`',
    })
    expect(names(dir)).toEqual(['a.svg'])
  })

  it('skips mono files in the output folder', () => {
    const dir = project({
      'icons/gen/__mono__/__mono__a.svg': SVG,
      'icons/a.svg': SVG,
      'src/App.ts': "'a'",
    })
    expect(names(dir, { output: path.join(dir, 'icons/gen') })).toEqual([])
    expect(names(dir)).toEqual(['gen/__mono__/__mono__a.svg'])
  })

  it('does not read the icons folder itself', () => {
    const dir = project({
      'src/icons/a.svg': SVG,
      'src/icons/index.ts': "'a'",
      'src/App.ts': '',
    })
    expect(names(dir, { dir: path.join(dir, 'src/icons') }).length).toBe(1)
  })
})

describe('name derivation', () => {
  it('uses the same names as generate', () => {
    const dir = project({
      'icons/arrow-left.svg': SVG,
      'icons/ArrowRight.svg': SVG,
      'icons/12px.svg': SVG,
      'icons/sub/close icon.svg': SVG,
      'icons/photo@2x.png': 'x',
      'src/App.ts': '"arrow_left" "_arrow_right" "i_12px"',
    })
    expect(names(dir)).toEqual(['photo@2x.png', 'sub/close icon.svg'])
    const used = project({
      'icons/arrow-left.svg': SVG,
      'icons/ArrowRight.svg': SVG,
      'icons/12px.svg': SVG,
      'icons/sub/close icon.svg': SVG,
      'icons/photo@2x.png': 'x',
      'src/App.ts':
        '"arrow_left" "_arrow_right" "i_12px" "close_icon" "photo2x"',
    })
    expect(names(used)).toEqual([])
  })

  it('does not match the raw file name', () => {
    const dir = project({
      'icons/arrow-left.svg': SVG,
      'src/App.ts': '"arrow-left"',
    })
    expect(names(dir)).toEqual(['arrow-left.svg'])
  })

  it('reports a png and a jpg too', () => {
    const dir = project({
      'icons/p.png': 'x',
      'icons/q.jpg': 'x',
      'icons/r.txt': 'x',
      'src/App.ts': '',
    })
    expect(names(dir)).toEqual(['p.png', 'q.jpg'])
  })

  it('treats two files with the same name as one icon', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'icons/a.png': 'x',
      'src/App.ts': "'a'",
    })
    expect(names(dir)).toEqual([])
  })

  it('skips generated mono files', () => {
    const dir = project({
      'icons/__mono__/__mono__a.svg': SVG,
      'icons/a.svg': SVG,
      'src/App.ts': "'a'",
    })
    expect(names(dir, { output: path.join(dir, 'icons') })).toEqual([])
  })
})

describe('options', () => {
  it('treats --ignore-name names as used', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'icons/b.svg': SVG,
      'src/App.ts': '',
    })
    expect(names(dir, { ignoreName: ['a'] })).toEqual(['b.svg'])
  })

  it('does not report files matched by --ignore', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'icons/legacy/b.svg': SVG,
      'icons/c.draft.svg': SVG,
      'src/App.ts': '',
    })
    expect(names(dir, { ignore: ['legacy', '**/*.draft.svg'] })).toEqual([
      'a.svg',
    ])
  })

  it('parses repeated flags', () => {
    expect(
      parseArgs([
        'icons',
        '--src',
        'a',
        '--src',
        'b',
        '--ignore',
        'x',
        '--ignore-name',
        'y',
        '--ignore-name',
        'z',
        '--output',
        'out',
        '--delete',
      ])
    ).toEqual({
      dir: 'icons',
      src: ['a', 'b'],
      ignore: ['x'],
      ignoreName: ['y', 'z'],
      output: 'out',
      remove: true,
    })
  })
})

describe('main', () => {
  it('prints unused files and exits 1', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'icons/b.svg': SVG,
      'src/App.ts': "'a'",
    })
    const result = runMain(dir, ['icons'])
    expect(result.code).toBe(1)
    expect(result.out).toEqual(['icons/b.svg', '1 unused icons'])
    expect(fs.existsSync(path.join(dir, 'icons/b.svg'))).toBe(true)
  })

  it('exits 0 when everything is used', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'src/App.ts': "'a'",
    })
    const result = runMain(dir, ['icons'])
    expect(result.code).toBe(0)
    expect(result.out).toEqual(['No unused icons'])
  })

  it('uses src by default and --src when given', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'app/App.ts': "'a'",
      'src/App.ts': '',
    })
    expect(runMain(dir, ['icons']).code).toBe(1)
    expect(runMain(dir, ['icons', '--src', 'app']).code).toBe(0)
  })

  it('scans several --src paths', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'icons/b.svg': SVG,
      'one/a.ts': "'a'",
      'two/b.ts': "'b'",
    })
    expect(runMain(dir, ['icons', '--src', 'one', '--src', 'two']).code).toBe(0)
  })

  it('deletes only unused files with --delete and exits 0', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'icons/b.svg': SVG,
      'src/App.ts': "'a'",
    })
    const result = runMain(dir, ['icons', '--delete'])
    expect(result.code).toBe(0)
    expect(fs.existsSync(path.join(dir, 'icons/a.svg'))).toBe(true)
    expect(fs.existsSync(path.join(dir, 'icons/b.svg'))).toBe(false)
    expect(result.out).toEqual([
      'Deleted icons/b.svg',
      'Deleted 1 unused icons. Run "typed-icons generate" again to update the registry.',
    ])
  })

  it('exits 2 without a directory', () => {
    const dir = project({ 'src/App.ts': '' })
    const result = runMain(dir, [])
    expect(result.code).toBe(2)
    expect(result.err[0]).toMatch(/^Usage:/)
  })

  it('exits 2 when a flag has no value', () => {
    const dir = project({ 'icons/a.svg': SVG, 'src/App.ts': '' })
    for (const flag of ['--src', '--ignore', '--ignore-name']) {
      const result = runMain(dir, ['icons', flag])
      expect(result.code).toBe(2)
      expect(result.err[0]).toMatch(/^Usage:/)
    }
  })

  it('exits 2 for a missing icons directory', () => {
    const dir = project({ 'src/App.ts': '' })
    const result = runMain(dir, ['nope'])
    expect(result.code).toBe(2)
    expect(result.err[0]).toBe(
      `Error: Icons directory not found: ${path.join(dir, 'nope')}`
    )
  })

  it('exits 2 when a flag --output has no value', () => {
    const dir = project({ 'icons/a.svg': SVG, 'src/App.ts': '' })
    const result = runMain(dir, ['icons', '--output'])
    expect(result.code).toBe(2)
    expect(result.err[0]).toMatch(/^Usage:/)
  })

  it('takes -o as an alias of --output', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'src/gen/AppIcon.tsx': "'a'",
      'src/App.ts': '',
    })
    expect(runMain(dir, ['icons', '-o', 'src/gen']).code).toBe(1)
  })

  it('takes --output and skips the generated file there', () => {
    const dir = project({
      'icons/a.svg': SVG,
      'src/gen/AppIcon.tsx': "'a'",
      'src/App.ts': '',
    })
    expect(runMain(dir, ['icons']).code).toBe(0)
    const result = runMain(dir, ['icons', '--output', 'src/gen'])
    expect(result.code).toBe(1)
    expect(result.out).toEqual(['icons/a.svg', '1 unused icons'])
  })

  it('exits 2 with a message when a source cannot be read', () => {
    const dir = project({ 'icons/a.svg': SVG, 'src/App.ts': "'a'" })
    fs.symlinkSync(path.join(dir, 'nowhere'), path.join(dir, 'src/broken.ts'))
    const result = runMain(dir, ['icons', '--delete'])
    expect(result.code).toBe(2)
    expect(result.err[0]).toMatch(/^Error: /)
    expect(fs.existsSync(path.join(dir, 'icons/a.svg'))).toBe(true)
  })

  it('exits 2 for a missing source path', () => {
    const dir = project({ 'icons/a.svg': SVG })
    const result = runMain(dir, ['icons'])
    expect(result.code).toBe(2)
    expect(result.err[0]).toBe(
      `Error: Source path not found: ${path.join(dir, 'src')}`
    )
  })
})

describe('bin', () => {
  it('dispatches the unused command and sets the exit code', () => {
    const dir = project({ 'icons/a.svg': SVG, 'src/App.ts': '' })
    const result = spawnSync('node', [BIN, 'unused', 'icons'], {
      cwd: dir,
      encoding: 'utf-8',
    })
    expect(result.status).toBe(1)
    expect(result.stdout).toBe('icons/a.svg\n1 unused icons\n')
  })

  it('lists the command in the help', () => {
    const result = spawnSync('node', [BIN, '--help'], { encoding: 'utf-8' })
    expect(result.stdout).toMatch(/typed-icons unused <dir>/)
  })
})
