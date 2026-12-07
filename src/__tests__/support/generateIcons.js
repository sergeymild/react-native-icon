const path = require('path')
const { generate } = require('../../../scripts/icons/combinedGenerator')

module.exports = async () => {
  const root = path.resolve(__dirname, '../../..')
  generate({
    projectDir: path.join(root, 'src/__tests__/__fixtures__/icons'),
    outDir: path.join(root, '.build/icon-view'),
  })
}
