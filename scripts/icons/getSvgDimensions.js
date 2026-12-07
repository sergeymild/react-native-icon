function getSvgDimensions(content) {
  if (typeof content !== 'string') return null

  const svgMatch = content.match(/<svg[^>]*>/i)
  if (!svgMatch) return null
  const svgTag = svgMatch[0]

  const viewBox = svgTag.match(/\sviewBox\s*=\s*["']\s*([^"']+?)\s*["']/i)
  if (viewBox) {
    const parts = viewBox[1].trim().split(/[\s,]+/).map(Number)
    if (parts.length === 4) {
      const [, , w, h] = parts
      if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
        return { width: w, height: h }
      }
    }
  }

  const parseAttr = (name) => {
    const m = svgTag.match(new RegExp(`\\s${name}\\s*=\\s*["']\\s*(\\d*\\.?\\d+)\\s*([a-z]*)\\s*["']`, 'i'))
    if (!m) return undefined
    const v = Number(m[1])
    const unit = m[2].toLowerCase()
    return Number.isFinite(v) && v > 0
      ? { value: v, unit: unit === 'px' ? '' : unit }
      : undefined
  }

  const width = parseAttr('width')
  const height = parseAttr('height')
  if (width && height && width.unit === height.unit) {
    return { width: width.value, height: height.value }
  }

  return null
}

module.exports = { getSvgDimensions }
