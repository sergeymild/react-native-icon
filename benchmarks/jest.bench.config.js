const path = require('path')

const root = path.resolve(__dirname, '..')

module.exports = {
  preset: 'react-native',
  rootDir: root,
  roots: [root, process.env.BENCH_TMP],
  modulePaths: [path.join(root, 'node_modules')],
  moduleNameMapper: {
    '\\.svg$': '<rootDir>/src/__tests__/__mocks__/svgStub.tsx',
    '^./types/AppIcon$': process.env.BENCH_APPICON
  },
  testMatch: ['<rootDir>/benchmarks/bench.test.tsx'],
  transformIgnorePatterns: [
    'node_modules/(?!(@react-native|react-native|@testing-library)/)'
  ]
}
