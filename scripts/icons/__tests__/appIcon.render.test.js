const fs = require('fs')
const path = require('path')
const os = require('os')
const React = require('react')
const TestRenderer = require('react-test-renderer')
const { generate } = require('../combinedGenerator')

const ROOT = path.resolve(__dirname, '../../..')
const FLAG_SVG =
  '<svg width="24" height="24" viewBox="0 0 24 24"><rect width="24" height="8" fill="#FFFFFF"/><rect y="8" width="24" height="8" fill="#0000FF"/></svg>'
const FILL_SVG =
  '<svg width="24" height="24" viewBox="0 0 24 24"><path d="M4 4h16v16H4z" fill="#000000"/></svg>'
const TWO_TONE_SVG =
  '<svg width="16" height="16" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="#FFCC00"/><path d="M4 8l3 3 5-6" fill="none" stroke="#222222"/><rect width="4" height="4" fill="#FF0000"/></svg>'

const projectDir = fs.mkdtempSync(
  path.join(fs.realpathSync(os.tmpdir()), 'icons-render-')
)
const outDir = fs.mkdtempSync(path.join(ROOT, 'src/types/render-'))
let AppIcon

beforeAll(() => {
  fs.writeFileSync(path.join(projectDir, 'flag.svg'), FLAG_SVG)
  fs.writeFileSync(path.join(projectDir, 'plain.svg'), FILL_SVG)
  fs.writeFileSync(path.join(projectDir, 'two_tone.svg'), TWO_TONE_SVG)
  generate({ projectDir, outDir })
  AppIcon = require(path.join(outDir, 'AppIcon.tsx')).default
})

afterAll(() => {
  fs.rmSync(projectDir, { recursive: true, force: true })
  fs.rmSync(outDir, { recursive: true, force: true })
})

function render(props) {
  let renderer
  TestRenderer.act(() => {
    renderer = TestRenderer.create(React.createElement(AppIcon, props))
  })
  const found = (id) =>
    renderer.root.findAllByProps({ testID: id }).map((node) => ({
      props: node.props,
    }))
  const original = found('svg-stub')
  const mono = found('svg-mono-stub')
  renderer.unmount()
  return { original, mono }
}

describe('generated AppIcon', () => {
  it('renders the original of a multi-colour icon when there is no colour', () => {
    const { original, mono } = render({ type: 'flag' })
    expect(mono).toHaveLength(0)
    expect(original.length).toBeGreaterThan(0)
    expect(original[0].props.fill).toBeUndefined()
    expect(original[0].props.stroke).toBeUndefined()
  })

  it('renders the monochrome variant with color', () => {
    const { original, mono } = render({ type: 'flag', color: '#ff0000' })
    expect(original).toHaveLength(0)
    expect(mono[0].props.fill).toBe('#ff0000')
  })

  it('renders the monochrome variant with tint', () => {
    const { original, mono } = render({ type: 'flag', tint: '#00ff00' })
    expect(original).toHaveLength(0)
    expect(mono[0].props.fill).toBe('#00ff00')
  })

  it('tints fill and stroke of a multi-colour icon that has both', () => {
    const { mono } = render({ type: 'two_tone', color: '#123456' })
    expect(mono[0].props).toMatchObject({
      fill: '#123456',
      stroke: '#123456',
    })
  })

  it('keeps an explicit stroke over the colour on the monochrome variant', () => {
    const { mono } = render({
      type: 'two_tone',
      color: '#123456',
      stroke: '#654321',
    })
    expect(mono[0].props).toMatchObject({
      fill: '#123456',
      stroke: '#654321',
    })
  })

  it('renders a single-colour icon from the original even with color', () => {
    const { original, mono } = render({ type: 'plain', color: '#ff0000' })
    expect(mono).toHaveLength(0)
    expect(original[0].props.fill).toBe('#ff0000')
  })

  it('passes size props to the monochrome variant', () => {
    const { mono } = render({ type: 'flag', color: '#fff', width: 10, height: 12 })
    expect(mono[0].props).toMatchObject({ width: 10, height: 12 })
  })

  it('lets a string style size win over the width and height props on an svg', () => {
    const { original } = render({
      type: 'plain',
      width: 10,
      height: 12,
      style: { width: '100%', height: '100%' },
    })
    expect(original[0].props).toMatchObject({ width: '100%', height: '100%' })
  })

  it('fills the parent for an svg stretched by absoluteFill', () => {
    const { original } = render({
      type: 'plain',
      style: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
    })
    expect(original[0].props).toMatchObject({ width: '100%', height: '100%' })
  })

  it('keeps the size props over absolute pinning', () => {
    const { original } = render({
      type: 'plain',
      width: 10,
      style: { position: 'absolute', left: 0, right: 0 },
    })
    expect(original[0].props.width).toBe(10)
  })

  it('keeps numeric width and height props on an svg', () => {
    const { original } = render({
      type: 'plain',
      width: 10,
      height: 12,
      style: { opacity: 1 },
    })
    expect(original[0].props).toMatchObject({ width: 10, height: 12 })
  })
})
