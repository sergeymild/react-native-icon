const fs = require('fs')
const nodePath = require('path')
const { processSvgContent } = require('../svgProcessor')

const FIXTURES = nodePath.join(__dirname, '__fixtures__', 'color')
const names = fs.readdirSync(FIXTURES).filter((f) => f.endsWith('.svg')).map((f) => f.replace('.svg', ''))
const load = (name) => fs.readFileSync(nodePath.join(FIXTURES, `${name}.svg`), 'utf-8')
const normalize = (name) => processSvgContent(load(name))

const attrsOf = (tag) => {
  const result = {}
  for (const m of tag.matchAll(/([\w:-]+)\s*=\s*["']([^"']*)["']/g)) result[m[1]] = m[2]
  return result
}
const rootAttrs = (content) => attrsOf(content.match(/<svg[^>]*>/i)[0])
const tagAttrs = (content, tagName, index = 0) =>
  attrsOf([...content.matchAll(new RegExp(`<${tagName}\\b[^>]*>`, 'gi'))][index][0])

describe('normalization snapshots', () => {
  for (const name of names) {
    it(`${name}`, () => {
      const { content, type, modified } = normalize(name)
      expect({ type, modified, content }).toMatchSnapshot()
    })
  }
})

describe('idempotency', () => {
  for (const name of names) {
    it(`${name} stays identical and keeps its type when normalized twice`, () => {
      const first = normalize(name)
      const second = processSvgContent(first.content)
      expect(second.content).toBe(first.content)
      expect(second.type).toBe(first.type)
      expect(second.modified).toBe(false)
    })
  }
})

describe('colour type detection and remaining attributes', () => {
  it('fill only: fill hoisted to root, path is bare', () => {
    const { type, content } = normalize('fill-only')
    expect(type).toBe('fill')
    expect(rootAttrs(content).fill).toBe('#FF0000')
    expect(rootAttrs(content).stroke).toBeUndefined()
    expect(tagAttrs(content, 'path').fill).toBeUndefined()
  })

  it('stroke only (fill="none"): stroke hoisted, root fill stays none, stroke props kept on path', () => {
    const { type, content } = normalize('stroke-only')
    expect(type).toBe('stroke')
    expect(rootAttrs(content)).toMatchObject({ fill: 'none', stroke: '#00AA00' })
    const path = tagAttrs(content, 'path')
    expect(path.stroke).toBeUndefined()
    expect(path['stroke-width']).toBe('2')
    expect(path['stroke-linecap']).toBe('round')
  })

  it('both (filled shape + stroked check mark): both colours on root, shapes opt out of the other channel', () => {
    const { type, content } = normalize('both-check')
    expect(type).toBe('both')
    expect(rootAttrs(content)).toMatchObject({ fill: '#0000FF', stroke: '#0000FF' })
    expect(tagAttrs(content, 'circle')).toMatchObject({ stroke: 'none' })
    expect(tagAttrs(content, 'circle').fill).toBeUndefined()
    expect(tagAttrs(content, 'path')).toMatchObject({ fill: 'none', 'stroke-width': '2' })
    expect(tagAttrs(content, 'path').stroke).toBeUndefined()
  })

  it('currentColor in fill is treated as a fill colour', () => {
    const { type, content } = normalize('current-color-fill')
    expect(type).toBe('fill')
    expect(rootAttrs(content).fill).toBe('currentColor')
    expect(tagAttrs(content, 'path').fill).toBeUndefined()
  })

  it('currentColor in stroke is treated as a stroke colour', () => {
    const { type, content } = normalize('current-color-stroke')
    expect(type).toBe('stroke')
    expect(rootAttrs(content)).toMatchObject({ fill: 'none', stroke: 'currentColor' })
    expect(tagAttrs(content, 'path').stroke).toBeUndefined()
  })

  it('currentColor in both fill and stroke is "both"', () => {
    const { type, content } = normalize('current-color-both')
    expect(type).toBe('both')
    expect(rootAttrs(content)).toMatchObject({ fill: 'currentColor', stroke: 'currentColor' })
    const rect = tagAttrs(content, 'rect')
    expect(rect.fill).toBeUndefined()
    expect(rect.stroke).toBeUndefined()
  })

  it('fill on a nested <g> is hoisted to root and removed from the group', () => {
    const { type, content } = normalize('nested-group-fill')
    expect(type).toBe('fill')
    expect(rootAttrs(content).fill).toBe('#123456')
    expect(tagAttrs(content, 'g').fill).toBeUndefined()
  })

  it('stroke on a nested <g> is hoisted to root, other group props stay', () => {
    const { type, content } = normalize('nested-group-stroke')
    expect(type).toBe('stroke')
    expect(rootAttrs(content)).toMatchObject({ fill: 'none', stroke: '#123456' })
    expect(tagAttrs(content, 'g').stroke).toBeUndefined()
    expect(tagAttrs(content, 'g')['stroke-width']).toBe('2')
  })

  it('colours in style="fill:...;stroke:..." become root attributes and leave the style', () => {
    const { type, content } = normalize('style-attr')
    expect(type).toBe('both')
    expect(rootAttrs(content)).toMatchObject({ fill: '#123456', stroke: '#654321' })
    expect(tagAttrs(content, 'path').style).toBeUndefined()
    expect(content).not.toMatch(/style=/)
  })

  it('non-colour declarations in style are preserved', () => {
    const { content } = processSvgContent(
      '<svg viewBox="0 0 24 24"><path d="M0 0" style="fill:#123456;opacity:0.5"/></svg>'
    )
    expect(rootAttrs(content).fill).toBe('#123456')
    expect(tagAttrs(content, 'path').style).toBe('opacity:0.5')
  })

  it('colours only on <path> children are hoisted and stripped from every path', () => {
    const { type, content } = normalize('children-only')
    expect(type).toBe('fill')
    expect(rootAttrs(content).fill).toBe('#112233')
    expect(content).not.toMatch(/<path[^>]*fill=/)
  })

  it('fill-opacity and stroke-width are preserved; an element with fill-opacity loses its own fill so the root colour applies', () => {
    const { type, content } = normalize('opacity-width')
    expect(type).toBe('both')
    const circle = tagAttrs(content, 'circle')
    expect(circle['fill-opacity']).toBe('0.4')
    expect(circle.fill).toBeUndefined()
    expect(tagAttrs(content, 'path')['stroke-width']).toBe('3')
    expect(tagAttrs(content, 'path')['stroke-linejoin']).toBe('round')
  })

  it('gradient fill (url(#g)) stays on the element, is not hoisted to root, and the gradient definition is untouched', () => {
    const { type, content } = normalize('gradient-fill')
    expect(type).toBe('fill')
    expect(rootAttrs(content).fill).toBeUndefined()
    expect(tagAttrs(content, 'path').fill).toBe('url(#g)')
    expect(content).toContain('<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF0000"/><stop offset="1" stop-color="#0000FF"/></linearGradient>')
  })

  it('gradient stroke on a fill="none" icon is still detected as stroke and stays on the element', () => {
    const { type, content } = normalize('gradient-stroke')
    expect(type).toBe('stroke')
    expect(rootAttrs(content)).toMatchObject({ fill: 'none' })
    expect(rootAttrs(content).stroke).toBeUndefined()
    expect(tagAttrs(content, 'path').stroke).toBe('url(#g)')
  })

  it('gradient fill next to a solid stroke is "both": stroke hoisted, gradient kept on its shape', () => {
    const { type, content } = normalize('gradient-fill-solid-stroke')
    expect(type).toBe('both')
    expect(rootAttrs(content).stroke).toBe('#333333')
    expect(rootAttrs(content).fill).toBeUndefined()
    expect(tagAttrs(content, 'rect').fill).toBe('url(#g)')
    expect(tagAttrs(content, 'rect').stroke).toBe('none')
    expect(tagAttrs(content, 'path').fill).toBe('none')
  })

  it('colours inside <defs> (mask, clipPath) are ignored when detecting the icon colour and are never stripped', () => {
    const { type, content } = normalize('mask-clip')
    expect(type).toBe('fill')
    expect(rootAttrs(content).fill).toBe('#445566')
    expect(tagAttrs(content, 'path').fill).toBeUndefined()
    expect(tagAttrs(content, 'path')['clip-path']).toBe('url(#c)')
    expect(tagAttrs(content, 'path').mask).toBe('url(#m)')
    expect(tagAttrs(content, 'rect', 1).fill).toBe('#FFFFFF')
    expect(content).toContain('<clipPath id="c">')
  })

  it('multi-colour icon: the first fill becomes the tintable root fill, other colours stay fixed on their shapes', () => {
    const { type, content } = normalize('multi-colour')
    expect(type).toBe('fill')
    expect(rootAttrs(content).fill).toBe('#FF0000')
    expect(tagAttrs(content, 'path', 0).fill).toBeUndefined()
    expect(tagAttrs(content, 'path', 1).fill).toBe('#00FF00')
  })

  it('root fill="none" with stroked children is stroke-only and keeps fill="none"', () => {
    const { type, content } = normalize('root-none-stroked-children')
    expect(type).toBe('stroke')
    expect(rootAttrs(content)).toMatchObject({ fill: 'none', stroke: '#778899' })
    expect(content).not.toMatch(/<path[^>]*stroke=/)
  })

  it('root fill and stroke already set: type both and nothing changes', () => {
    const input = load('root-fill-stroke')
    const { type, modified, content } = processSvgContent(input)
    expect(type).toBe('both')
    expect(modified).toBe(false)
    expect(content).toBe(input)
  })

  it('filters are kept when nothing else needs to change', () => {
    const input = load('filter-root-fill')
    const { content, modified } = processSvgContent(input)
    expect(modified).toBe(false)
    expect(content).toBe(input)
    expect(content).toMatch(/<filter/i)
  })

  it('a "$&" sequence in the svg tag is copied verbatim', () => {
    const { content } = processSvgContent(
      '<svg viewBox="0 0 24 24" data-x="$&"><path d="M0 0" fill="#123"/></svg>'
    )
    expect(content).toBe('<svg viewBox="0 0 24 24" data-x="$&" fill="#123"><path d="M0 0"/></svg>')
  })

  it('single-quoted attributes are understood', () => {
    const { type, content } = processSvgContent("<svg viewBox='0 0 24 24'><path d='M0 0' fill='#abc'/></svg>")
    expect(type).toBe('fill')
    expect(rootAttrs(content).fill).toBe('#abc')
  })

  it('an icon without any colour defaults to fill and is untouched', () => {
    const input = '<svg viewBox="0 0 24 24"><path d="M0 0"/></svg>'
    const { type, modified, content } = processSvgContent(input)
    expect(type).toBe('fill')
    expect(modified).toBe(false)
    expect(content).toBe(input)
  })

  it('different fill and stroke colours are both kept on root as "both"', () => {
    const { type, content } = processSvgContent(
      '<svg viewBox="0 0 24 24"><path d="M0 0" fill="#f00" stroke="#00f"/></svg>'
    )
    expect(type).toBe('both')
    expect(rootAttrs(content)).toMatchObject({ fill: '#f00', stroke: '#00f' })
  })

  it('fill="transparent" is not a colour: stroked shape is stroke-only', () => {
    const { type } = processSvgContent(
      '<svg viewBox="0 0 24 24"><path d="M0 0" fill="transparent" stroke="#abc"/></svg>'
    )
    expect(type).toBe('stroke')
  })
})
