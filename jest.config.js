const base = {
  preset: 'react-native',
  globalSetup: '<rootDir>/src/__tests__/support/generateIcons.js',
  setupFilesAfterEnv: ['@testing-library/react-native/extend-expect'],
  testMatch: ['**/__tests__/**/*.test.{js,ts,tsx}'],
  rootDir: __dirname,
}

module.exports = {
  projects: [
    {
      ...base,
      displayName: 'unit',
      moduleNameMapper: {
        '/(__mono__|mono)/[^/]*\\.svg$':
          '<rootDir>/scripts/icons/__tests__/__mocks__/svgMonoStub.tsx',
        '\\.svg$': '<rootDir>/src/__tests__/__mocks__/svgStub.tsx',
        '^./types/AppIcon$': '<rootDir>/.build/icon-view/AppIcon.tsx',
      },
      testPathIgnorePatterns: ['/node_modules/', '/realSvg/'],
      transformIgnorePatterns: [
        'node_modules/(?!(@react-native|react-native|@testing-library)/)',
      ],
    },
    {
      ...base,
      displayName: 'real-svg',
      moduleNameMapper: {
        '\\.svg$': '<rootDir>/src/__tests__/realSvg/RealSvg.tsx',
        '^./types/AppIcon$': '<rootDir>/.build/icon-view/AppIcon.tsx',
      },
      testMatch: ['**/__tests__/realSvg/**/*.test.{ts,tsx}'],
      transformIgnorePatterns: [
        'node_modules/(?!(@react-native|react-native|react-native-svg|@testing-library)/)',
      ],
    },
  ],
}
