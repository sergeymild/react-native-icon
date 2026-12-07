#!/usr/bin/env node
const path = require('path')
const fs = require('fs')
const { generate } = require('./combinedGenerator')

const USAGE = `Usage: node generate.js <project-folder> [--output <output-folder>] [--ignore <glob-or-dir>]... [--image-scale <n>]`

function parseArgs(args) {
  const options = { projectDir: null, outDir: null, ignore: [], imageScale: 1 }
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (arg === '--project' || arg === '-p') {
      options.projectDir = args[++i]
    } else if (arg === '--output' || arg === '-o') {
      options.outDir = args[++i]
    } else if (arg === '--ignore') {
      options.ignore.push(args[++i])
    } else if (arg === '--image-scale') {
      options.imageScale = Number(args[++i])
    } else if (!options.projectDir) {
      options.projectDir = arg
    }
  }
  return options
}

function main(args) {
  const options = parseArgs(args)
  if (
    !options.projectDir ||
    options.outDir === undefined ||
    options.ignore.includes(undefined) ||
    !(options.imageScale > 0)
  ) {
    console.error(USAGE)
    return 1
  }

  const projectDir = path.resolve(options.projectDir)
  if (!fs.existsSync(projectDir)) {
    console.error(`Error: Project directory not found: ${projectDir}`)
    return 1
  }
  const outDir = options.outDir
    ? path.resolve(options.outDir)
    : path.resolve(fs.realpathSync(__dirname), '../../src/types')

  try {
    const result = generate({
      projectDir,
      outDir,
      ignore: options.ignore,
      imageScale: options.imageScale,
    })
    result.warnings.forEach((warning) => console.warn(warning))
    console.log(`Generated ${result.filePath}`)
    console.log(
      `${result.svgCount} SVG icons (${result.modifiedCount} modified), ${result.imageCount} image icons`
    )
    return 0
  } catch (e) {
    console.error(`Icons generation failed: ${e.message}`)
    return 1
  }
}

module.exports = { main, parseArgs }

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2))
}
