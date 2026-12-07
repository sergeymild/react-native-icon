const fs = require('fs')
const nodePath = require('path')
const { processSvgContent, monochromeSvgContent } = require('../svgProcessor')
const { normalizeColor, NAMED } = require('../cssColors')

const FIXTURES = nodePath.join(__dirname, '__fixtures__', 'color')
const load = (name) =>
  fs.readFileSync(nodePath.join(FIXTURES, `${name}.svg`), 'utf-8')
const wrap = (inner, rootAttrs = '') =>
  `<svg viewBox="0 0 24 24"${rootAttrs}>${inner}</svg>`

describe('self-closing protected tags', () => {
  it('does not swallow the shapes after a self-closing gradient', () => {
    expect(processSvgContent(load('self-closing-gradient')).multiColor).toBe(
      true
    )
  })

  it.each(['defs', 'pattern', 'linearGradient'])(
    'treats <%s/> as an empty block',
    (tag) => {
      const { multiColor } = processSvgContent(
        wrap(`<${tag} id="a"/><path fill="#f00"/><path fill="#00f"/>`)
      )
      expect(multiColor).toBe(true)
    }
  )
})

describe('root style attribute', () => {
  it('turns a root style into a stroke icon', () => {
    const { type, content } = processSvgContent(load('root-style-stroke'))
    expect(type).toBe('stroke')
    expect(content.trimEnd()).toBe(
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#000"><path d="M3 12h18" stroke-width="2"/></svg>'
    )
  })

  it('reads a single-quoted style', () => {
    const { type, content } = processSvgContent(
      wrap('<path d="M0 0"/>', " style='fill:none;stroke:#123456'")
    )
    expect(type).toBe('stroke')
    expect(content).toBe(
      wrap('<path d="M0 0"/>', ' fill="none" stroke="#123456"')
    )
  })

  it('reads a single-quoted style on a child and keeps the other declarations', () => {
    const { content } = processSvgContent(
      wrap('<path d="M0 0" style=\'fill:#123456;opacity:0.5\'/>')
    )
    expect(content).toBe(
      wrap('<path d="M0 0" style=\'opacity:0.5\'/>', ' fill="#123456"')
    )
  })

  it('keeps url(data:...;base64,...) in a style declaration whole', () => {
    const { content } = processSvgContent(
      wrap(
        '<path d="M0 0" style="background:url(data:image/png;base64,AAA);fill:#f00"/>'
      )
    )
    expect(content).toContain('style="background:url(data:image/png;base64,AAA)"')
    expect(content).toContain('fill="#f00"')
  })

  it('keeps a nested parenthesis with semicolons in a declaration whole', () => {
    const { content } = processSvgContent(
      wrap('<path d="M0 0" style="background:url(data:a(b);c);fill:#f00"/>')
    )
    expect(content).toContain('style="background:url(data:a(b);c)"')
    expect(content).toContain('fill="#f00"')
  })

  it('splits declarations after a stray closing parenthesis', () => {
    const { content } = processSvgContent(
      wrap('<path d="M0 0" style="width:1);fill:#f00"/>')
    )
    expect(content).toContain('fill="#f00"')
  })

  it('does not throw on a style property name with regex characters', () => {
    expect(() =>
      processSvgContent(wrap('<path d="M0 0" style="(a:1;fill:#f00"/>'))
    ).not.toThrow()
  })
})

describe('colour of an element under a group with its own colour', () => {
  it('keeps the child colour when an ancestor group sets another fill', () => {
    const { content } = processSvgContent(load('group-own-fill'))
    expect(content.trimEnd()).toBe(
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="#000"><path d="M0 0h10v10H0z"/><g fill="#f00"><path d="M12 12h10v10H12z" fill="#000"/></g></svg>'
    )
  })

  it('keeps the child stroke when an ancestor group sets another stroke', () => {
    const { content } = processSvgContent(
      wrap(
        '<path d="M0 0" stroke="#000"/><g stroke="#f00"><path d="M1 1" stroke="#000"/></g>',
        ' fill="none"'
      )
    )
    expect(content).toBe(
      wrap(
        '<path d="M0 0"/><g stroke="#f00"><path d="M1 1" stroke="#000"/></g>',
        ' fill="none" stroke="#000"'
      )
    )
  })

  it('still strips the colour under a group that has the same colour', () => {
    const { content } = processSvgContent(
      wrap('<g fill="#000"><path d="M0 0" fill="#000"/></g>')
    )
    expect(content).toBe(wrap('<g><path d="M0 0"/></g>', ' fill="#000"'))
  })

  it('still strips the colour under a group without a colour', () => {
    const { content } = processSvgContent(
      wrap('<g opacity="0.5"><path d="M0 0" fill="#000"/></g>')
    )
    expect(content).toBe(
      wrap('<g opacity="0.5"><path d="M0 0"/></g>', ' fill="#000"')
    )
  })

  it('treats the group colour as ended after its closing tag', () => {
    const { content } = processSvgContent(
      wrap(
        '<path d="M0 0" fill="#000"/><g fill="#f00"><path d="M1 1"/></g><path d="M2 2" fill="#000"/>'
      )
    )
    expect(content).toBe(
      wrap(
        '<path d="M0 0"/><g fill="#f00"><path d="M1 1"/></g><path d="M2 2"/>',
        ' fill="#000"'
      )
    )
  })

  it('ignores a self-closing tag when tracking ancestors', () => {
    const { content } = processSvgContent(
      wrap(
        '<path d="M0 0" fill="#f00"/><path d="M1 1" fill="#f00"/><g><path d="M2 2" fill="#f00"/></g>'
      )
    )
    expect(content).toBe(
      wrap('<path d="M0 0"/><path d="M1 1"/><g><path d="M2 2"/></g>', ' fill="#f00"')
    )
  })
})

describe('attribute names in other cases', () => {
  it('matches uppercase FILL and STROKE on the main colours', () => {
    const { content } = processSvgContent(
      wrap(
        '<path d="M0" fill="#000"/><path d="M1" stroke="#f00"/><path d="M2" STROKE="#f00"/><path d="M3" FILL="#000"/>'
      )
    )
    expect(content).toBe(
      wrap(
        '<path d="M0" stroke="none"/><path d="M1" fill="none"/><path d="M2" fill="none"/><path d="M3" stroke="none"/>',
        ' fill="#000" stroke="#f00"'
      )
    )
  })

  it('does not treat a comment as an open group', () => {
    const { content } = processSvgContent(
      wrap('<!-- fill = x --><path d="M0 0" fill="#000"/>')
    )
    expect(content).toBe(
      wrap('<!-- fill = x --><path d="M0 0"/>', ' fill="#000"')
    )
  })
})

describe('colour spellings', () => {
  it.each([
    ['#FFF', '#ffffff'],
    ['white', '#ffffff'],
    ['WHITE', '#ffffff'],
    ['#FfFfFf', '#ffffff'],
    ['rgb(255, 255, 255)', '#ffffff'],
    ['rgb( 255 , 255 , 255 )', '#ffffff'],
    ['RGB(255,255,255)', '#ffffff'],
    ['rgba(255, 255, 255, 1)', '#ffffff'],
    ['rgba(255,0,0,0.5)', '#ff000080'],
    ['#f008', '#ff000088'],
    ['#ff0000ff', '#ff0000'],
    ['#f00f', '#ff0000'],
    ['rebeccapurple', '#663399'],
    ['grey', '#808080'],
    ['gray', '#808080'],
    ['  Red ', '#ff0000'],
    ['rgb(1, 2, 3', 'rgb(1,2,3'],
    ['foo bar', 'foobar'],
    ['rgba(255, 0, 0, 0.5 )', '#ff000080'],
    ['xrgb(1, 2, 3)', 'xrgb(1,2,3)'],
    ['rgb(1, 2, 3)x', 'rgb(1,2,3)x'],
    ['x#abc', 'x#abc'],
    ['#abcg', '#abcg'],
    ['#f', '#f'],
    ['#fffff', '#fffff'],
  ])('normalizes %s', (input, expected) => {
    expect(normalizeColor(input)).toBe(expected)
  })

  it('knows all 148 named colours', () => {
    expect(Object.keys(NAMED)).toHaveLength(148)
  })

  it('has a six digit hex value for every named colour', () => {
    for (const value of Object.values(NAMED)) {
      expect(value).toMatch(/^#[0-9a-f]{6}$/)
    }
  })

  it('does not take object prototype keys for colour names', () => {
    expect(normalizeColor('constructor')).toBe('constructor')
  })

  it('clamps rgb channels above 255', () => {
    expect(normalizeColor('rgb(300, 0, 0)')).toBe('#ff0000')
  })

  it('counts different spellings of one colour once', () => {
    const { multiColor } = processSvgContent(
      wrap(
        '<path fill="#FFF"/><path fill="#ffffff"/><path fill="white"/><path fill="rgb(255, 255, 255)"/>'
      )
    )
    expect(multiColor).toBe(false)
  })

  it('still counts distinct colours', () => {
    const { multiColor } = processSvgContent(
      wrap('<path fill="#FFF"/><path fill="#fffffe"/>')
    )
    expect(multiColor).toBe(true)
  })

  it('does not write a mono variant difference for same-colour spellings', () => {
    const { content } = monochromeSvgContent(
      wrap('<path fill="#FFF"/><path fill="white"/>')
    )
    expect(content).toBe(wrap('<path/><path/>', ' fill="#FFF"'))
  })
})

describe('svgProcessor source', () => {
  it('has no comments', () => {
    const source = fs.readFileSync(
      nodePath.join(__dirname, '..', 'svgProcessor.js'),
      'utf-8'
    )
    expect(source).not.toMatch(/^\s*\/\//m)
    expect(source).not.toMatch(/\/\*/)
  })
})

describe('fill none group and inherit', () => {
  it('moves fill none onto a pattern whose shapes inherit, releases the group and recolours', () => {
    const { content, type, multiColor } = processSvgContent(
      wrap(
        '<g fill="none"><pattern id="p"><rect width="2" height="2"/></pattern><g fill="#000"><path d="M0 0"/></g></g><rect width="4" height="4" fill="url(#p)"/>'
      )
    )
    expect(type).toBe('fill')
    expect(multiColor).toBe(false)
    expect(content).toMatch(/<svg[^>]*fill="#000"/)
    expect(content).toContain('<pattern id="p" fill="none"><rect width="2" height="2"/></pattern>')
    expect(content).not.toContain('<g fill="none"')
    expect(content).not.toContain('<path d="M0 0" fill=')
    expect(content).not.toContain('<g fill="#000"')
  })

  it('moves fill none onto a pattern inside defs and onto a mask whose shapes inherit', () => {
    const { content } = processSvgContent(
      wrap(
        '<g fill="none"><defs><pattern id="p"><rect width="2"/></pattern></defs><mask id="m"><use xlink:href="#a"/></mask><path d="M0" fill="#000"/></g>'
      )
    )
    expect(content).toContain('<pattern id="p" fill="none"><rect width="2"/></pattern>')
    expect(content).toContain('<mask id="m" fill="none"><use xlink:href="#a"/></mask>')
    expect(content).not.toContain('<g fill="none"')
    expect(content).toMatch(/<svg[^>]*fill="#000"/)
  })

  it('leaves a pattern alone when its shapes set their own fill', () => {
    const { content } = processSvgContent(
      wrap(
        '<g fill="none"><pattern id="p"><rect width="2" fill="red"/></pattern><path d="M0" fill="#000"/></g>'
      )
    )
    expect(content).toContain('<pattern id="p"><rect width="2" fill="red"/></pattern>')
    expect(content).not.toContain('<g fill="none"')
  })

  it('shields a pattern whose shapes sit under a fill inherit group', () => {
    const { content } = processSvgContent(
      wrap(
        '<g fill="none"><pattern id="p"><g fill="inherit"><rect width="2"/></g></pattern><path d="M0" fill="#000"/></g>'
      )
    )
    expect(content).toContain('<pattern id="p" fill="none">')
  })

  it('leaves a pattern alone when a group inside it sets the fill', () => {
    const { content } = processSvgContent(
      wrap(
        '<g fill="none"><pattern id="p"><g fill="red"><rect width="2"/></g></pattern><path d="M0" fill="#000"/></g>'
      )
    )
    expect(content).toContain('<pattern id="p"><g fill="red"><rect width="2"/></g></pattern>')
  })

  it('leaves a pattern alone when its none group stays because a sibling shape uses it', () => {
    const { content } = processSvgContent(
      wrap(
        '<g fill="none"><pattern id="p"><rect width="2"/></pattern><g fill="#000"><path d="M0"/></g><rect width="1"/></g>'
      )
    )
    expect(content).toContain('<g fill="none"><pattern id="p"><rect width="2"/></pattern>')
  })

  it('leaves a pattern alone when a coloured group between it and the none group sets the fill', () => {
    const { content } = processSvgContent(
      wrap(
        '<g fill="none"><g fill="#abc"><pattern id="p"><rect width="2"/></pattern></g><g fill="#000"><path d="M0"/></g></g>'
      )
    )
    expect(content).toContain('<pattern id="p"><rect width="2"/></pattern>')
  })

  it('releases the none group of a Sketch export with a mask and recolours', () => {
    const { content, type, multiColor } = processSvgContent(
      '<svg viewBox="0 0 24 24" xmlns:xlink="http://www.w3.org/1999/xlink"><defs><path d="M1 1h4v4z" id="path-1"></path></defs><g id="Page-1" stroke="none" fill="none"><g id="icon"><mask id="mask-2" fill="white"><use xlink:href="#path-1"></use></mask><use fill="#000000" xlink:href="#path-1"></use></g></g></svg>'
    )
    expect(type).toBe('fill')
    expect(multiColor).toBe(false)
    expect(content).toMatch(/<svg[^>]*fill="#000000"/)
    expect(content).toContain('<mask id="mask-2" fill="white">')
    expect(content).not.toContain('fill="none"')
    expect(content).not.toMatch(/<use[^>]*fill=/)
  })

  it('releases the none group around a clipPath and recolours', () => {
    const { content, multiColor } = processSvgContent(
      wrap(
        '<g fill="none"><clipPath id="c"><rect width="2" height="2"/></clipPath><g fill="#222" clip-path="url(#c)"><path d="M0"/></g></g>'
      )
    )
    expect(multiColor).toBe(false)
    expect(content).toMatch(/<svg[^>]*fill="#222"/)
    expect(content).not.toContain('fill="none"')
    expect(content).not.toContain('<g fill="#222"')
    expect(content).toContain('<clipPath id="c"><rect width="2" height="2"/></clipPath>')
  })

  it('releases the none group around a gradient in defs and recolours', () => {
    const { content, multiColor } = processSvgContent(
      wrap(
        '<g fill="none"><defs><linearGradient id="g"><stop offset="0"/></linearGradient></defs><g fill="#000"><path d="M0"/></g></g>'
      )
    )
    expect(multiColor).toBe(false)
    expect(content).toMatch(/<svg[^>]*fill="#000"/)
    expect(content).not.toContain('fill="none"')
    expect(content).toContain('<linearGradient id="g">')
  })

  it('releases a stroke none group around a pattern with its own stroke', () => {
    const { content, type } = processSvgContent(
      wrap(
        '<g stroke="none"><pattern id="p"><rect width="2" stroke="#000"/></pattern><path d="M0" stroke="#000" fill="none"/></g>'
      )
    )
    expect(type).toBe('stroke')
    expect(content).toMatch(/<svg[^>]*stroke="#000"/)
    expect(content).not.toContain('<g stroke="none"')
  })

  it('still drops a none group without protected blocks', () => {
    const { content } = processSvgContent(
      wrap('<g fill="none"><g fill="#000"><path d="M0 0"/></g></g>')
    )
    expect(content).not.toContain('fill="none"')
  })

  it('does not hoist fill inherit to the root', () => {
    const { content } = processSvgContent(
      wrap('<path d="M0 0" fill="inherit"/>')
    )
    expect(content).not.toMatch(/<svg[^>]*fill="inherit"/)
  })

  it.each(['fill', 'stroke'])('does not count %s inherit as a colour', (name) => {
    const { multiColor } = processSvgContent(
      wrap(`<path d="M0" ${name}="#f00"/><path d="M1" ${name}="inherit"/>`)
    )
    expect(multiColor).toBe(false)
  })

  it('does not let a fill inherit group block stripping of the icon colour', () => {
    const { content, multiColor } = processSvgContent(
      wrap('<g fill="inherit"><path d="M0" fill="#000"/></g><path d="M1" fill="#000"/>')
    )
    expect(multiColor).toBe(false)
    expect(content).toMatch(/<svg[^>]*fill="#000"/)
    expect(content).not.toMatch(/<path[^>]*fill="#000"/)
  })

  it.each(['fill', 'stroke'])('treats a root %s inherit as absent', (name) => {
    const other = name === 'fill' ? 'stroke' : 'fill'
    const { content, multiColor } = processSvgContent(
      wrap(`<path d="M0" ${name}="#f00" ${other}="none"/>`, ` ${name}="inherit"`)
    )
    expect(multiColor).toBe(false)
    expect(content).not.toContain('inherit')
    expect(content).toMatch(new RegExp(`<svg[^>]*${name}="#f00"`))
    expect(content).not.toMatch(new RegExp(`<path[^>]*${name}="#f00"`))
  })

  it('treats an inherit group as absent so the none group above it stays in use', () => {
    const { content } = processSvgContent(
      wrap('<g fill="none"><g fill="inherit"><path d="M0"/></g><g fill="#000"><path d="M1"/></g></g>')
    )
    expect(content).toContain('<g fill="none">')
    expect(content).toContain('<g><path d="M0"/></g>')
    expect(content).not.toContain('inherit')
  })

  it('treats a shape with fill inherit as absent so its none group stays in use', () => {
    const { content } = processSvgContent(
      wrap('<g fill="none"><path d="M0" fill="inherit"/><g fill="#000"><path d="M1"/></g></g>')
    )
    expect(content).toContain('<g fill="none">')
    expect(content).not.toContain('inherit')
  })

  it('keeps a nested colour group under an inherit group black by default and recolourable', () => {
    const { content, type, multiColor } = processSvgContent(
      wrap('<g fill="inherit"><g fill="#000"><path d="M0"/></g></g>')
    )
    expect(type).toBe('fill')
    expect(multiColor).toBe(false)
    expect(content).not.toContain('inherit')
    expect(content).toMatch(/<svg[^>]*fill="#000"/)
    expect(content).not.toMatch(/<(g|path)[^>]*fill=/)
  })

  it.each([
    ['fill', '<path d="M0" fill="inherit"/><path d="M1" fill="#f00"/>', '<path d="M0"/><path d="M1" fill="#f00"/>'],
    ['stroke', '<path d="M0" stroke="inherit"/><path d="M1" stroke="#f00"/>', '<path d="M0"/><path d="M1" stroke="#f00"/>'],
    ['single quotes', "<path d=\"M0\" fill='INHERIT'/><path d=\"M1\" fill=\"#f00\"/>", '<path d="M0"/><path d="M1" fill="#f00"/>'],
    ['style', '<path d="M0" style="fill:inherit"/><path d="M1" fill="#f00"/>', '<path d="M0"/><path d="M1" fill="#f00"/>'],
  ])('treats %s inherit exactly like an absent attribute', (_, withInherit, without) => {
    const actual = processSvgContent(wrap(withInherit))
    const expected = processSvgContent(wrap(without))
    expect(actual.content).not.toMatch(/inherit/i)
    expect(actual).toEqual(expected)
  })

  it('strips inherit on an element whose style colour moves to an attribute', () => {
    const withInherit = processSvgContent(
      wrap('<path d="M0" fill="inherit" style="fill:#f00"/><path d="M1" fill="#000"/>')
    )
    const withoutInherit = processSvgContent(
      wrap('<path d="M0" style="fill:#f00"/><path d="M1" fill="#000"/>')
    )
    expect(withInherit.multiColor).toBe(true)
    expect(withInherit.content).toBe(withoutInherit.content)
    const second = processSvgContent(withInherit.content)
    expect(second.content).toBe(withInherit.content)
    expect(second.modified).toBe(false)
  })

  it('treats a fill inherit with surrounding spaces as absent', () => {
    const { content } = processSvgContent(
      wrap('<path d="M0" fill=" inherit "/><path d="M1" fill="#f00"/>')
    )
    expect(content).not.toContain('inherit')
    expect(content).toContain('<path d="M0"/>')
  })

  it('removes fill inherit from a style attribute and drops the empty style', () => {
    const { content } = processSvgContent(wrap('<path fill="#f00" style="fill:inherit"/>'))
    expect(content).not.toContain('inherit')
    expect(content).not.toContain('style=')
    expect(content).toMatch(/<svg[^>]*fill="#f00"/)
    expect(content).toContain('<path/>')
    expect(processSvgContent(content).content).toBe(content)
  })

  it.each(['data-fill', 'fill-opacity'])('leaves %s inherit untouched', (name) => {
    const { content } = processSvgContent(wrap(`<path d="M0" ${name}="inherit"/>`))
    expect(content).toContain(`${name}="inherit"`)
  })

  it('leaves a single fill on a pattern that carried fill inherit', () => {
    const { content } = processSvgContent(
      wrap('<g fill="none"><pattern id="p" fill="inherit"><rect width="2"/></pattern><path d="M0" fill="#000"/></g>')
    )
    expect(content).toContain('<pattern id="p" fill="none"><rect width="2"/></pattern>')
    expect(content).not.toContain('inherit')
  })

  it('shields a pattern under a stroke none group', () => {
    const { content } = processSvgContent(
      wrap('<g stroke="none"><pattern id="p"><rect width="2"/></pattern><path d="M0" stroke="#000"/></g>')
    )
    expect(content).toContain('<pattern id="p" stroke="none"><rect width="2"/></pattern>')
    expect(content).not.toContain('<g stroke="none"')
  })

  it.each([
    '<g fill="inherit"><path d="M0" fill="#000"/></g><path d="M1" fill="#000"/>',
    '<g fill="inherit"><g fill="#000"><path d="M0"/></g></g>',
    '<g fill="none"><pattern id="p" fill="inherit"><rect width="2"/></pattern><path d="M0" fill="#000"/></g>',
    '<g stroke="none"><pattern id="p"><rect width="2"/></pattern><path d="M0" stroke="#000"/></g>',
    '<g fill="none"><g fill="inherit"><path d="M0"/></g><g fill="#000"><path d="M1"/></g></g>',
  ])('is idempotent for %s', (inner) => {
    const first = processSvgContent(wrap(inner)).content
    expect(processSvgContent(first).content).toBe(first)
  })
})

describe('multi-line style attribute', () => {
  it('moves a colour from a multi-line style to an attribute without throwing', () => {
    const input = wrap('<path d="M0" style="fill:#f00;\n opacity:.5"/>')
    expect(() => processSvgContent(input)).not.toThrow()
    const { content } = processSvgContent(input)
    expect(content).toContain('fill="#f00"')
    expect(content).not.toContain('fill:#f00')
    expect(content).toContain('opacity:.5')
  })

  it('is idempotent for a multi-line style with a colour', () => {
    const first = processSvgContent(
      wrap('<path d="M0" style="fill:#f00;\n opacity:.5"/>')
    ).content
    expect(processSvgContent(first).content).toBe(first)
  })

  it('removes a multi-line fill inherit from style and keeps the other declarations', () => {
    const { content } = processSvgContent(
      wrap('<path d="M0" style="opacity:.5;\n fill:inherit"/>')
    )
    expect(content).not.toContain('inherit')
    expect(content).toContain('opacity:.5')
  })
})

describe('style attribute without inherit', () => {
  it('leaves a stop style with a trailing semicolon and the document unmodified', () => {
    const input = wrap(
      '<linearGradient id="g"><stop offset="0" style="stop-color:#000000;stop-opacity:1;"/></linearGradient><path d="M0"/>'
    )
    const { content, modified } = processSvgContent(input)
    expect(content).toContain(
      '<stop offset="0" style="stop-color:#000000;stop-opacity:1;"/>'
    )
    expect(content).toBe(input)
    expect(modified).toBe(false)
  })

  it('keeps neighbouring declarations when removing fill inherit', () => {
    const { content } = processSvgContent(
      wrap('<path d="M0" style="fill:inherit;opacity:.5"/>')
    )
    expect(content).toContain('<path d="M0" style="opacity:.5"/>')
    expect(content).not.toContain('inherit')
  })
})
