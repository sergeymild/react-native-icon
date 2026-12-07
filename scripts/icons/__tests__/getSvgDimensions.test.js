const { getSvgDimensions } = require('../getSvgDimensions')

describe('getSvgDimensions', () => {
  it('reads dimensions from viewBox', () => {
    expect(
      getSvgDimensions('<svg viewBox="0 0 40 20"><path/></svg>')
    ).toEqual({ width: 40, height: 20 })
  })

  it('prefers viewBox over width/height attributes', () => {
    expect(
      getSvgDimensions('<svg width="24" height="24" viewBox="0 0 48 16"></svg>')
    ).toEqual({ width: 48, height: 16 })
  })

  it('falls back to width/height attributes when no viewBox', () => {
    expect(
      getSvgDimensions('<svg width="32" height="64"></svg>')
    ).toEqual({ width: 32, height: 64 })
  })

  it('strips units (px) from width/height attributes', () => {
    expect(
      getSvgDimensions('<svg width="32px" height="16px"></svg>')
    ).toEqual({ width: 32, height: 16 })
  })

  it('handles decimal viewBox values', () => {
    expect(
      getSvgDimensions('<svg viewBox="0 0 40.5 20.25"></svg>')
    ).toEqual({ width: 40.5, height: 20.25 })
  })

  it('returns null when no dimensions are present', () => {
    expect(getSvgDimensions('<svg><path/></svg>')).toBeNull()
  })

  it('returns null for non-svg / empty input', () => {
    expect(getSvgDimensions('not an svg')).toBeNull()
  })

  it('ignores a viewBox with zero/invalid size and falls back', () => {
    expect(
      getSvgDimensions('<svg width="10" height="20" viewBox="0 0 0 0"></svg>')
    ).toEqual({ width: 10, height: 20 })
  })
})

describe('getSvgDimensions variants', () => {
  it('reads a viewBox separated by commas', () => {
    expect(getSvgDimensions('<svg viewBox="0,0,48,24"></svg>')).toEqual({ width: 48, height: 24 })
  })

  it('reads a viewBox separated by commas and spaces', () => {
    expect(getSvgDimensions('<svg viewBox="0, 0, 48, 24"></svg>')).toEqual({ width: 48, height: 24 })
  })

  it('reads a viewBox with a non-zero origin', () => {
    expect(getSvgDimensions('<svg viewBox="-4 -2 30 20"></svg>')).toEqual({ width: 30, height: 20 })
  })

  it('reads a single-quoted viewBox', () => {
    expect(getSvgDimensions("<svg viewBox='0 0 10 5'></svg>")).toEqual({ width: 10, height: 5 })
  })

  it('reads a viewBox with leading and trailing spaces', () => {
    expect(getSvgDimensions('<svg viewBox="  0 0 12 6  "></svg>')).toEqual({ width: 12, height: 6 })
  })

  it('falls back to width/height when the viewBox has too few numbers', () => {
    expect(getSvgDimensions('<svg width="10" height="20" viewBox="0 0 24"></svg>')).toEqual({ width: 10, height: 20 })
  })

  it('falls back to width/height when the viewBox is not numeric', () => {
    expect(getSvgDimensions('<svg width="10" height="20" viewBox="a b c d"></svg>')).toEqual({ width: 10, height: 20 })
  })

  it('ignores a negative viewBox size', () => {
    expect(getSvgDimensions('<svg viewBox="0 0 -4 4"></svg>')).toBeNull()
  })

  it('reads width/height with em units', () => {
    expect(getSvgDimensions('<svg width="2em" height="1em"></svg>')).toEqual({ width: 2, height: 1 })
  })

  it('reads decimal width/height with units', () => {
    expect(getSvgDimensions('<svg width="24.5px" height=".5px"></svg>')).toEqual({ width: 24.5, height: 0.5 })
  })

  it('returns null for percentage sizes without a viewBox', () => {
    expect(getSvgDimensions('<svg width="100%" height="50%"></svg>')).toBeNull()
  })

  it('returns null when width and height use different units', () => {
    expect(getSvgDimensions('<svg width="2em" height="24px"></svg>')).toBeNull()
  })

  it('returns null when only one of width/height is present', () => {
    expect(getSvgDimensions('<svg width="24"></svg>')).toBeNull()
  })

  it('returns null for zero width/height', () => {
    expect(getSvgDimensions('<svg width="0" height="24"></svg>')).toBeNull()
  })

  it('does not mistake stroke-width for width', () => {
    expect(getSvgDimensions('<svg stroke-width="2" width="24" height="12"></svg>')).toEqual({ width: 24, height: 12 })
  })

  it('does not take width from a data attribute', () => {
    expect(getSvgDimensions('<svg data-height="9" height="12" width="24"></svg>')).toEqual({ width: 24, height: 12 })
  })

  it('returns null for non-string input', () => {
    expect(getSvgDimensions(undefined)).toBeNull()
    expect(getSvgDimensions(42)).toBeNull()
  })

  it('only reads attributes of the root svg tag', () => {
    expect(getSvgDimensions('<svg><svg viewBox="0 0 5 5"></svg></svg>')).toBeNull()
  })

  it('reads an uppercase SVG tag with a mixed-case viewBox attribute', () => {
    expect(getSvgDimensions('<SVG VIEWBOX="0 0 7 3"></SVG>')).toEqual({ width: 7, height: 3 })
  })

  it('reads a viewBox with spaces around the equals sign', () => {
    expect(getSvgDimensions('<svg viewBox = "0 0 8 4"></svg>')).toEqual({ width: 8, height: 4 })
  })

  it('reads uppercase WIDTH and HEIGHT attributes', () => {
    expect(getSvgDimensions('<svg WIDTH="24" HEIGHT="12"></svg>')).toEqual({ width: 24, height: 12 })
  })

  it('reads width/height with spaces around the equals sign and inside the quotes', () => {
    expect(getSvgDimensions('<svg width = " 24 px " height = " 12 px "></svg>')).toEqual({ width: 24, height: 12 })
  })

  it('treats units case-insensitively when comparing width and height', () => {
    expect(getSvgDimensions('<svg width="2EM" height="1em"></svg>')).toEqual({ width: 2, height: 1 })
  })
})

describe('getSvgDimensions units', () => {
  it('treats px and unitless as the same unit', () => {
    expect(
      getSvgDimensions('<svg width="24px" height="24"></svg>')
    ).toEqual({ width: 24, height: 24 })
    expect(
      getSvgDimensions('<svg width="24" height="12px"></svg>')
    ).toEqual({ width: 24, height: 12 })
  })

  it('still refuses mixed real units', () => {
    expect(getSvgDimensions('<svg width="24px" height="2em"></svg>')).toBeNull()
    expect(getSvgDimensions('<svg width="2cm" height="24"></svg>')).toBeNull()
  })
})
