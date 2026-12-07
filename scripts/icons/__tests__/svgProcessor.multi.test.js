const fs = require('fs')
const nodePath = require('path')
const { processSvgContent, monochromeSvgContent } = require('../svgProcessor')

const FIXTURES = nodePath.join(__dirname, '__fixtures__', 'color')
const load = (name) =>
  fs.readFileSync(nodePath.join(FIXTURES, `${name}.svg`), 'utf-8')
const normalize = (name) => processSvgContent(load(name))
const mono = (name) => monochromeSvgContent(normalize(name).content)

const attrsOf = (tag) => {
  const result = {}
  for (const m of tag.matchAll(/([\w:-]+)\s*=\s*["']([^"']*)["']/g))
    result[m[1]] = m[2]
  return result
}
const rootAttrs = (content) => attrsOf(content.match(/<svg[^>]*>/i)[0])
const tagAttrs = (content, tagName, index = 0) =>
  attrsOf(
    [...content.matchAll(new RegExp(`<${tagName}\\b[^>]*>`, 'gi'))][index][0]
  )

describe('multi-colour detection', () => {
  it.each([
    'multi-two-fills',
    'multi-flag',
    'multi-fill-and-stroke',
    'multi-semi-transparent',
    'multi-gradient',
  ])('%s is multi-colour', (name) => {
    expect(normalize(name).multiColor).toBe(true)
  })

  it.each([
    'fill-only',
    'stroke-only',
    'both-check',
    'both-different-channels',
    'single-with-protected-colours',
    'single-same-colour-spellings',
    'gradient-fill',
    'current-color-both',
    'opacity-width',
  ])('%s is not multi-colour', (name) => {
    expect(normalize(name).multiColor).toBe(false)
  })

  it('a fill and a different stroke is one fill colour and one stroke colour, so it stays both', () => {
    const { type, multiColor, content } = normalize('both-different-channels')
    expect(type).toBe('both')
    expect(multiColor).toBe(false)
    expect(rootAttrs(content)).toMatchObject({
      fill: '#000000',
      stroke: '#FF0000',
    })
  })

  it('strips a child colour that differs from the root colour only by case', () => {
    expect(normalize('single-same-colour-spellings').content).not.toContain('#abc"')
  })

  it('treats a short hex and its long form as one colour', () => {
    const { multiColor } = processSvgContent(
      '<svg viewBox="0 0 24 24"><path d="M0 0" fill="#abc"/><path d="M1 1" fill="#aabbcc"/></svg>'
    )
    expect(multiColor).toBe(false)
  })

  it('treats currentColor next to one solid colour as a single colour', () => {
    const { multiColor } = processSvgContent(
      '<svg viewBox="0 0 24 24" fill="none" stroke="#000"><path d="M0 0" fill="#111"/><path d="M1 1" fill="CURRENTCOLOR"/></svg>'
    )
    expect(multiColor).toBe(false)
  })

  it('counts a value with a prefix before currentColor as a colour', () => {
    const { multiColor } = processSvgContent(
      '<svg viewBox="0 0 24 24" fill="none" stroke="#000"><path d="M0 0" fill="#111"/><path d="M1 1" fill="xcurrentColor"/></svg>'
    )
    expect(multiColor).toBe(true)
  })

  it('counts a value with a suffix after currentColor as a colour', () => {
    const { multiColor } = processSvgContent(
      '<svg viewBox="0 0 24 24" fill="none" stroke="#000"><path d="M0 0" fill="#111"/><path d="M1 1" fill="currentColorx"/></svg>'
    )
    expect(multiColor).toBe(true)
  })

  it('does not count the same colour twice', () => {
    const { multiColor } = processSvgContent(
      '<svg viewBox="0 0 24 24" fill="none" stroke="#000"><path d="M0 0" fill="#111"/><path d="M1 1" fill="#111"/></svg>'
    )
    expect(multiColor).toBe(false)
  })

  it('ignores the case of a colour when counting', () => {
    const { multiColor } = processSvgContent(
      '<svg viewBox="0 0 24 24" fill="none" stroke="#000"><path d="M0 0" fill="#ABC"/><path d="M1 1" fill="#abc"/></svg>'
    )
    expect(multiColor).toBe(false)
  })

  it('keeps every colour of the source icon', () => {
    const { content } = normalize('multi-flag')
    expect(content).toContain('#0000FF')
    expect(content).toContain('#FF0000')
    expect(content).toContain('#FFFFFF')
  })

  it('stays multi-colour when normalized twice', () => {
    const first = normalize('multi-flag')
    const second = processSvgContent(first.content)
    expect(second.multiColor).toBe(true)
    expect(second.content).toBe(first.content)
  })

  it('is multi-colour when the root colour differs from a child colour', () => {
    const { multiColor } = processSvgContent(
      '<svg viewBox="0 0 24 24" fill="#111111"><path d="M0 0" fill="#222222"/></svg>'
    )
    expect(multiColor).toBe(true)
  })

  it('is multi-colour when two stroke colours are used', () => {
    const { multiColor } = processSvgContent(
      '<svg viewBox="0 0 24 24" fill="none"><path d="M0 0" stroke="#111111"/><path d="M1 1" stroke="#222222"/></svg>'
    )
    expect(multiColor).toBe(true)
  })

  it('does not count an svg without a root element', () => {
    expect(processSvgContent('<g/>').multiColor).toBe(false)
  })
})

describe('monochrome variant', () => {
  it('two fills collapse into one root fill and bare children', () => {
    const { type, content } = mono('multi-two-fills')
    expect(type).toBe('fill')
    expect(content).toMatchSnapshot()
    expect(rootAttrs(content).fill).toBe('#FF0000')
    expect(tagAttrs(content, 'path', 0).fill).toBeUndefined()
    expect(tagAttrs(content, 'path', 1).fill).toBeUndefined()
  })

  it('a three colour flag collapses into one fill', () => {
    const { type, content } = mono('multi-flag')
    expect(type).toBe('fill')
    expect(content).toMatchSnapshot()
    expect(content.match(/fill=/g)).toHaveLength(1)
  })

  it('fill and stroke colours collapse into one root fill and one root stroke', () => {
    const { type, content } = mono('multi-fill-and-stroke')
    expect(type).toBe('both')
    expect(content).toMatchSnapshot()
    expect(rootAttrs(content)).toMatchObject({
      fill: '#FF0000',
      stroke: '#333333',
    })
    expect(tagAttrs(content, 'path', 0)['stroke-width']).toBe('2')
    expect(tagAttrs(content, 'path', 1).stroke).toBe('none')
  })

  it('semi-transparent parts keep their opacity and lose their colour', () => {
    const { content } = mono('multi-semi-transparent')
    expect(content).toMatchSnapshot()
    expect(tagAttrs(content, 'circle')['fill-opacity']).toBe('0.3')
    expect(tagAttrs(content, 'circle').fill).toBeUndefined()
    expect(tagAttrs(content, 'rect').opacity).toBe('0.5')
    expect(tagAttrs(content, 'rect').fill).toBeUndefined()
    expect(content.replace(/<svg[^>]*>/, '')).not.toMatch(/#[0-9a-f]{6}/i)
  })

  it('leaves gradient references and gradient definitions untouched', () => {
    const { content } = mono('multi-gradient')
    expect(content).toMatchSnapshot()
    expect(tagAttrs(content, 'path', 0).fill).toBe('url(#g)')
    expect(content).toContain(
      '<linearGradient id="g"><stop offset="0" stop-color="#FF0000"/><stop offset="1" stop-color="#0000FF"/></linearGradient>'
    )
    expect(content.match(/fill="#/g)).toHaveLength(1)
  })

  it('does not change a single-colour icon', () => {
    const source = normalize('both-check').content
    expect(monochromeSvgContent(source).content).toBe(source)
  })

  it('is stable when applied twice', () => {
    const first = mono('multi-fill-and-stroke')
    expect(monochromeSvgContent(first.content).content).toBe(first.content)
  })
})
