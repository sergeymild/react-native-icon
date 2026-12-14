const nodePath = require('path')
const fs = require('fs')
const { scan, MONO_DIR, createIgnoreMatcher } = require('./combinedGenerator')
const { COMPONENT_NAME } = require('./template')

const USAGE = `Usage: typed-icons unused <dir> [--src <path>]... [--ignore <glob-or-dir>]... [--ignore-name <name>]... [--output <dir>] [--delete]`
const SOURCE_EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']
const QUOTED_NAME = /(['"`])(\w+)(?=\1)/g
const DEFAULT_OUTPUT = nodePath.resolve(
  fs.realpathSync(__dirname),
  '../../src/types'
)

function parseArgs(args) {
  const options = {
    dir: null,
    src: [],
    ignore: [],
    ignoreName: [],
    output: null,
    remove: false,
  }
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (arg === '--src') {
      options.src.push(args[++i])
    } else if (arg === '--ignore') {
      options.ignore.push(args[++i])
    } else if (arg === '--ignore-name') {
      options.ignoreName.push(args[++i])
    } else if (arg === '--output' || arg === '-o') {
      options.output = args[++i]
    } else if (arg === '--delete') {
      options.remove = true
    } else if (!options.dir) {
      options.dir = arg
    }
  }
  return options
}

function collectSources(target, skipFiles, skipDirs, visited, found) {
  const real = fs.realpathSync(target)
  if (visited.has(real)) return
  visited.add(real)
  if (fs.statSync(target).isFile()) {
    if (!skipFiles.includes(target)) found.push(target)
    return
  }
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    const full = nodePath.join(target, entry.name)
    if (fs.statSync(full).isDirectory()) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue
      if (skipDirs.includes(full)) continue
      collectSources(full, skipFiles, skipDirs, visited, found)
    } else if (
      SOURCE_EXTENSIONS.includes(nodePath.extname(entry.name)) &&
      !skipFiles.includes(full)
    ) {
      found.push(full)
    }
  }
}

function collectNames(files) {
  const names = new Set()
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf-8')
    for (const match of content.matchAll(QUOTED_NAME)) names.add(match[2])
  }
  return names
}

function findUnused({ dir, src, ignore, ignoreName, output = DEFAULT_OUTPUT }) {
  const sources = []
  const visited = new Set()
  const skipFiles = [nodePath.join(output, `${COMPONENT_NAME}.tsx`)]
  for (const target of src) {
    collectSources(target, skipFiles, [dir], visited, sources)
  }
  const used = collectNames(sources)
  for (const name of ignoreName) used.add(name)
  const icons = scan(
    dir,
    createIgnoreMatcher(ignore),
    nodePath.join(output, MONO_DIR)
  )
  const usedNames = new Set(
    icons.filter((icon) => used.has(icon.name)).map((icon) => icon.name)
  )
  return icons.filter((icon) => !usedNames.has(icon.name))
}

function main(args) {
  const options = parseArgs(args)
  if (
    !options.dir ||
    options.src.includes(undefined) ||
    options.ignore.includes(undefined) ||
    options.ignoreName.includes(undefined) ||
    options.output === undefined
  ) {
    console.error(USAGE)
    return 2
  }

  const dir = nodePath.resolve(options.dir)
  if (!fs.existsSync(dir)) {
    console.error(`Error: Icons directory not found: ${dir}`)
    return 2
  }
  const src = (options.src.length ? options.src : ['src']).map((entry) =>
    nodePath.resolve(entry)
  )
  const missing = src.find((entry) => !fs.existsSync(entry))
  if (missing) {
    console.error(`Error: Source path not found: ${missing}`)
    return 2
  }

  const output = options.output
    ? nodePath.resolve(options.output)
    : DEFAULT_OUTPUT

  try {
    return report(findUnused({ ...options, dir, src, output }), options.remove)
  } catch (e) {
    console.error(`Error: ${e.message}`)
    return 2
  }
}

function report(unused, remove) {
  if (!unused.length) {
    console.log('No unused icons')
    return 0
  }
  const paths = unused.map((icon) =>
    nodePath.relative(process.cwd(), icon.path)
  )
  if (remove) {
    unused.forEach((icon, index) => {
      fs.rmSync(icon.path)
      console.log(`Deleted ${paths[index]}`)
    })
    console.log(
      `Deleted ${unused.length} unused icons. Run "typed-icons generate" again to update the registry.`
    )
    return 0
  }
  paths.forEach((entry) => console.log(entry))
  console.log(`${unused.length} unused icons`)
  return 1
}

module.exports = { main, parseArgs, findUnused }
