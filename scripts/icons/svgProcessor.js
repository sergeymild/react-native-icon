const fs = require('fs')
const { normalizeColor } = require('./cssColors')

const PROTECTED_BLOCK = /<(defs|mask|clipPath|linearGradient|radialGradient|pattern|symbol|filter)\b(?:[^>]*\/>|[\s\S]*?<\/\1>)/gi
const STYLE_PROPS = ['fill', 'stroke', 'fill-opacity', 'stroke-opacity', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'fill-rule']

function mapOutsideProtected(content, fn) {
  let result = ''
  let last = 0
  for (const match of content.matchAll(PROTECTED_BLOCK)) {
    result += fn(content.substring(last, match.index)) + match[0]
    last = match.index + match[0].length
  }
  return result + fn(content.substring(last))
}

function mapTags(content, fn) {
  return mapOutsideProtected(content, (segment) => segment.replace(/(<[^>]+>)/gi, fn))
}

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const hasAttribute = (tag, name) => new RegExp(`\\s${name}\\s*=`, 'i').test(tag)

function setsChannel(tag, name) {
  const value = attributeValue(tag, name)
  return value !== undefined
}

function mapTagsScoped(content, fn) {
  const open = []
  return mapTags(content, (tag) => {
    if (tag.startsWith('</')) {
      open.pop()
      return tag
    }
    if (!/^<[a-zA-Z]/.test(tag)) return tag
    const scope = {
      fill: open.some((entry) => entry.fill),
      stroke: open.some((entry) => entry.stroke),
    }
    const result = fn(tag, scope)
    if (!result.endsWith('/>')) {
      open.push({
        fill: setsChannel(result, 'fill'),
        stroke: setsChannel(result, 'stroke'),
      })
    }
    return result
  })
}

function splitDeclarations(style) {
  const parts = []
  let depth = 0
  let current = ''
  for (const char of style) {
    if (char === '(') depth++
    if (char === ')') depth = Math.max(0, depth - 1)
    if (char === ';' && depth === 0) {
      parts.push(current)
      current = ''
      continue
    }
    current += char
  }
  parts.push(current)
  return parts
}

function styleToAttributes(content) {
  return mapOutsideProtected(content, (segment) =>
    segment.replace(/<[a-zA-Z][^>]*\sstyle\s*=\s*(?:"[^"]*"|'[^']*')[^>]*>/g, (tag) => {
      const styleMatch = tag.match(/\sstyle\s*=\s*(["'])([\s\S]*?)\1/)
      const quote = styleMatch[1]
      const kept = []
      let attributes = ''
      for (const declaration of splitDeclarations(styleMatch[2])) {
        const separator = declaration.indexOf(':')
        if (separator === -1) continue
        const name = declaration.substring(0, separator).trim()
        const value = declaration.substring(separator + 1).trim()
        const alreadySet = hasAttribute(tag, escapeRegExp(name))
        if (STYLE_PROPS.includes(name) && value && !alreadySet) {
          attributes += ` ${name}="${value}"`
        } else if (name && value) {
          kept.push(`${name}:${value}`)
        }
      }
      if (!attributes) return tag
      const style = kept.length ? ` style=${quote}${kept.join(';')}${quote}` : ''
      return tag.replace(styleMatch[0], () => `${attributes}${style}`)
    })
  )
}

const INHERIT_ATTRIBUTE = /\s(?:fill|stroke)\s*=\s*(["'])\s*inherit\s*\1/gi
const INHERIT_DECLARATION = /^\s*(?:fill|stroke)\s*:\s*inherit\s*$/i

function stripInheritDeclarations(tag) {
  return tag.replace(/\sstyle\s*=\s*(["'])([\s\S]*?)\1/i, (whole, quote, style) => {
    const declarations = splitDeclarations(style)
    if (!declarations.some((declaration) => INHERIT_DECLARATION.test(declaration))) return whole
    const kept = declarations.filter(
      (declaration) => declaration.trim() && !INHERIT_DECLARATION.test(declaration)
    )
    return kept.length ? ` style=${quote}${kept.join(';')}${quote}` : ''
  })
}

function stripInherit(content) {
  return content.replace(/<[a-zA-Z][^>]*>/g, (tag) =>
    stripInheritDeclarations(tag.replace(INHERIT_ATTRIBUTE, ''))
  )
}

const isPaint = (value) => value !== 'none' && value !== 'transparent'
const isReference = (value) => /^url\(/i.test(value)

const isSolid = (value) =>
  isPaint(value) && !isReference(value) && !/^currentColor$/i.test(value)

const CHANNEL_ATTRIBUTE = /(\s)(fill|stroke)(\s*=\s*)(["'])([^"']*)\4/gi

function solidColors(content) {
  const colors = { fill: [], stroke: [] }
  mapTags(content, (tag) => {
    for (const match of tag.matchAll(CHANNEL_ATTRIBUTE)) {
      const value = match[5]
      if (!isSolid(value)) continue
      const list = colors[match[2].toLowerCase()]
      const color = normalizeColor(value)
      if (!list.includes(color)) list.push(color)
    }
    return tag
  })
  return colors
}

function isMultiColor(content) {
  const { fill, stroke } = solidColors(content)
  return fill.length > 1 || stroke.length > 1
}

const PROTECTED_MARK = /^<protected-block\b/
const SHAPE_TAG = /^<(path|rect|circle|ellipse|line|polyline|polygon|text|use|image)\b/i

function attributeValue(tag, name) {
  const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*(["'])([^"']*)\\1`, 'i'))
  return match ? match[2] : undefined
}

const CONTAINER_TAG = /^<(pattern|mask)\b/i

function shieldInheritors(block, name) {
  const stack = []
  const entries = []
  block.replace(/<[^>]+>/g, (tag) => {
    if (tag.startsWith('</')) {
      stack.pop()
      return tag
    }
    if (!/^<[a-zA-Z]/.test(tag)) return tag
    const own = attributeValue(tag, name)
    const entry = { has: own !== undefined, container: CONTAINER_TAG.test(tag), need: false }
    entries.push(entry)
    if (SHAPE_TAG.test(tag) && !entry.has) {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].has) break
        if (stack[i].container) {
          stack[i].need = true
          break
        }
      }
    }
    if (!tag.endsWith('/>')) stack.push(entry)
    return tag
  })
  if (!entries.some((entry) => entry.need)) return block
  let index = 0
  return block.replace(/<[^>]+>/g, (tag) => {
    if (tag.startsWith('</') || !/^<[a-zA-Z]/.test(tag)) return tag
    return entries[index++].need ? tag.replace(/(\/?>)$/, ` ${name}="none"$1`) : tag
  })
}

function releaseBlocked(source, name, value) {
  const blocks = []
  const content = source.replace(PROTECTED_BLOCK, (block) => `<protected-block index="${blocks.push(block) - 1}"/>`)
  const restore = (text) => text.replace(/<protected-block index="(\d+)"\/>/g, (_, index) => blocks[Number(index)])
  const stack = []
  const entries = []
  let blocked = false
  mapTags(content, (tag) => {
    if (tag.startsWith('</')) {
      stack.pop()
      return tag
    }
    if (!/^<[a-zA-Z]/.test(tag)) return tag
    const own = attributeValue(tag, name)
    const entry = { has: own !== undefined, none: own !== undefined && !isPaint(own), used: false }
    entries.push(entry)
    if (own === value && stack.some((item) => item.has)) blocked = stack.some((item) => item.none) || blocked
    if (SHAPE_TAG.test(tag)) {
      const owner = entry.has ? entry : [...stack].reverse().find((item) => item.has)
      if (owner) owner.used = true
    }
    if (!tag.endsWith('/>')) stack.push(entry)
    return tag
  })
  if (!blocked) return source

  let index = 0
  const open = []
  const attribute = new RegExp(`\\s+${name}\\s*=\\s*(["'])[^"']*\\1`, 'i')
  return restore(mapTags(content, (tag) => {
    if (tag.startsWith('</')) {
      open.pop()
      return tag
    }
    if (!/^<[a-zA-Z]/.test(tag)) return tag
    const entry = entries[index++]
    if (PROTECTED_MARK.test(tag)) {
      const owner = [...open].reverse().find((item) => item.has)
      if (owner && owner.none && !owner.used) {
        const position = Number(tag.match(/index="(\d+)"/)[1])
        blocks[position] = shieldInheritors(blocks[position], name)
      }
    }
    if (!tag.endsWith('/>')) open.push(entry)
    return entry.none && !entry.used ? tag.replace(attribute, '') : tag
  }))
}

function squeezeWhitespace(content) {
  return content.replace(/\s{2,}/g, ' ').replace(/\s+>/g, '>').replace(/>\s+</g, '><')
}

function stripEmptyDefs(content) {
  content = content.replace(/<defs>\s*<\/defs>/gi, '')
  return content.replace(/<defs\s*\/>/gi, '')
}

function stripUnsupported(content) {
  content = content.replace(/<filter\b[^>]*\/>/gi, '')
  content = content.replace(/<filter[^>]*>[\s\S]*?<\/filter>/gi, '')
  content = stripEmptyDefs(content)
  return content.replace(/\sfilter="[^"]*"/gi, '')
}

function resolveSvgColors(svgType, { color, tint, stroke } = {}) {
  const tintColor = color || tint
  const fill = tintColor && (svgType === 'fill' || svgType === 'both') ? tintColor : undefined
  const resolvedStroke = tintColor && (svgType === 'stroke' || svgType === 'both') ? stroke || tintColor : stroke
  return { fill, stroke: resolvedStroke }
}

function monochromeSvgContent(content) {
  const firsts = {}
  const unified = mapTags(stripInherit(content), (tag) =>
    tag.replace(CHANNEL_ATTRIBUTE, (whole, space, name, equals, quote, value) => {
      if (!isSolid(value)) return whole
      const channel = name.toLowerCase()
      firsts[channel] = firsts[channel] || value
      return `${space}${name}${equals}${quote}${firsts[channel]}${quote}`
    })
  )
  const { content: mono, type } = processSvgContent(unified, { force: true })
  return { content: mono, type }
}

function processSvgContent(content, { force = false } = {}) {
  const withStyleAttributes = stripInherit(styleToAttributes(stripInherit(content)))
  const svgMatch = withStyleAttributes.match(/<svg[^>]*>/i)
  if (!svgMatch) return { content, type: 'fill', modified: false, multiColor: false }

  let svgTag = svgMatch[0]

  let modified = force || withStyleAttributes !== content
  content = withStyleAttributes

  const svgFillMatch = svgTag.match(/\sfill\s*=\s*["']([^"']*)["']/i)
  const svgStrokeMatch = svgTag.match(/\sstroke\s*=\s*["']([^"']*)["']/i)

  let contentAfterSvg = content.substring(svgMatch.index + svgTag.length)

  let contentForSearch = contentAfterSvg
    .replace(PROTECTED_BLOCK, '')

  const fillMatches = [...contentForSearch.matchAll(/\sfill\s*=\s*["']([^"']*)["']/gi)]
  const strokeMatches = [...contentForSearch.matchAll(/\sstroke\s*=\s*["']([^"']*)["']/gi)]

  let fillValue = null
  let strokeValue = null
  let hasFillReference = false
  let hasStrokeReference = false
  let iconType = null

  if (svgFillMatch && svgFillMatch[1] !== 'none' && svgFillMatch[1] !== 'transparent') {
    fillValue = svgFillMatch[1]
  } else {
    for (const match of fillMatches) {
      const value = match[1]
      if (value && isPaint(value)) {
        if (isReference(value)) {
          hasFillReference = true
          continue
        }
        fillValue = value
        break
      }
    }
  }

  if (svgStrokeMatch && svgStrokeMatch[1] !== 'none' && svgStrokeMatch[1] !== 'transparent') {
    strokeValue = svgStrokeMatch[1]
  } else {
    for (const match of strokeMatches) {
      const value = match[1]
      if (value && isPaint(value)) {
        if (isReference(value)) {
          hasStrokeReference = true
          continue
        }
        strokeValue = value
        break
      }
    }
  }

  const svgHasFillNone = svgFillMatch && svgFillMatch[1] === 'none'
  const svgHasStrokeNone = svgStrokeMatch && svgStrokeMatch[1] === 'none'
  const svgHasFillColor = svgFillMatch && svgFillMatch[1] !== 'none' && svgFillMatch[1] !== 'transparent'
  const svgHasStrokeColor = svgStrokeMatch && svgStrokeMatch[1] !== 'none' && svgStrokeMatch[1] !== 'transparent'

  if (svgHasFillNone && svgHasStrokeColor) {
    iconType = 'stroke'
  }
  else if (svgHasStrokeNone && svgHasFillColor) {
    iconType = 'fill'
  }
  else if (svgHasFillColor && svgHasStrokeColor) {
    iconType = 'both'
  }
  else if ((strokeValue || hasStrokeReference) && (fillValue || hasFillReference)) {
    iconType = 'both'
  } else if (strokeValue || hasStrokeReference) {
    iconType = 'stroke'
  } else if (fillValue || hasFillReference) {
    iconType = 'fill'
  } else {
    iconType = 'fill'
  }

  const hasSvgFill = svgFillMatch && svgFillMatch[1] !== 'none'
  const hasSvgStroke = svgStrokeMatch && svgStrokeMatch[1] !== 'none'

  if (svgFillMatch && svgFillMatch[1] === 'none' && fillValue && iconType !== 'stroke') {
    svgTag = svgTag.replace(/\sfill\s*=\s*["']none["']/i, '')
    modified = true
  }

  if (svgStrokeMatch && svgStrokeMatch[1] === 'none' && strokeValue && iconType !== 'fill') {
    svgTag = svgTag.replace(/\sstroke\s*=\s*["']none["']/i, '')
    modified = true
  }

  if (fillValue && !hasSvgFill && iconType !== 'stroke') {
    svgTag = svgTag.replace(/(<svg[^>]*)>/i, (_, head) => `${head} fill="${fillValue}">`)
    modified = true
  } else if (fillValue && hasSvgFill && svgFillMatch[1] !== fillValue && iconType !== 'stroke') {
    svgTag = svgTag.replace(/\sfill\s*=\s*["'][^"']*["']/i, () => ` fill="${fillValue}"`)
    modified = true
  }

  if (strokeValue && !hasSvgStroke && iconType !== 'fill') {
    svgTag = svgTag.replace(/(<svg[^>]*)>/i, (_, head) => `${head} stroke="${strokeValue}">`)
    modified = true
  } else if (strokeValue && hasSvgStroke && svgStrokeMatch[1] !== strokeValue && iconType !== 'fill') {
    svgTag = svgTag.replace(/\sstroke\s*=\s*["'][^"']*["']/i, () => ` stroke="${strokeValue}"`)
    modified = true
  }

  if (iconType === 'stroke' && !svgFillMatch) {
    svgTag = svgTag.replace(/(<svg[^>]*)>/i, (_, head) => `${head} fill="none">`)
    modified = true
  }

  const releasable = iconType === 'fill' ? ['fill', fillValue] : iconType === 'stroke' ? ['stroke', strokeValue] : null
  if (releasable && releasable[1]) {
    const tail = content.substring(svgMatch.index + svgMatch[0].length)
    const released = releaseBlocked(tail, releasable[0], releasable[1])
    if (released !== tail) {
      content = content.substring(0, svgMatch.index + svgMatch[0].length) + released
      modified = true
    }
  }

  if (modified) {
    const oldSvgTag = svgMatch[0]
    content = content.replace(oldSvgTag, () => svgTag)

    const newSvgTagEnd = content.indexOf('>', svgMatch.index) + 1
    const beforeSvg = content.substring(0, newSvgTagEnd)
    let afterSvg = content.substring(newSvgTagEnd)

    if (iconType === 'both') {
      const escapeValue = (value) => (value ? escapeRegExp(value) : '(?!)')
      const escapedFill = escapeValue(fillValue)
      const escapedStroke = escapeValue(strokeValue)

      afterSvg = mapTagsScoped(afterSvg, (match, scope) => {
        const hasFillMain = !scope.fill && match.match(new RegExp(`\\sfill\\s*=\\s*["']${escapedFill}["']`, 'i'))
        const hasStrokeMain = !scope.stroke && match.match(new RegExp(`\\sstroke\\s*=\\s*["']${escapedStroke}["']`, 'i'))

        if (hasFillMain && hasStrokeMain) {
          let result = match
          result = result.replace(new RegExp(`\\s+fill\\s*=\\s*["']${escapedFill}["']`, 'gi'), '')
          result = result.replace(new RegExp(`\\s+stroke\\s*=\\s*["']${escapedStroke}["']`, 'gi'), '')
          return result
        }

        if (hasFillMain && !hasStrokeMain) {
          let result = match.replace(new RegExp(`\\s+fill\\s*=\\s*["']${escapedFill}["']`, 'gi'), '')
          if (!match.match(/\sstroke\s*=/)) {
            const isSelfClosing = match.endsWith('/>')
            if (isSelfClosing) {
              result = result.replace(/\/>$/, ' stroke="none"/>')
            } else {
              result = result.replace(/>$/, ' stroke="none">')
            }
          }
          return result
        }

        if (hasStrokeMain && !hasFillMain) {
          let result = match.replace(new RegExp(`\\s+stroke\\s*=\\s*["']${escapedStroke}["']`, 'gi'), '')
          if (!match.match(/\sfill\s*=/)) {
            const isSelfClosing = match.endsWith('/>')
            if (isSelfClosing) {
              result = result.replace(/\/>$/, ' fill="none"/>')
            } else {
              result = result.replace(/>$/, ' fill="none">')
            }
          }
          return result
        }

        let result = match
        const fillMatch = match.match(/\sfill\s*=\s*["']([^"']*)["']/)
        const strokeMatch = match.match(/\sstroke\s*=\s*["']([^"']*)["']/)
        const isSelfClosing = match.endsWith('/>')

        const hasRealFill = fillMatch && fillMatch[1] !== 'none' && fillMatch[1] !== 'transparent'
        const hasRealStroke = strokeMatch && strokeMatch[1] !== 'none' && strokeMatch[1] !== 'transparent'

        if (hasRealFill && !strokeMatch) {
          if (isSelfClosing) {
            result = result.replace(/\/>$/, ' stroke="none"/>')
          } else {
            result = result.replace(/>$/, ' stroke="none">')
          }
        }
        if (hasRealStroke && !fillMatch) {
          if (isSelfClosing) {
            result = result.replace(/\/>$/, ' fill="none"/>')
          } else {
            result = result.replace(/>$/, ' fill="none">')
          }
        }

        return result
      })
    } else {

      if (iconType === 'fill' && fillValue) {
        const escapedFill = escapeRegExp(fillValue)
        afterSvg = mapTagsScoped(afterSvg, (match, scope) =>
          scope.fill ? match : match.replace(new RegExp(`\\sfill\\s*=\\s*["']${escapedFill}["']`, 'gi'), '')
        )
      }

      if (iconType === 'stroke' && strokeValue) {
        const escapedStroke = escapeRegExp(strokeValue)
        afterSvg = mapTagsScoped(afterSvg, (match, scope) =>
          scope.stroke ? match : match.replace(new RegExp(`\\sstroke\\s*=\\s*["']${escapedStroke}["']`, 'gi'), '')
        )
      }

      afterSvg = mapTags(afterSvg, (match) => {
        const fillMatch = match.match(/\sfill\s*=\s*["']([^"']*)["']/)
        const strokeMatch = match.match(/\sstroke\s*=\s*["']([^"']*)["']/)
        const isSelfClosing = match.endsWith('/>')
        let result = match

        const hasRealFill = fillMatch && fillMatch[1] !== 'none' && fillMatch[1] !== 'transparent'
        const hasRealStroke = strokeMatch && strokeMatch[1] !== 'none' && strokeMatch[1] !== 'transparent'

        if (iconType === 'stroke' && hasRealFill && !strokeMatch) {
          if (isSelfClosing) {
            result = result.replace(/\/>$/, ' stroke="none"/>')
          } else {
            result = result.replace(/>$/, ' stroke="none">')
          }
        }

        if (iconType === 'fill' && hasRealStroke && !fillMatch) {
          if (isSelfClosing) {
            result = result.replace(/\/>$/, ' fill="none"/>')
          } else {
            result = result.replace(/>$/, ' fill="none">')
          }
        }

        return result
      })
    }

    content = beforeSvg + afterSvg

    content = squeezeWhitespace(content)
    content = squeezeWhitespace(stripUnsupported(content))
  } else {
    const stripped = stripEmptyDefs(content)
    if (stripped !== content) {
      content = squeezeWhitespace(stripped)
      modified = true
    }
  }

  return { content, type: iconType, modified, multiColor: isMultiColor(content) }
}

function processSvgFile(filePath) {
  const input = fs.readFileSync(filePath, 'utf-8')
  const { content, type, modified, multiColor } = processSvgContent(input)
  if (modified) {
    fs.writeFileSync(filePath, content, 'utf-8')
  }
  return { type, modified, multiColor }
}

module.exports = { processSvgContent, processSvgFile, monochromeSvgContent, resolveSvgColors }
