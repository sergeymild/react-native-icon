#!/usr/bin/env node
const { main } = require('../scripts/icons/generate')
const pkg = require('../package.json')

const HELP = `typed-icons ${pkg.version}

Usage:
  typed-icons generate <dir> [--output <dir>] [--ignore <glob-or-dir>]... [--image-scale <n>]
  typed-icons --help
  typed-icons --version

Commands:
  generate    Scan <dir> for SVG/PNG/JPG/WebP/GIF files and write the typed AppIcon
              module into react-native-typed-icons (or into --output).`

const [command, ...rest] = process.argv.slice(2)

if (command === 'generate') {
  process.exitCode = main(rest)
} else if (command === '--version' || command === '-v') {
  console.log(pkg.version)
} else if (!command || command === '--help' || command === '-h') {
  console.log(HELP)
} else {
  console.error(`Unknown command: ${command}\n`)
  console.error(HELP)
  process.exitCode = 1
}
