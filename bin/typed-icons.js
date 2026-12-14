#!/usr/bin/env node
const { main } = require('../scripts/icons/generate')
const { main: unused } = require('../scripts/icons/unused')
const pkg = require('../package.json')

const HELP = `typed-icons ${pkg.version}

Usage:
  typed-icons generate <dir> [--output <dir>] [--ignore <glob-or-dir>]... [--image-scale <n>]
  typed-icons unused <dir> [--src <path>]... [--ignore <glob-or-dir>]... [--ignore-name <name>]... [--output <dir>] [--delete]
  typed-icons --help
  typed-icons --version

Commands:
  generate    Scan <dir> for SVG/PNG/JPG/WebP/GIF files and write the typed AppIcon
              module into react-native-typed-icons (or into --output).
  unused      List icons in <dir> that no source file under --src (default: src)
              references by name. Exits 1 if any are found; --delete removes them.`

const [command, ...rest] = process.argv.slice(2)

if (command === 'generate') {
  process.exitCode = main(rest)
} else if (command === 'unused') {
  process.exitCode = unused(rest)
} else if (command === '--version' || command === '-v') {
  console.log(pkg.version)
} else if (!command || command === '--help' || command === '-h') {
  console.log(HELP)
} else {
  console.error(`Unknown command: ${command}\n`)
  console.error(HELP)
  process.exitCode = 1
}
