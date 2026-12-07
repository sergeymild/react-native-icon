const { processSvgContent } = require('../svgProcessor')

const wrap = (inner, rootAttrs = '') => `<svg viewBox="0 0 24 24"${rootAttrs}>${inner}</svg>`

describe('protected blocks keep their own paint while the icon colour is hoisted', () => {
  it('fill: a mask child with the same colour as the icon fill keeps its fill', () => {
    const { content } = processSvgContent(
      wrap('<defs><mask id="m"><rect fill="#FFFFFF"/></mask></defs><path d="M0 0" fill="#FFFFFF" mask="url(#m)"/>')
    )
    expect(content).toBe(
      wrap('<defs><mask id="m"><rect fill="#FFFFFF"/></mask></defs><path d="M0 0" mask="url(#m)"/>', ' fill="#FFFFFF"')
    )
  })

  it('stroke: a clipPath child with the same colour as the icon stroke keeps its stroke', () => {
    const { content, type } = processSvgContent(
      wrap('<clipPath id="c"><path d="M1 1" stroke="#123456"/></clipPath><path d="M0 0" stroke="#123456" clip-path="url(#c)"/>')
    )
    expect(type).toBe('stroke')
    expect(content).toBe(
      wrap('<clipPath id="c"><path d="M1 1" stroke="#123456"/></clipPath><path d="M0 0" clip-path="url(#c)"/>', ' stroke="#123456" fill="none"')
    )
  })

  it('both: a pattern child with the icon colours keeps them', () => {
    const { content, type } = processSvgContent(
      wrap('<pattern id="p"><rect fill="#111111" stroke="#222222"/></pattern><path d="M0 0" fill="#111111"/><path d="M1 1" stroke="#222222"/>')
    )
    expect(type).toBe('both')
    expect(content).toContain('<pattern id="p"><rect fill="#111111" stroke="#222222"/></pattern>')
    expect(content).toContain('<path d="M0 0" stroke="none"/><path d="M1 1" fill="none"/>')
  })

  it('a symbol and a radialGradient are not scanned for the icon colour', () => {
    const { content, type } = processSvgContent(
      wrap('<symbol id="s"><path fill="#AAAAAA"/></symbol><radialGradient id="r"><stop stop-color="#BBBBBB"/></radialGradient><path d="M0 0"/>')
    )
    expect(type).toBe('fill')
    expect(content).not.toMatch(/<svg[^>]*fill=/)
    expect(content).toContain('<symbol id="s"><path fill="#AAAAAA"/></symbol>')
  })

  it('two protected blocks in a row are both preserved around the hoisted shape', () => {
    const { content } = processSvgContent(
      wrap('<mask id="a"><rect fill="#fff"/></mask><path fill="#fff"/><mask id="b"><rect fill="#fff"/></mask>')
    )
    expect(content).toBe(
      wrap('<mask id="a"><rect fill="#fff"/></mask><path/><mask id="b"><rect fill="#fff"/></mask>', ' fill="#fff"')
    )
  })
})

describe('style attribute conversion', () => {
  it('tolerates spaces around the property separators and the equals sign', () => {
    const { content, type } = processSvgContent(
      wrap('<path d="M0 0" style = "fill : #f00 ; stroke : #00f"/>')
    )
    expect(type).toBe('both')
    expect(content).toBe(wrap('<path d="M0 0"/>', ' fill="#f00" stroke="#00f"'))
  })

  it.each([
    'fill-opacity',
    'stroke-opacity',
    'stroke-width',
    'stroke-linecap',
    'stroke-linejoin',
    'fill-rule',
  ])('moves %s from style to an attribute', (prop) => {
    const { content, modified } = processSvgContent(
      wrap(`<path d="M0 0" style="${prop}:1"/>`, ' fill="#f00"')
    )
    expect(modified).toBe(true)
    expect(content).toContain(`<path d="M0 0" ${prop}="1"/>`)
  })

  it('keeps unknown declarations in style and drops empty or malformed ones', () => {
    const { content } = processSvgContent(wrap('<path d="M0 0" style="junk;fill:#f00;bar:;opacity:0.5;:x"/>'))
    expect(content).toBe(wrap('<path d="M0 0" style="opacity:0.5"/>', ' fill="#f00"'))
  })

  it('keeps a value containing a colon intact', () => {
    const { content } = processSvgContent(wrap('<path d="M0 0" style="fill:#f00;background:url(a:b)"/>'))
    expect(content).toBe(wrap('<path d="M0 0" style="background:url(a:b)"/>', ' fill="#f00"'))
  })

  it('an existing attribute wins over the same property in style', () => {
    const { content } = processSvgContent(wrap('<path d="M0 0" fill="#00f" style="fill:#f00"/>'))
    expect(content).toBe(wrap('<path d="M0 0" style="fill:#f00"/>', ' fill="#00f"'))
  })

  it('an attribute that only shares a prefix with the property does not block it', () => {
    const { content } = processSvgContent(wrap('<path d="M0 0" fill-rule="evenodd" style="fill:#f00"/>'))
    expect(content).toBe(wrap('<path d="M0 0" fill-rule="evenodd"/>', ' fill="#f00"'))
  })

  it('a style without paint properties is left as is', () => {
    const input = wrap('<path d="M0 0" style="opacity:0.5"/>')
    const { content, modified } = processSvgContent(input)
    expect(modified).toBe(false)
    expect(content).toBe(input)
  })

  it('styles inside protected blocks are not converted', () => {
    const input = wrap('<mask id="m"><rect style="fill:#fff"/></mask><path d="M0 0"/>')
    const { content, modified } = processSvgContent(input)
    expect(modified).toBe(false)
    expect(content).toBe(input)
  })

  it('a style on the root svg is converted to attributes', () => {
    const input = wrap('<path d="M0 0"/>', ' style="fill:#f00"')
    const { content, modified } = processSvgContent(input)
    expect(modified).toBe(true)
    expect(content).toBe(wrap('<path d="M0 0"/>', ' fill="#f00"'))
  })

  it('style conversion alone marks the result as modified', () => {
    const { modified, content } = processSvgContent(wrap('<path d="M0 0" style="stroke-width:2"/>', ' fill="#f00"'))
    expect(modified).toBe(true)
    expect(content).toBe(wrap('<path d="M0 0" stroke-width="2"/>', ' fill="#f00"'))
  })

  it('converts styles on several elements', () => {
    const { content } = processSvgContent(
      wrap('<path d="M0 0" style="fill:#f00"/><circle style="fill:#f00"/>')
    )
    expect(content).toBe(wrap('<path d="M0 0"/><circle/>', ' fill="#f00"'))
  })
})

describe('root handling', () => {
  it('replaces a root fill that is not a colour with the colour found on children', () => {
    const { content, type } = processSvgContent(wrap('<path d="M0 0" fill="#f00"/>', ' fill="transparent"'))
    expect(type).toBe('fill')
    expect(content).toBe(wrap('<path d="M0 0"/>', ' fill="#f00"'))
  })

  it('replaces a root stroke that is not a colour with the colour found on children', () => {
    const { content, type } = processSvgContent(wrap('<path d="M0 0" stroke="#f00"/>', ' fill="none" stroke="transparent"'))
    expect(type).toBe('stroke')
    expect(content).toBe(wrap('<path d="M0 0"/>', ' fill="none" stroke="#f00"'))
  })

  it('removes a root stroke="none" when children bring a stroke colour', () => {
    const { content, type } = processSvgContent(wrap('<path d="M0 0" stroke="#f00" fill="#00f"/>', ' stroke="none"'))
    expect(type).toBe('both')
    expect(content).toBe(wrap('<path d="M0 0"/>', ' fill="#00f" stroke="#f00"'))
  })

  it('a stroked child with fill="none" and no root fill adds fill="none" to the root', () => {
    const { content, type } = processSvgContent(wrap('<path d="M0 0" fill="none" stroke="#000"/>'))
    expect(type).toBe('stroke')
    expect(content).toBe(wrap('<path d="M0 0" fill="none"/>', ' stroke="#000" fill="none"'))
  })

  it('a child fill="none" does not count as a fill colour', () => {
    const { type } = processSvgContent(wrap('<path d="M0 0" fill="none" stroke="#000"/><path d="M1 1" fill="none" stroke="#000"/>'))
    expect(type).toBe('stroke')
  })

  it('a child stroke="none" does not count as a stroke colour', () => {
    const { type, content } = processSvgContent(wrap('<path d="M0 0" fill="#000" stroke="none"/>'))
    expect(type).toBe('fill')
    expect(content).toBe(wrap('<path d="M0 0" stroke="none"/>', ' fill="#000"'))
  })

  it('a child stroke="transparent" does not count as a stroke colour', () => {
    const { type } = processSvgContent(wrap('<path d="M0 0" fill="#000" stroke="transparent"/>'))
    expect(type).toBe('fill')
  })

  it('an empty fill value is not a colour', () => {
    const { type } = processSvgContent(wrap('<path d="M0 0" fill="" stroke="#000"/>'))
    expect(type).toBe('stroke')
  })

  it('an empty stroke value is not a colour', () => {
    const { type } = processSvgContent(wrap('<path d="M0 0" fill="#000" stroke=""/>'))
    expect(type).toBe('fill')
  })

  it('a url(...) fill after a solid fill does not replace the colour', () => {
    const { content } = processSvgContent(wrap('<path d="M0 0" fill="url(#g)"/><path d="M1 1" fill="#f00"/>'))
    expect(content).toBe(wrap('<path d="M0 0" fill="url(#g)"/><path d="M1 1"/>', ' fill="#f00"'))
  })

  it('a url(...) stroke before a solid stroke does not replace the colour', () => {
    const { content } = processSvgContent(wrap('<path d="M0 0" stroke="url(#g)"/><path d="M1 1" stroke="#f00"/>', ' fill="none"'))
    expect(content).toBe(wrap('<path d="M0 0" stroke="url(#g)"/><path d="M1 1"/>', ' fill="none" stroke="#f00"'))
  })

  it('a regex-special colour value on a "both" icon is matched literally', () => {
    const { content } = processSvgContent(
      wrap('<path d="M0 0" fill="rgb(1,2,3)" stroke="hsl(1,2%,3%)"/>')
    )
    expect(content).toBe(wrap('<path d="M0 0"/>', ' fill="rgb(1,2,3)" stroke="hsl(1,2%,3%)"'))
  })
})

describe('cleanup', () => {
  it('collapses whitespace and removes blanks between tags', () => {
    const { content } = processSvgContent(
      '<svg viewBox="0 0 24 24"  >\n  <path   d="M0 0"   fill="#f00"/>\n  <path d="M1 1"/>\n</svg>'
    )
    expect(content).toBe('<svg viewBox="0 0 24 24" fill="#f00"><path d="M0 0" /><path d="M1 1"/></svg>')
  })

  it('removes a defs that only held a filter', () => {
    const { content } = processSvgContent(wrap('<defs><filter id="f"/></defs><path d="M0 0" fill="#f00"/>'))
    expect(content).toBe(wrap('<path d="M0 0"/>', ' fill="#f00"'))
  })

  it('removes an empty self-closing defs, with or without a space', () => {
    expect(processSvgContent(wrap('<defs/><path d="M0 0" fill="#f00"/>')).content).toBe(
      wrap('<path d="M0 0"/>', ' fill="#f00"')
    )
    expect(processSvgContent(wrap('<defs /><path d="M0 0" fill="#f00"/>')).content).toBe(
      wrap('<path d="M0 0"/>', ' fill="#f00"')
    )
  })

  it('removes an empty defs with whitespace inside', () => {
    const { content } = processSvgContent(wrap('<defs> </defs><path d="M0 0" fill="#f00"/>'))
    expect(content).toBe(wrap('<path d="M0 0"/>', ' fill="#f00"'))
  })

  it('keeps a defs that still holds a gradient after the filter is gone', () => {
    const { content } = processSvgContent(
      wrap('<defs><filter id="f"/><linearGradient id="g"/></defs><path d="M0 0" fill="#f00"/>')
    )
    expect(content).toBe(wrap('<defs><linearGradient id="g"/></defs><path d="M0 0"/>', ' fill="#f00"'))
  })

  it('removes the space left before > when the last attribute is stripped', () => {
    const { content } = processSvgContent(wrap('<path d="M0 0" fill="#f00" >'))
    expect(content).toBe(wrap('<path d="M0 0">', ' fill="#f00"'))
  })

  it('removes an empty defs that only holds whitespace when nothing else changes', () => {
    const { content, modified } = processSvgContent(wrap('<defs> </defs><path d="M0 0"/>', ' fill="#f00"'))
    expect(modified).toBe(true)
    expect(content).toBe(wrap('<path d="M0 0"/>', ' fill="#f00"'))
  })
})

describe('more style and root cases', () => {
  it('converts a style that is followed by other attributes', () => {
    const { content } = processSvgContent(wrap('<path style="fill:#f00" d="M0 0"/>'))
    expect(content).toBe(wrap('<path d="M0 0"/>', ' fill="#f00"'))
  })

  it('keeps a one-character declaration name', () => {
    const { content } = processSvgContent(wrap('<path d="M0 0" style="a:1;fill:#f00"/>'))
    expect(content).toBe(wrap('<path d="M0 0" style="a:1"/>', ' fill="#f00"'))
  })

  it('joins several kept declarations with semicolons', () => {
    const { content } = processSvgContent(wrap('<path d="M0 0" style="opacity:0.5;display:block;fill:#f00"/>'))
    expect(content).toBe(wrap('<path d="M0 0" style="opacity:0.5;display:block"/>', ' fill="#f00"'))
  })

  it('an upper-case attribute also blocks the same property in style', () => {
    const { content } = processSvgContent(wrap('<path d="M0 0" FILL="#00f" style="fill:#f00"/>'))
    expect(content).toContain('style="fill:#f00"')
  })

  it('a style with only unknown declarations keeps its original spacing', () => {
    const input = wrap('<path d="M0 0" style="opacity: 0.5"/>', ' fill="#f00"')
    expect(processSvgContent(input).content).toBe(input)
  })

  it('treats an upper-case URL(...) as a reference', () => {
    const { content } = processSvgContent(wrap('<path d="M0 0" fill="URL(#g)"/>'))
    expect(content).toBe(wrap('<path d="M0 0" fill="URL(#g)"/>'))
  })

  it('replaces a root fill written with spaces around the equals sign', () => {
    const { content } = processSvgContent(wrap('<path d="M0 0" fill="#f00"/>', ' fill = "transparent"'))
    expect(content).toBe(wrap('<path d="M0 0"/>', ' fill="#f00"'))
  })

  it('replaces a root stroke written with spaces around the equals sign', () => {
    const { content } = processSvgContent(wrap('<path d="M0 0" stroke="#f00"/>', ' fill="none" stroke = "transparent"'))
    expect(content).toBe(wrap('<path d="M0 0"/>', ' fill="none" stroke="#f00"'))
  })

  it('on a "both" icon with a gradient fill an element with an empty fill is not treated as having the main fill', () => {
    const { content } = processSvgContent(wrap('<rect fill="url(#g)"/><circle fill="" stroke="#333"/>'))
    expect(content).toBe(wrap('<rect fill="url(#g)" stroke="none"/><circle fill=""/>', ' stroke="#333"'))
  })
})

describe('sketch-style nesting and look-alike attributes', () => {
  it('hoists the colour out of a none group so color can recolour it', () => {
    const { content, type } = processSvgContent(
      wrap('<g fill="none"><g fill="#000"><path d="M0 0h4v4z"/></g></g>')
    )
    expect(type).toBe('fill')
    expect(content).toBe(wrap('<g><g><path d="M0 0h4v4z"/></g></g>', ' fill="#000"'))
  })

  it('keeps a none group that a sibling shape still inherits from', () => {
    const { content } = processSvgContent(
      wrap('<g fill="none"><g fill="#000"><path d="M0 0h4v4z"/></g><rect width="1"/></g>')
    )
    expect(content).toContain('<g fill="none">')
  })

  it('keeps a none group that is empty or has no main colour inside', () => {
    const { content } = processSvgContent(
      wrap('<g fill="none"></g><path d="M0 0" fill="#000"/>')
    )
    expect(content).toContain('<g fill="none"></g>')
  })

  it('removes only the none group and keeps another unused group colour', () => {
    const { content } = processSvgContent(
      wrap('<g fill="none"><g fill="#000"><path d="M0 0"/><g fill="#f00"/></g></g>')
    )
    expect(content).toBe(
      wrap('<g><g><path d="M0 0"/><g fill="#f00"/></g></g>', ' fill="#000"')
    )
  })

  it('removes the fill attribute and not a data-fill look-alike', () => {
    const { content } = processSvgContent(
      wrap('<g data-fill="y" fill="none"><g fill="#000"><path d="M0 0"/></g></g>')
    )
    expect(content).toBe(
      wrap('<g data-fill="y"><g><path d="M0 0"/></g></g>', ' fill="#000"')
    )
  })

  it('does not take a root data-stroke for a stroke', () => {
    const { type } = processSvgContent(
      wrap('<path d="M0 0" fill="#000"/>', ' data-stroke="#f00"')
    )
    expect(type).toBe('fill')
  })

  it('hoists the colour out of a none group for a stroke icon', () => {
    const { content, type } = processSvgContent(
      wrap('<g stroke="none"><g stroke="#000"><path d="M0 0h4v4z"/></g></g>', ' fill="none"')
    )
    expect(type).toBe('stroke')
    expect(content).toBe(wrap('<g><g><path d="M0 0h4v4z"/></g></g>', ' fill="none" stroke="#000"'))
  })

  it('does not take data-fill for a fill attribute', () => {
    const { content, type } = processSvgContent(wrap('<path data-fill="#f00" d="M0 0"/>'))
    expect(type).toBe('fill')
    expect(content).toBe(wrap('<path data-fill="#f00" d="M0 0"/>'))
  })

  it('does not take data-fill for the root fill or change it', () => {
    const { content } = processSvgContent(
      wrap('<path d="M0 0" fill="#0f0"/>', ' data-fill="#f00"')
    )
    expect(content).toBe(wrap('<path d="M0 0"/>', ' data-fill="#f00" fill="#0f0"'))
  })

  it('does not take data-stroke for a stroke attribute', () => {
    const { content } = processSvgContent(wrap('<path data-stroke="#f00" d="M0 0"/>'))
    expect(content).toBe(wrap('<path data-stroke="#f00" d="M0 0"/>'))
  })
})
