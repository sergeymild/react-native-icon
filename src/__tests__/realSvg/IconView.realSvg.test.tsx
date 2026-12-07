import React from 'react'
import { StyleSheet } from 'react-native'
import { configure, render } from '@testing-library/react-native'
import { IconView } from '../../IconView'
import RealSvg from './RealSvg'

configure({ defaultIncludeHiddenElements: true })

const wide: any = 'wide_fill'

const find = (node: any, type: string): any => {
  if (!node || typeof node !== 'object') return undefined
  if (node.type === type) return node
  for (const child of node.children || []) {
    const hit = find(child, type)
    if (hit) return hit
  }
  return undefined
}

const flat = (node: any) => StyleSheet.flatten(node.props.style) || {}

const draw = (props: any) => {
  const tree = (render(<IconView icon={wide} testID="i" size={20} {...props} />)
    .toJSON() as any)
  return {
    tree,
    svg: find(tree, 'RNSVGSvgView'),
    group: find(tree, 'RNSVGGroup'),
  }
}

describe('IconView with the real react-native-svg', () => {
  it('renders one native view without a wrapper when there is no style', () => {
    const { tree } = draw({})
    expect(tree.type).toBe('RNSVGSvgView')
    expect(tree.props.testID).toBe('i')
  })

  it('renders one native view for layout-only styles', () => {
    const { tree, svg } = draw({
      style: { margin: 4, alignSelf: 'center', position: 'absolute', top: 2 },
    })
    expect(tree.type).toBe('RNSVGSvgView')
    expect(flat(svg)).toMatchObject({
      margin: 4,
      alignSelf: 'center',
      position: 'absolute',
      top: 2,
      width: 20,
      height: 20,
    })
  })

  it('keeps backgroundColor on the single native view', () => {
    const { tree, svg } = draw({ style: { backgroundColor: '#eee' } })
    expect(tree.type).toBe('RNSVGSvgView')
    expect(flat(svg).backgroundColor).toBe('#eee')
  })

  it('applies opacity once, on the wrapper only', () => {
    const { tree, svg, group } = draw({ style: { opacity: 0.5 } })
    expect(tree.type).not.toBe('RNSVGSvgView')
    expect(flat(tree).opacity).toBe(0.5)
    expect(flat(svg).opacity).toBeUndefined()
    expect(group.props.opacity).toBeUndefined()
  })

  it('applies a mirroring transform once, on the wrapper only', () => {
    const { tree, svg, group } = draw({
      style: { transform: [{ scaleX: -1 }] },
    })
    expect(tree.type).not.toBe('RNSVGSvgView')
    expect(flat(tree).transform).toEqual([{ scaleX: -1 }])
    expect(flat(svg).transform).toBeUndefined()
    expect(flat(group).transform).toBeUndefined()
    expect(group.props.matrix).toBeUndefined()
  })

  it('keeps flex on the wrapper instead of losing it to the svg', () => {
    const { tree, svg } = draw({ style: { flex: 1 } })
    expect(tree.type).not.toBe('RNSVGSvgView')
    expect(flat(tree).flex).toBe(1)
    expect(flat(svg).flex).toBe(0)
  })

  it('shows the library premise: a bare Svg repeats opacity on its group', () => {
    const tree = render(<RealSvg style={{ opacity: 0.5 }} />).toJSON() as any
    expect(flat(tree).opacity).toBe(0.5)
    expect(find(tree, 'RNSVGGroup').props.opacity).toBe(0.5)
  })

  it('shows the library premise: a bare Svg applies a transform through its style and its own prop', () => {
    const tree = render(
      <RealSvg style={{ transform: [{ scaleX: -1 }] }} />
    ).toJSON() as any
    expect(flat(tree).transform).toEqual([{ scaleX: -1 }])
    expect(tree.props.transform).toEqual([{ scaleX: -1 }])
  })

  it('fills the container for a percent style on an svg with fixed dimensions', () => {
    const tree = render(
      <IconView icon={wide} testID="i" style={{ width: '100%', height: '100%' }} />
    ).toJSON() as any
    const svg = find(tree, 'RNSVGSvgView')
    expect(flat(svg)).toMatchObject({ width: '100%', height: '100%' })
  })

  it('fills the container for absoluteFill on an svg with fixed dimensions', () => {
    const tree = render(
      <IconView icon={wide} testID="i" style={StyleSheet.absoluteFill} />
    ).toJSON() as any
    const svg = find(tree, 'RNSVGSvgView')
    expect(flat(svg)).toMatchObject({
      position: 'absolute',
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
      width: '100%',
      height: '100%'
    })
  })

  it('keeps the aspect ratio for the height prop with absolute left and right', () => {
    const tree = render(
      <IconView
        icon={wide}
        testID="i"
        height={20}
        style={{ position: 'absolute', left: 0, right: 0 }}
      />
    ).toJSON() as any
    expect(flat(find(tree, 'RNSVGSvgView'))).toMatchObject({ width: 40, height: 20 })
  })

  it('treats an undefined style width as no width', () => {
    const tree = render(
      <IconView
        icon={wide}
        testID="i"
        style={{ position: 'absolute', left: 0, right: 0, width: undefined }}
      />
    ).toJSON() as any
    expect(flat(find(tree, 'RNSVGSvgView')).width).toBe('100%')
  })
})
