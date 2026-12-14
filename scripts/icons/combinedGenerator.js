const nodePath = require('path')
const fs = require('fs')
const { imageSize } = require('image-size')
const { processSvgFile, monochromeSvgContent } = require('./svgProcessor')
const { getSvgDimensions } = require('./getSvgDimensions')
const { renderAppIcon, COMPONENT_NAME } = require('./template')

const ROOT_SKIP_DIRS = ['build', 'android', 'ios', 'artifacts']
const ANY_DEPTH_SKIP_DIRS = ['node_modules', '.git']
const SVG_EXTENSION = '.svg'
const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.gif']
const MONO_DIR = '__mono__'
const MONO_PREFIX = '__mono__'

const isMonoName = (name) =>
  name.startsWith(MONO_PREFIX) && name.endsWith(SVG_EXTENSION)

function camelToSnake(name) {
  return name.replace(/[A-Z]/g, (char) => `_${char.toLowerCase()}`)
}

function sanitizeName(name) {
  const sanitized = camelToSnake(name)
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-zA-Z0-9_]/g, '')

  return /^\d/.test(sanitized) ? `i_${sanitized}` : sanitized
}

function toPosix(value, pathModule = nodePath) {
  return pathModule.sep === '\\' ? value.replace(/\\/g, '/') : value
}

function toImportPath(fromDir, toFile, pathModule = nodePath) {
  const relative = toPosix(pathModule.relative(fromDir, toFile), pathModule)
  return relative.startsWith('../') ? relative : `./${relative}`
}

function globToRegExp(glob) {
  let source = ''
  for (let i = 0; i < glob.length; i++) {
    const char = glob[i]
    if (char === '*' && glob[i + 1] === '*') {
      i++
      if (glob[i + 1] === '/') {
        i++
        source += '(?:.*/)?'
      } else {
        source += '.*'
      }
    } else if (char === '*') {
      source += '[^/]*'
    } else if (char === '?') {
      source += '[^/]'
    } else {
      source += char.replace(/[.+^${}()|[\]\\]/g, '\\$&')
    }
  }
  return new RegExp(`^${source}$`)
}

function createIgnoreMatcher(ignore) {
  const matchers = ignore.map((entry) => {
    const pattern = toPosix(entry).replace(/^\.\//, '').replace(/\/+$/, '')
    return globToRegExp(pattern)
  })
  return (relative) => matchers.some((matcher) => matcher.test(relative))
}

function scan(projectDir, isIgnored, monoDir) {
  const found = []

  const walk = (dir, relativeDir) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true })
    for (const entry of entries) {
      const relative = relativeDir ? `${relativeDir}/${entry.name}` : entry.name
      if (isIgnored(relative)) continue
      const full = nodePath.join(dir, entry.name)
      if (entry.isDirectory()) {
        if (ANY_DEPTH_SKIP_DIRS.includes(entry.name)) continue
        if (!relativeDir && ROOT_SKIP_DIRS.includes(entry.name)) continue
        walk(full, relative)
        continue
      }
      if (nodePath.dirname(full) === monoDir && isMonoName(entry.name)) continue
      const ext = nodePath.extname(entry.name).toLowerCase()
      if (ext !== SVG_EXTENSION && !IMAGE_EXTENSIONS.includes(ext)) continue
      found.push({
        path: full,
        relative,
        name: sanitizeName(entry.name.slice(0, -ext.length)),
        isSvg: ext === SVG_EXTENSION,
      })
    }
  }

  walk(projectDir, '')
  return found.sort((a, b) => (a.relative < b.relative ? -1 : 1))
}

function assertUniqueNames(files) {
  const byName = new Map()
  for (const file of files) {
    const first = byName.get(file.name)
    if (first) {
      throw new Error(
        `Duplicate icon name "${file.name}": ${first.path} and ${file.path}`
      )
    }
    byName.set(file.name, file)
  }
}

function readImageSize(file, warnings) {
  try {
    const dims = imageSize(fs.readFileSync(file.path))
    return { width: dims.width, height: dims.height }
  } catch (e) {
    warnings.push(`Could not read dimensions for ${file.path}: ${e.message}`)
    return { width: 0, height: 0 }
  }
}

function buildModel({ projectDir, outDir, ignore, imageScale }) {
  const files = scan(
    projectDir,
    createIgnoreMatcher(ignore),
    nodePath.join(outDir, MONO_DIR)
  )
  assertUniqueNames(files)

  const warnings = []
  let modified = 0
  let svgIndex = 0
  const monos = []
  const icons = files.map((file) => {
    const importPath = toImportPath(outDir, file.path)
    if (!file.isSvg) {
      return {
        name: file.name,
        kind: 'image',
        importPath,
        ...readImageSize(file, warnings),
        scale: imageScale,
      }
    }
    const result = processSvgFile(file.path)
    if (result.modified) modified++
    const source = fs.readFileSync(file.path, 'utf-8')
    const dims = getSvgDimensions(source)
    const index = svgIndex++
    const icon = {
      name: file.name,
      kind: 'svg',
      ident: `Svg${index}`,
      importPath,
      svgType: result.type || 'fill',
      ...(dims && { width: dims.width, height: dims.height }),
    }
    if (result.multiColor) {
      const mono = monochromeSvgContent(source)
      const monoFile = nodePath.join(
        outDir,
        MONO_DIR,
        `${MONO_PREFIX}${file.name}${SVG_EXTENSION}`
      )
      monos.push({ path: monoFile, content: mono.content })
      icon.svgType = mono.type
      icon.multi = true
      icon.monoIdent = `SvgMono${index}`
      icon.monoImportPath = toImportPath(outDir, monoFile)
    }
    return icon
  })

  return { model: { icons }, warnings, modified, monos }
}

function writeIfChanged(filePath, content) {
  const unchanged =
    fs.existsSync(filePath) && fs.readFileSync(filePath, 'utf-8') === content
  if (!unchanged) fs.writeFileSync(filePath, content)
}

function syncMonos(outDir, monos) {
  const dir = nodePath.join(outDir, MONO_DIR)
  if (monos.length) fs.mkdirSync(dir, { recursive: true })
  for (const mono of monos) writeIfChanged(mono.path, mono.content)
  if (!fs.existsSync(dir)) return
  const kept = monos.map((mono) => mono.path)
  for (const name of fs.readdirSync(dir)) {
    const full = nodePath.join(dir, name)
    if (isMonoName(name) && !kept.includes(full)) fs.rmSync(full)
  }
  if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir)
}

function generate({ projectDir, outDir, ignore = [], imageScale = 1 }) {
  if (!(imageScale > 0)) {
    throw new Error(`Invalid image scale "${imageScale}": expected a number above 0`)
  }
  const { model, warnings, modified, monos } = buildModel({
    projectDir,
    outDir,
    ignore,
    imageScale,
  })
  const filePath = nodePath.join(outDir, `${COMPONENT_NAME}.tsx`)
  const content = renderAppIcon(model)

  fs.mkdirSync(outDir, { recursive: true })
  syncMonos(outDir, monos)
  writeIfChanged(filePath, content)

  return {
    filePath,
    svgCount: model.icons.filter((icon) => icon.kind === 'svg').length,
    imageCount: model.icons.filter((icon) => icon.kind === 'image').length,
    modifiedCount: modified,
    warnings,
  }
}

module.exports = {
  generate,
  scan,
  MONO_DIR,
  sanitizeName,
  toImportPath,
  createIgnoreMatcher,
}
