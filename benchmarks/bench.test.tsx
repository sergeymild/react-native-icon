import React from 'react'
import {View} from 'react-native'
import TestRenderer, {act} from 'react-test-renderer'
import {IconView} from '../src/IconView'

const ICON_VIEWS = 500
const WARMUPS = 2
const RUNS = 7

const rows: string[][] = []

function stats(samples: number[]): [number, number, number] {
  const sorted = [...samples].sort((a, b) => a - b)
  return [
    sorted[0] as number,
    sorted[Math.floor(sorted.length / 2)] as number,
    sorted[sorted.length - 1] as number
  ]
}

function measure(name: string, fn: () => void, setup?: () => void) {
  const samples: number[] = []
  for (let i = 0; i < WARMUPS + RUNS; i++) {
    setup?.()
    const start = process.hrtime.bigint()
    fn()
    const ms = Number(process.hrtime.bigint() - start) / 1e6
    if (i >= WARMUPS) samples.push(ms)
  }
  const [min, med, max] = stats(samples)
  rows.push([name, min.toFixed(2), med.toFixed(2), max.toFixed(2)])
}

function countNodes(node: any): number {
  if (!node || typeof node === 'string') return 0
  const children: any[] = node.children ?? []
  return 1 + children.reduce((sum, c) => sum + countNodes(c), 0)
}

function tree(names: string[], color: string) {
  return (
    <View>
      {Array.from({length: ICON_VIEWS}, (_, i) => (
        <IconView
          key={i}
          icon={names[i % names.length] as any}
          size={24}
          color={color}
        />
      ))}
    </View>
  )
}

function names(): string[] {
  const mod = require(process.env.BENCH_APPICON as string)
  return Object.keys(mod.ICON_META)
}

function evalModule(file: string) {
  const rn = jest.requireActual('react-native')
  const react = jest.requireActual('react')
  jest.resetModules()
  jest.doMock('react-native', () => rn)
  jest.doMock('react', () => react)
  require(file)
}

function print(title: string, header: string[], body: string[][]) {
  const all = [header, ...body]
  const widths = header.map((_, c) => Math.max(...all.map((r) => (r[c] as string).length)))
  const line = (r: string[]) =>
    r.map((cell, c) => (c === 0 ? cell.padEnd(widths[c] as number) : cell.padStart(widths[c] as number))).join('  ')
  const out = [title, line(header), widths.map((w) => '-'.repeat(w)).join('  '), ...body.map(line), '']
  process.stdout.write(out.join('\n') + '\n')
}

describe('bench', () => {
  it('renders', () => {
    const list = names()
    const meta = require(process.env.BENCH_APPICON as string).ICON_META
    const svgName = list.find((n) => meta[n].kind === 'svg') as string
    const pngName = list.find((n) => meta[n].kind === 'image') as string

    let renderer: TestRenderer.ReactTestRenderer
    const unmount = () => act(() => renderer?.unmount())

    measure(
      `mount ${ICON_VIEWS} IconView`,
      () => act(() => {
        renderer = TestRenderer.create(tree(list, '#ff0000'))
      }),
      unmount
    )
    unmount()

    act(() => {
      renderer = TestRenderer.create(tree(list, '#ff0000'))
    })
    measure(`re-render ${ICON_VIEWS}, same props`, () =>
      act(() => renderer.update(tree(list, '#ff0000')))
    )
    let flip = false
    measure(`re-render ${ICON_VIEWS}, color changed`, () =>
      act(() => renderer.update(tree(list, (flip = !flip) ? '#00ff00' : '#0000ff')))
    )
    unmount()

    print('Render (ms)', ['case', 'min', 'median', 'max'], rows)

    const nodes = [svgName, pngName].map((name) => {
      let r: TestRenderer.ReactTestRenderer
      act(() => {
        r = TestRenderer.create(<IconView icon={name as any} size={24} color="#f00" />)
      })
      const count = countNodes(r!.toJSON())
      act(() => r.unmount())
      return [name, String(count)]
    })
    print('Host nodes per icon', ['icon', 'nodes'], nodes)
  })

  it('module evaluation', () => {
    rows.length = 0
    const targets: [string, string][] = [
      [`AppIcon eval, synthetic ${process.env.BENCH_SYNTH_COUNT} icons`, process.env.BENCH_APPICON as string]
    ]
    if (process.env.BENCH_REAL_APPICON) {
      targets.push([
        `AppIcon eval, real set ${process.env.BENCH_REAL_COUNT} icons`,
        process.env.BENCH_REAL_APPICON
      ])
    }
    for (const [name, file] of targets) measure(name, () => evalModule(file))
    print('Module evaluation (ms, cold registry, react/react-native shared)', ['case', 'min', 'median', 'max'], rows)
    process.stdout.write('Note: .svg imports resolve to svgStub in Jest, so SVG parsing cost is not included.\n')
  })
})
