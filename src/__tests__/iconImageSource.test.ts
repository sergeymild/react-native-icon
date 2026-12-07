import { Image } from 'react-native'

let iconImageSource: (icon: any) => any
let meta: any
let resolve: jest.SpyInstance

beforeEach(() => {
  jest.resetModules()
  const index = require('../index')
  iconImageSource = index.iconImageSource
  meta = index.ICON_META.photo_png
  resolve = jest.spyOn(Image, 'resolveAssetSource').mockReturnValue({
    uri: 'file://photo.png',
    width: 90,
    height: 60,
    scale: 1,
  })
})

afterEach(() => {
  resolve.mockRestore()
})

describe('iconImageSource', () => {
  it('returns uri, size in points and scale', () => {
    meta.scale = 3
    expect(iconImageSource('photo_png')).toEqual({
      uri: 'file://photo.png',
      width: 30,
      height: 20,
      scale: 3,
      __packager_asset: true,
    })
  })

  it('marks the source as a packager asset', () => {
    expect(iconImageSource('photo_png').__packager_asset).toBe(true)
  })

  it('keeps the size when the scale is 1', () => {
    expect(iconImageSource('photo_png')).toMatchObject({
      width: 90,
      height: 60,
      scale: 1,
    })
  })

  it('memoises per name', () => {
    const first = iconImageSource('photo_png')
    expect(iconImageSource('photo_png')).toBe(first)
    expect(resolve).toHaveBeenCalledTimes(1)
  })

  it('returns the raw module source when the asset does not resolve', () => {
    resolve.mockReturnValue(undefined)
    const source = iconImageSource('photo_png')
    expect(source).toBe(resolve.mock.calls[0][0])
    expect(source).toBeTruthy()
  })

  it('returns the raw module source when the asset has no width', () => {
    resolve.mockReturnValue({ uri: 'file://photo.png', height: 60, scale: 1 })
    expect(iconImageSource('photo_png')).toBe(resolve.mock.calls[0][0])
  })

  it('returns the raw module source when the asset has no height', () => {
    resolve.mockReturnValue({ uri: 'file://photo.png', width: 90, scale: 1 })
    expect(iconImageSource('photo_png')).toBe(resolve.mock.calls[0][0])
  })

  it('does not memoise an unresolved asset', () => {
    resolve.mockReturnValueOnce(undefined)
    iconImageSource('photo_png')
    expect(iconImageSource('photo_png')).toMatchObject({
      uri: 'file://photo.png',
    })
  })
})
