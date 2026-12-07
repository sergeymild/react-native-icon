const fs = require('fs')
const os = require('os')
const path = require('path')
const { main } = require('./icons/generate')

const outDir = path.resolve(__dirname, '../src/types')
const mode = process.argv[2]

if (mode === 'stub') {
  const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'typed-icons-empty-'))
  try {
    process.exitCode = main([emptyDir, '--output', outDir])
  } finally {
    fs.rmdirSync(emptyDir)
  }
} else if (mode === 'restore') {
  process.exitCode = main([path.resolve(__dirname, '../icons'), '--output', outDir])
} else {
  console.error('Usage: node packStub.js <stub|restore>')
  process.exitCode = 1
}
