import React from 'react'
import { Image, StyleSheet, View } from 'react-native'
import { configure, render } from '@testing-library/react-native'
import { IconView } from '../IconView'
import { ICON_META } from '../index'

configure({ defaultIncludeHiddenElements: true })

const wide: any = 'wide_fill'
const line: any = 'line_stroke'
const box: any = 'box_both'
const twoTone: any = 'two_tone'
const photo: any = 'photo_png'

describe('IconView accessibility and identity', () => {
  it('puts testID on the root host element', () => {
    const { getByTestId } = render(<IconView icon={wide} testID="my-icon" />)
    const node = getByTestId('my-icon')
    expect(node.props.testID).toBe('my-icon')
    expect(node.props.accessibilityLabel).toBeUndefined()
  })

  it('exposes an image with a label when accessibilityLabel is given', () => {
    const { getByTestId } = render(
      <IconView icon={wide} testID="i" accessibilityLabel="Home" />
    )
    expect(getByTestId('i').props).toMatchObject({
      accessible: true,
      accessibilityRole: 'image',
      accessibilityLabel: 'Home',
    })
  })

  it('hides the icon from accessibility without a label', () => {
    const { getByTestId } = render(<IconView icon={wide} testID="i" />)
    expect(getByTestId('i').props).toMatchObject({
      accessible: false,
      importantForAccessibility: 'no-hide-descendants',
      accessibilityElementsHidden: true,
    })
    expect(getByTestId('i').props.accessibilityRole).toBeUndefined()
  })

  it('treats an empty label as decorative', () => {
    const { getByTestId } = render(
      <IconView icon={wide} testID="i" accessibilityLabel="" />
    )
    expect(getByTestId('i').props.accessible).toBe(false)
  })

  it('passes nativeID to the root', () => {
    const { getByTestId } = render(
      <IconView icon={wide} testID="i" nativeID="native-1" />
    )
    expect(getByTestId('i').props.nativeID).toBe('native-1')
  })

  it('keeps pointerEvents none on the root', () => {
    const { getByTestId } = render(<IconView icon={wide} testID="i" />)
    expect(getByTestId('i').props.pointerEvents).toBe('none')
  })

  it('forwards the ref to a host View', () => {
    const ref = React.createRef<View>()
    render(<IconView ref={ref} icon={wide} testID="i" />)
    expect(ref.current).not.toBeNull()
    expect(typeof ref.current?.measure).toBe('function')
    expect((ref.current as any).props.testID).toBe('i')
  })

  it('has a display name', () => {
    expect(IconView.displayName).toBe('IconView')
  })

  it('does not re-render with identical props', () => {
    const tree = render(<IconView icon={wide} testID="i" size={10} />)
    const before = tree.getByTestId('i')
    tree.rerender(<IconView icon={wide} testID="i" size={10} />)
    expect(tree.getByTestId('i')).toBe(before)
  })
})

describe('IconView sizing', () => {
  it('maps size into a square', () => {
    const { getByTestId } = render(<IconView icon={wide} size={40} />)
    expect(getByTestId('svg-stub').props).toMatchObject({ width: 40, height: 40 })
  })

  it('width only keeps the aspect ratio (40x20)', () => {
    const { getByTestId } = render(<IconView icon={wide} width={100} />)
    expect(getByTestId('svg-stub').props).toMatchObject({ width: 100, height: 50 })
  })

  it('height only keeps the aspect ratio (40x20)', () => {
    const { getByTestId } = render(<IconView icon={wide} height={50} />)
    expect(getByTestId('svg-stub').props).toMatchObject({ width: 100, height: 50 })
  })

  it('uses width and height as given', () => {
    const { getByTestId } = render(<IconView icon={wide} width={70} height={30} />)
    expect(getByTestId('svg-stub').props).toMatchObject({ width: 70, height: 30 })
  })

  it('falls back to the intrinsic size, divided by scale', () => {
    const plain = render(<IconView icon={wide} />)
    expect(plain.getByTestId('svg-stub').props).toMatchObject({
      width: 40,
      height: 20,
    })
    const scaled = render(<IconView icon={wide} scale={2} />)
    expect(scaled.getAllByTestId('svg-stub')[0]?.props).toMatchObject({
      width: 20,
      height: 10,
    })
  })

  it('takes width and height from the style', () => {
    const { getByTestId } = render(
      <IconView icon={wide} style={{ width: 50, height: 60 }} />
    )
    expect(getByTestId('svg-stub').props).toMatchObject({ width: 50, height: 60 })
  })

  it('takes width and height from contentStyle', () => {
    const { getByTestId } = render(
      <IconView icon={wide} contentStyle={{ width: 30, height: 10 }} />
    )
    expect(getByTestId('svg-stub').props).toMatchObject({ width: 30, height: 10 })
  })

  it('does not force the intrinsic size over a string style size on an svg', () => {
    const { getByTestId } = render(
      <IconView icon={wide} style={{ width: '50%', height: '50%' }} />
    )
    const props = getByTestId('svg-stub').props
    expect(props.width).toBe('100%')
    expect(props.height).toBe('100%')
    expect(StyleSheet.flatten(props.style)).toEqual({ width: '50%', height: '50%' })
  })

  it('keeps a string style size on a raster icon', () => {
    const { UNSAFE_getByType } = render(
      <IconView
        icon={photo}
        resizeMode="stretch"
        style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
      />
    )
    const image = UNSAFE_getByType(Image)
    expect(StyleSheet.flatten(image.props.style)).toMatchObject({
      width: '100%',
      height: '100%'
    })
    expect(image.props.resizeMode).toBe('stretch')
  })

  it('stretches a raster icon with absoluteFill', () => {
    const { UNSAFE_getByType } = render(
      <IconView icon={photo} resizeMode="stretch" style={StyleSheet.absoluteFill} />
    )
    const flat = StyleSheet.flatten(UNSAFE_getByType(Image).props.style)
    expect(flat.width).toBeUndefined()
    expect(flat.height).toBeUndefined()
    expect(flat).toMatchObject({ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 })
  })

  it('stretches an svg icon with absoluteFill', () => {
    const { getByTestId } = render(<IconView icon={wide} style={StyleSheet.absoluteFill} />)
    const props = getByTestId('svg-stub').props
    expect(props.width).toBe('100%')
    expect(props.height).toBe('100%')
  })

  it('keeps the aspect ratio for a numeric style height when pinned left and right', () => {
    const { getByTestId } = render(
      <IconView
        icon={wide}
        style={{ position: 'absolute', left: 0, right: 0, height: 10 }}
      />
    )
    expect(getByTestId('svg-stub').props).toMatchObject({ width: 20, height: 10 })
  })

  it('keeps the aspect ratio for the height prop when pinned left and right', () => {
    const { getByTestId } = render(
      <IconView
        icon={wide}
        height={20}
        style={{ position: 'absolute', left: 0, right: 0 }}
      />
    )
    expect(getByTestId('svg-stub').props).toMatchObject({ width: 40, height: 20 })
  })

  it('keeps the aspect ratio for the width prop when pinned top and bottom', () => {
    const { getByTestId } = render(
      <IconView
        icon={wide}
        width={10}
        style={{ position: 'absolute', top: 0, bottom: 0 }}
      />
    )
    expect(getByTestId('svg-stub').props).toMatchObject({ width: 10, height: 5 })
  })

  it('treats an undefined style width as no width', () => {
    const { getByTestId } = render(
      <IconView
        icon={wide}
        style={{ position: 'absolute', left: 0, right: 0, width: undefined }}
      />
    )
    expect(getByTestId('svg-stub').props.width).toBe('100%')
  })

  it('stretches the axis with a percent size next to a numeric one', () => {
    const { getByTestId } = render(<IconView icon={wide} style={{ width: '100%', height: 10 }} />)
    expect(getByTestId('svg-stub').props).toMatchObject({ width: '100%', height: 10 })
  })

  it('sizes absolute icons pinned on one side by their intrinsic size', () => {
    const { getByTestId } = render(
      <IconView icon={wide} style={{ position: 'absolute', left: 0, top: 0 }} />
    )
    expect(getByTestId('svg-stub').props).toMatchObject({ width: 40, height: 20 })
  })

  it.each([
    ['right only', { position: 'absolute', right: 0 }],
    ['bottom only', { position: 'absolute', bottom: 0 }],
    ['top only', { position: 'absolute', top: 0 }],
    ['left and bottom', { position: 'absolute', left: 0, bottom: 0 }],
    ['right and top', { position: 'absolute', right: 0, top: 0 }],
  ])('keeps the intrinsic size for an absolute icon pinned %s', (_name, style) => {
    const { getByTestId } = render(<IconView icon={wide} style={style as any} />)
    expect(getByTestId('svg-stub').props).toMatchObject({ width: 40, height: 20 })
  })

  it('does not stretch relative icons with top and bottom set', () => {
    const { getByTestId } = render(<IconView icon={wide} style={{ top: 0, bottom: 0 }} />)
    expect(getByTestId('svg-stub').props).toMatchObject({ width: 40, height: 20 })
  })

  it('lets the height prop win over a stretching style', () => {
    const { getByTestId } = render(
      <IconView icon={wide} height={30} style={StyleSheet.absoluteFill} />
    )
    expect(getByTestId('svg-stub').props.height).toBe(30)
  })

  it.each([
    ['width', { opacity: 0.5, width: '100%' }, { width: '100%' }, 'height'],
    ['height', { opacity: 0.5, height: '100%' }, { height: '100%' }, 'width'],
  ])('fills the wrapper on the %s axis only', (_name, style, expected, other) => {
    const { toJSON } = render(<IconView icon={photo} testID="i" style={style as any} />)
    const inner = StyleSheet.flatten((toJSON() as any).children[0].props.style)
    expect(inner).toMatchObject(expected)
    expect(inner[other]).not.toBe('100%')
  })

  it.each([
    ['relative left and right', { opacity: 0.5, left: 0, right: 0 }],
    ['relative top and bottom', { opacity: 0.5, top: 0, bottom: 0 }],
    ['absolute left only', { opacity: 0.5, position: 'absolute', left: 0 }],
    ['absolute right only', { opacity: 0.5, position: 'absolute', right: 0 }],
    ['absolute top only', { opacity: 0.5, position: 'absolute', top: 0 }],
    ['absolute bottom only', { opacity: 0.5, position: 'absolute', bottom: 0 }],
  ])('sizes a wrapped raster icon by its intrinsic size for %s', (_name, style) => {
    const { toJSON } = render(<IconView icon={photo} testID="i" style={style as any} />)
    const inner = StyleSheet.flatten((toJSON() as any).children[0].props.style)
    expect(inner.width).not.toBe('100%')
    expect(inner.height).not.toBe('100%')
  })

  it.each([
    ['width', { opacity: 0.5, position: 'absolute', left: 0, right: 0 }, 'height'],
    ['height', { opacity: 0.5, position: 'absolute', top: 0, bottom: 0 }, 'width'],
  ])('fills a wrapped raster icon on the %s axis when pinned on both sides', (axis, style, other) => {
    const { toJSON } = render(<IconView icon={photo} testID="i" style={style as any} />)
    const inner = StyleSheet.flatten((toJSON() as any).children[0].props.style)
    expect(inner[axis]).toBe('100%')
    expect(inner[other]).not.toBe('100%')
  })

  it('lets size win over percent and pinned styles', () => {
    const percent = render(<IconView icon={wide} size={12} style={{ width: '50%', height: '50%' }} />)
    expect(percent.getByTestId('svg-stub').props).toMatchObject({ width: 12, height: 12 })
    const pinned = render(<IconView icon={wide} size={12} style={StyleSheet.absoluteFill} />)
    expect(pinned.getByTestId('svg-stub').props).toMatchObject({ width: 12, height: 12 })
  })

  it('lets width and height props win over percent styles', () => {
    const w = render(<IconView icon={wide} width={80} style={{ width: '50%' }} />)
    expect(w.getByTestId('svg-stub').props).toMatchObject({ width: 80, height: 40 })
    const h = render(<IconView icon={wide} height={30} style={{ height: '50%' }} />)
    expect(h.getByTestId('svg-stub').props).toMatchObject({ width: 60, height: 30 })
  })

  it('keeps the width prop on a wrapped icon with a percent style', () => {
    const { toJSON } = render(
      <IconView icon={photo} testID="i" width={30} style={{ opacity: 0.5, width: '50%' }} />
    )
    const inner = StyleSheet.flatten((toJSON() as any).children[0].props.style)
    expect(inner.width).toBe(30)
  })

  it('keeps the size on a wrapped pinned icon', () => {
    const { toJSON } = render(
      <IconView
        icon={photo}
        testID="i"
        size={30}
        style={{ opacity: 0.5, position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
      />
    )
    const inner = StyleSheet.flatten((toJSON() as any).children[0].props.style)
    expect(inner).toMatchObject({ width: 30, height: 30 })
  })

  it('keeps the numeric style size on a wrapped pinned icon', () => {
    const { toJSON } = render(
      <IconView
        icon={photo}
        testID="i"
        style={{ opacity: 0.5, position: 'absolute', left: 0, right: 0, height: 24 }}
      />
    )
    const inner = StyleSheet.flatten((toJSON() as any).children[0].props.style)
    expect(inner.width).not.toBe('100%')
  })

  it('does not stretch pinned sides without position absolute', () => {
    const { getByTestId } = render(
      <IconView icon={wide} style={{ left: 0, right: 0 }} />
    )
    expect(getByTestId('svg-stub').props).toMatchObject({ width: 40, height: 20 })
  })

  it('lets size and width props win over a stretching style', () => {
    const sized = render(<IconView icon={wide} size={12} style={StyleSheet.absoluteFill} />)
    expect(sized.getByTestId('svg-stub').props).toMatchObject({ width: 12, height: 12 })
    const wide80 = render(<IconView icon={wide} width={80} style={StyleSheet.absoluteFill} />)
    expect(wide80.getByTestId('svg-stub').props.width).toBe(80)
  })

  it('lets a wrapped icon fill its wrapper when the style stretches it', () => {
    const { toJSON } = render(
      <IconView icon={photo} testID="i" style={{ opacity: 0.5, width: '100%', height: '100%' }} />
    )
    const root = toJSON() as any
    expect(StyleSheet.flatten(root.props.style)).toMatchObject({ width: '100%', height: '100%' })
    expect(StyleSheet.flatten(root.children[0].props.style)).toMatchObject({
      width: '100%',
      height: '100%'
    })
  })

  it('lets the width prop win over the style width', () => {
    const { getByTestId } = render(
      <IconView icon={wide} width={80} style={{ width: 50 }} />
    )
    expect(getByTestId('svg-stub').props).toMatchObject({ width: 80, height: 40 })
  })

  it('renders size 0 as 0x0', () => {
    const { getByTestId } = render(<IconView icon={wide} size={0} />)
    expect(getByTestId('svg-stub').props).toMatchObject({ width: 0, height: 0 })
  })

  it('applies the sized style to the root', () => {
    const { getByTestId } = render(
      <IconView icon={wide} testID="i" size={20} style={{ margin: 3 }} />
    )
    expect(StyleSheet.flatten(getByTestId('i').props.style)).toEqual({
      margin: 3,
      width: 20,
      height: 20,
    })
  })
})

describe('IconView container', () => {
  it('wraps the icon in a View with containerStyle', () => {
    const { toJSON, getByTestId } = render(
      <IconView icon={wide} testID="i" containerStyle={{ padding: 8 }} />
    )
    const root = toJSON() as any
    expect(root.type).toBe('View')
    expect(root.props.style).toEqual({ padding: 8 })
    expect(root.props.testID).toBeUndefined()
    expect(getByTestId('i')).toBeTruthy()
  })

  it('has no wrapper without containerStyle', () => {
    const { toJSON } = render(<IconView icon={wide} testID="i" />)
    expect((toJSON() as any).props.testID).toBe('i')
  })
})

describe('IconView single root', () => {
  it('renders one host element for an svg', () => {
    const { toJSON } = render(<IconView icon={wide} testID="i" />)
    const root = toJSON() as any
    expect(root.props.testID).toBe('i')
    expect(root.children).toBeNull()
  })

  it('keeps margin and backgroundColor on the single root', () => {
    const { toJSON } = render(
      <IconView
        icon={wide}
        testID="i"
        size={20}
        style={{ margin: 4, backgroundColor: '#fff' }}
      />
    )
    const root = toJSON() as any
    expect(root.children).toBeNull()
    expect(StyleSheet.flatten(root.props.style)).toEqual({
      margin: 4,
      backgroundColor: '#fff',
      width: 20,
      height: 20,
    })
  })

  it('applies layout-only contentStyle to the single root', () => {
    const { toJSON } = render(
      <IconView icon={wide} testID="i" contentStyle={{ margin: 3 }} />
    )
    const root = toJSON() as any
    expect(root.children).toBeNull()
    expect(StyleSheet.flatten(root.props.style)).toMatchObject({ margin: 3 })
  })

  it('keeps directional margins on the single root', () => {
    const { toJSON } = render(
      <IconView icon={wide} testID="i" size={20} style={{ marginTop: 3, marginHorizontal: 2 }} />
    )
    expect((toJSON() as any).children).toBeNull()
  })

  it.each([
    ['opacity', { opacity: 0.5 }],
    ['transform', { transform: [{ scaleX: -1 }] }],
    ['flex', { flex: 1 }],
    ['elevation', { elevation: 2 }],
  ])('keeps the wrapper and moves %s onto it for an svg', (_name, style) => {
    const { toJSON } = render(
      <IconView icon={wide} testID="i" size={20} style={style as any} />
    )
    const root = toJSON() as any
    expect(root.children).toHaveLength(1)
    expect(root.props.testID).toBe('i')
    expect(StyleSheet.flatten(root.props.style)).toMatchObject(style)
    expect(root.children[0].props.style).toBeUndefined()
  })

  it.each([
    ['opacity', { opacity: 0.5 }],
    ['transform', { transform: [{ scaleX: -1 }] }],
    ['flex', { flex: 1 }],
    ['minHeight', { minHeight: 100 }],
    ['aspectRatio', { aspectRatio: 2 }],
  ])('keeps the wrapper and moves %s onto it for a raster icon', (_name, style) => {
    const { toJSON } = render(
      <IconView icon={photo} testID="i" size={20} style={style as any} />
    )
    const root = toJSON() as any
    expect(root.children).toHaveLength(1)
    expect(root.props.testID).toBe('i')
    expect(StyleSheet.flatten(root.props.style)).toMatchObject(style)
    expect(StyleSheet.flatten(root.children[0].props.style)).toMatchObject({
      width: 20,
      height: 20
    })
    expect(StyleSheet.flatten(root.children[0].props.style)).not.toMatchObject(style)
  })

  it('keeps a single root for a raster icon with only safe style keys', () => {
    const { toJSON } = render(
      <IconView
        icon={photo}
        testID="i"
        size={20}
        style={{ margin: 3, backgroundColor: '#eee', alignSelf: 'center' }}
      />
    )
    const root = toJSON() as any
    expect(root.children).toBeNull()
    expect(StyleSheet.flatten(root.props.style)).toMatchObject({
      margin: 3,
      backgroundColor: '#eee'
    })
  })

  it('keeps a wrapper that insets the icon when style has padding', () => {
    const { toJSON } = render(
      <IconView icon={wide} testID="i" size={20} style={{ padding: 8 }} />
    )
    const root = toJSON() as any
    expect(root.props.testID).toBe('i')
    expect(StyleSheet.flatten(root.props.style)).toMatchObject({ padding: 8 })
    expect(root.children).toHaveLength(1)
  })

  it('keeps the sized wrapper that the ref points to', () => {
    const ref = React.createRef<View>()
    const { toJSON } = render(
      <IconView ref={ref} icon={wide} testID="i" size={20} style={{ margin: 2 }} />
    )
    const root = toJSON() as any
    expect(root.props.testID).toBe('i')
    expect(StyleSheet.flatten(root.props.style)).toEqual({
      margin: 2,
      width: 20,
      height: 20,
    })
    expect(root.children).toHaveLength(1)
  })

  it.each([
    ['borderWidth', { borderWidth: 2 }],
    ['borderRadius with padding', { borderRadius: 4, paddingLeft: 2 }],
    ['borderColor', { borderColor: '#000' }],
    ['borderRadius', { backgroundColor: '#fff', borderRadius: 6 }],
    ['overflow', { overflow: 'hidden' as const }],
  ])('keeps a wrapper for %s', (_name, style) => {
    const { toJSON } = render(<IconView icon={wide} testID="i" style={style} />)
    expect((toJSON() as any).children).toHaveLength(1)
  })

  it('passes no style and does not flatten when none is given', () => {
    const flatten = jest.spyOn(StyleSheet, 'flatten')
    const { getByTestId } = render(<IconView icon={wide} testID="i" size={20} />)
    expect(flatten).not.toHaveBeenCalled()
    expect(getByTestId('i').props.style).toBeUndefined()
    expect(getByTestId('i').props).toMatchObject({ width: 20, height: 20 })
    flatten.mockRestore()
  })

  it('orders style, contentStyle and the resolved size on the single root', () => {
    const { getByTestId } = render(
      <IconView
        icon={wide}
        testID="i"
        size={20}
        style={{ margin: 1, width: 5 }}
        contentStyle={{ margin: 2, zIndex: 3 }}
      />
    )
    expect(StyleSheet.flatten(getByTestId('i').props.style)).toEqual({
      margin: 2,
      width: 20,
      height: 20,
      zIndex: 3,
    })
  })

  it('treats only contentStyle as a style', () => {
    const { getByTestId } = render(
      <IconView icon={wide} testID="i" size={20} contentStyle={{ zIndex: 2 }} />
    )
    expect(StyleSheet.flatten(getByTestId('i').props.style)).toMatchObject({
      zIndex: 2,
    })
  })

  it('renders one host element for a raster icon', () => {
    const { toJSON } = render(
      <IconView
        icon={photo}
        testID="i"
        size={30}
        style={{ backgroundColor: '#eee', margin: 4 }}
      />
    )
    const root = toJSON() as any
    expect(root.type).toBe('Image')
    expect(root.props.testID).toBe('i')
    expect(root.children).toBeNull()
  })
})

describe('IconView colours', () => {
  it('colours the fill of a fill icon', () => {
    const { getByTestId } = render(<IconView icon={wide} color="#111" />)
    const props = getByTestId('svg-stub').props
    expect(props.fill).toBe('#111')
    expect(props.stroke).toBeUndefined()
  })

  it('uses tint when color is absent', () => {
    const { getByTestId } = render(<IconView icon={wide} tint="#222" />)
    expect(getByTestId('svg-stub').props.fill).toBe('#222')
  })

  it('prefers color over tint', () => {
    const { getByTestId } = render(
      <IconView icon={wide} color="#111" tint="#222" />
    )
    expect(getByTestId('svg-stub').props.fill).toBe('#111')
  })

  it('colours the stroke of a stroke icon', () => {
    const { getByTestId } = render(<IconView icon={line} color="#333" />)
    const props = getByTestId('svg-stub').props
    expect(props.stroke).toBe('#333')
    expect(props.fill).toBeUndefined()
  })

  it('applies an explicit stroke to a stroke icon without colour', () => {
    const { getByTestId } = render(<IconView icon={line} stroke="#444" />)
    expect(getByTestId('svg-stub').props.stroke).toBe('#444')
  })

  it('colours fill and stroke of a both icon', () => {
    const { getByTestId } = render(<IconView icon={box} color="#555" />)
    expect(getByTestId('svg-stub').props).toMatchObject({
      fill: '#555',
      stroke: '#555',
    })
  })

  it('keeps an explicit stroke over color on a both icon', () => {
    const { getByTestId } = render(
      <IconView icon={box} color="#555" stroke="#666" />
    )
    expect(getByTestId('svg-stub').props).toMatchObject({
      fill: '#555',
      stroke: '#666',
    })
  })

  it('renders the original of a multi-colour icon without colour', () => {
    const { getByTestId, queryByTestId } = render(<IconView icon={twoTone} />)
    expect(getByTestId('svg-stub')).toBeTruthy()
    expect(queryByTestId('svg-mono-stub')).toBeNull()
  })

  it('renders the mono variant of a multi-colour icon with color and stroke', () => {
    const { getByTestId, queryByTestId } = render(
      <IconView icon={twoTone} color="#777" stroke="#888" />
    )
    expect(queryByTestId('svg-stub')).toBeNull()
    expect(getByTestId('svg-mono-stub').props).toMatchObject({
      fill: '#777',
      stroke: '#888',
    })
  })
})

describe('IconView raster icons', () => {
  describe('stored at a higher density', () => {
    const meta = (ICON_META as any).photo_png
    const original = meta.scale

    beforeEach(() => {
      meta.scale = 3
    })

    afterEach(() => {
      meta.scale = original
    })

    it('renders the pixel size divided by the stored scale', () => {
      const { UNSAFE_getByType } = render(<IconView icon={photo} />)
      const expected = Math.round((meta.width as number) / 3)
      expect(UNSAFE_getByType(Image).props.style[0]).toMatchObject({
        width: expected,
        height: Math.round((meta.height as number) / 3),
      })
    })

    it('lets an explicit scale win', () => {
      const { UNSAFE_getByType } = render(<IconView icon={photo} scale={1} />)
      expect(UNSAFE_getByType(Image).props.style[0]).toMatchObject({
        width: meta.width,
        height: meta.height,
      })
    })

    it('lets size win', () => {
      const { UNSAFE_getByType } = render(<IconView icon={photo} size={10} />)
      expect(UNSAFE_getByType(Image).props.style[0]).toMatchObject({
        width: 10,
        height: 10,
      })
    })
  })

  it('renders an Image sized by size', () => {
    const { UNSAFE_getByType } = render(<IconView icon={photo} size={30} />)
    const image = UNSAFE_getByType(Image)
    expect(image.props.resizeMode).toBe('contain')
    expect(image.props.style[0]).toMatchObject({ width: 30, height: 30 })
  })

  it('applies tintColor from color and resizeMode', () => {
    const { UNSAFE_getByType } = render(
      <IconView icon={photo} size={30} color="#999" resizeMode="cover" />
    )
    const image = UNSAFE_getByType(Image)
    expect(image.props.style[0].tintColor).toBe('#999')
    expect(image.props.resizeMode).toBe('cover')
  })

  it('renders size 0 as 0x0', () => {
    const { UNSAFE_getByType } = render(<IconView icon={photo} size={0} />)
    expect(UNSAFE_getByType(Image).props.style[0]).toMatchObject({
      width: 0,
      height: 0,
    })
  })
})
