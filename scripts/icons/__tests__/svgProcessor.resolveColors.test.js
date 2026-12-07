const { resolveSvgColors } = require('../svgProcessor')

describe('resolveSvgColors', () => {
  const cases = [
    ['fill', {}, { fill: undefined, stroke: undefined }],
    ['fill', { color: '#c' }, { fill: '#c', stroke: undefined }],
    ['fill', { tint: '#t' }, { fill: '#t', stroke: undefined }],
    ['fill', { color: '#c', tint: '#t' }, { fill: '#c', stroke: undefined }],
    ['fill', { color: '#c', stroke: '#s' }, { fill: '#c', stroke: '#s' }],
    ['fill', { stroke: '#s' }, { fill: undefined, stroke: '#s' }],
    ['stroke', {}, { fill: undefined, stroke: undefined }],
    ['stroke', { color: '#c' }, { fill: undefined, stroke: '#c' }],
    ['stroke', { tint: '#t' }, { fill: undefined, stroke: '#t' }],
    ['stroke', { color: '#c', tint: '#t' }, { fill: undefined, stroke: '#c' }],
    ['stroke', { color: '#c', stroke: '#s' }, { fill: undefined, stroke: '#s' }],
    ['stroke', { stroke: '#s' }, { fill: undefined, stroke: '#s' }],
    ['both', {}, { fill: undefined, stroke: undefined }],
    ['both', { color: '#c' }, { fill: '#c', stroke: '#c' }],
    ['both', { tint: '#t' }, { fill: '#t', stroke: '#t' }],
    ['both', { color: '#c', tint: '#t' }, { fill: '#c', stroke: '#c' }],
    ['both', { color: '#c', stroke: '#s' }, { fill: '#c', stroke: '#s' }],
    ['both', { tint: '#t', stroke: '#s' }, { fill: '#t', stroke: '#s' }],
    ['both', { stroke: '#s' }, { fill: undefined, stroke: '#s' }],
  ]

  it.each(cases)('%s with %j resolves to %j', (svgType, props, expected) => {
    expect(resolveSvgColors(svgType, props)).toStrictEqual(expected)
  })

  it('treats an empty colour string as no colour', () => {
    expect(resolveSvgColors('both', { color: '', tint: '#t' })).toStrictEqual({ fill: '#t', stroke: '#t' })
  })

  it('treats an empty stroke string as no override', () => {
    expect(resolveSvgColors('stroke', { color: '#c', stroke: '' })).toStrictEqual({ fill: undefined, stroke: '#c' })
  })

  it('resolves with no props object', () => {
    expect(resolveSvgColors('fill')).toStrictEqual({ fill: undefined, stroke: undefined })
  })

  it('unknown type gets no colour from color/tint', () => {
    expect(resolveSvgColors('other', { color: '#c' })).toStrictEqual({ fill: undefined, stroke: undefined })
  })
})
