const COMPONENT_NAME = 'AppIcon'

function quote(value) {
  const escaped = value
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
  return `'${escaped}'`
}

function renderImport(ident, importPath) {
  return `// @ts-ignore\nimport ${ident} from ${quote(importPath)}\n`
}

function renderImports(svgs) {
  return svgs
    .map(
      (icon) =>
        renderImport(icon.ident, icon.importPath) +
        (icon.multi ? renderImport(icon.monoIdent, icon.monoImportPath) : '')
    )
    .join('')
}

function renderMeta(icon) {
  if (icon.kind === 'image') {
    return `  ${quote(icon.name)}: { kind: 'image', width: ${
      icon.width
    }, height: ${icon.height}, scale: ${icon.scale} },\n`
  }
  const multi = icon.multi ? ', multi: true' : ''
  const dims =
    icon.width === undefined
      ? ''
      : `, width: ${icon.width}, height: ${icon.height}`
  return `  ${quote(icon.name)}: { kind: 'svg', svgType: '${
    icon.svgType
  }'${multi}${dims} },\n`
}

function renderAppIcon(model) {
  const svgs = model.icons.filter((icon) => icon.kind === 'svg')
  const images = model.icons.filter((icon) => icon.kind === 'image')
  const names = model.icons.map((icon) => icon.name).sort()
  const types = names.length === 0 ? 'never' : names.map(quote).join(' | ')
  const imageNames = images.map((icon) => icon.name).sort()
  const imageTypes =
    imageNames.length === 0 ? 'never' : imageNames.map(quote).join(' | ')
  const meta = [...svgs, ...images].map(renderMeta).join('')
  const sources = images
    .map(
      (icon) => `  ${quote(icon.name)}: require(${quote(icon.importPath)}),\n`
    )
    .join('')
  const cases = svgs
    .map((icon) =>
      icon.multi
        ? `    case ${quote(icon.name)}: return tintColor ? <${
            icon.monoIdent
          } {...props} /> : <${icon.ident} {...props} />\n`
        : `    case ${quote(icon.name)}: return <${icon.ident} {...props} />\n`
    )
    .join('')

  return `/* eslint-disable */
import React, { forwardRef, memo } from 'react'
import { Image, ImageResizeMode, ImageSourcePropType, ImageStyle, StyleProp, StyleSheet, View, ViewStyle } from 'react-native'
${renderImports(svgs)}
export type ${COMPONENT_NAME}Type = ${types}

export type AppImageIconType = ${imageTypes}

export interface ${COMPONENT_NAME}Props {
  readonly type: ${COMPONENT_NAME}Type
  readonly testID?: string
  readonly nativeID?: string
  readonly accessibilityLabel?: string
  readonly style?: StyleProp<ViewStyle>
  readonly containerStyle?: StyleProp<ViewStyle>
  readonly isVisible?: boolean
  readonly tint?: string
  readonly stroke?: string
  readonly color?: string
  readonly width?: number
  readonly height?: number
  readonly size?: number
  readonly scale?: number
  readonly resizeMode?: ImageResizeMode
}

export type IconKind = 'svg' | 'image'

export type SvgColorType = 'fill' | 'stroke' | 'both'

export interface IconMeta {
  kind: IconKind
  svgType?: SvgColorType
  multi?: boolean
  width?: number
  height?: number
  scale?: number
}

export const ICON_META: Record<${COMPONENT_NAME}Type, IconMeta> = {
${meta}}

const IMAGE_SOURCES: Record<AppImageIconType, number> = {
${sources}}

const IMAGE_SOURCE_CACHE: Record<string, ImageSourcePropType> = {}

const isImageIcon = (type: ${COMPONENT_NAME}Type): type is AppImageIconType => {
  const meta: IconMeta = ICON_META[type]
  return meta.kind === 'image'
}

export function iconImageSource(icon: AppImageIconType): ImageSourcePropType {
  const cached = IMAGE_SOURCE_CACHE[icon]
  if (cached) return cached

  const module = IMAGE_SOURCES[icon]
  const asset = Image.resolveAssetSource(module)
  if (!asset || asset.width === undefined || asset.height === undefined) return module

  const meta: IconMeta = ICON_META[icon]
  const scale = meta.scale ?? 1
  const source = {
    uri: asset.uri,
    width: asset.width / scale,
    height: asset.height / scale,
    scale,
    __packager_asset: true,
  }
  IMAGE_SOURCE_CACHE[icon] = source
  return source
}

const getSvgIcon = (
  type: ${COMPONENT_NAME}Type,
  tint: string | undefined,
  stroke: string | undefined,
  color: string | undefined,
  width: number | string | undefined,
  height: number | string | undefined,
  style: StyleProp<ViewStyle> | undefined,
  root: object | undefined
): React.ReactElement | null => {
  const meta: IconMeta = ICON_META[type]
  if (meta.kind !== 'svg') return null

  const tintColor = color || tint
  const finalFill = (tintColor && (meta.svgType === 'fill' || meta.svgType === 'both')) ? tintColor : undefined
  const finalStroke = (tintColor && (meta.svgType === 'stroke' || meta.svgType === 'both')) ? (stroke || tintColor) : stroke

  const props = {
    ...(finalFill && { fill: finalFill }),
    ...(finalStroke && { stroke: finalStroke }),
    ...(width !== undefined && { width }),
    ...(height !== undefined && { height }),
    ...(style && { style }),
    ...root,
  }

${svgs.length === 0 ? '  void props\n' : ''}  switch (type) {
${cases}    default: return null
  }
}

const isPercentAxis = (style: ViewStyle, size: 'width' | 'height') =>
  style[size] !== undefined && typeof style[size] !== 'number'

const isPinned = (
  style: ViewStyle,
  start: 'left' | 'top',
  end: 'right' | 'bottom'
) => style.position === 'absolute' && style[start] != null && style[end] != null

const HIDDEN_A11Y = {
  accessible: false,
  importantForAccessibility: 'no-hide-descendants' as const,
  accessibilityElementsHidden: true,
}

const ${COMPONENT_NAME} = (
  { type, testID, nativeID, accessibilityLabel, style, containerStyle, isVisible, tint, stroke, color, width, height, size, scale, resizeMode }: ${COMPONENT_NAME}Props,
  ref: React.Ref<React.ElementRef<typeof View>>
) => {
  if (isVisible === false) return null

  const meta: IconMeta = ICON_META[type]

  const density = scale ?? meta.scale ?? 1
  let finalWidth: number | string | undefined = meta.width ? meta.width / density : undefined
  let finalHeight: number | string | undefined = meta.height ? meta.height / density : undefined

  if (size !== undefined) {
    finalWidth = size
    finalHeight = size
  }
  if (width !== undefined) finalWidth = width
  if (height !== undefined) finalHeight = height

  const flatStyle: ViewStyle = (style && StyleSheet.flatten(style)) || {}
  const freeWidth = isPercentAxis(flatStyle, 'width') || (size === undefined && width === undefined && isPinned(flatStyle, 'left', 'right'))
  const freeHeight = isPercentAxis(flatStyle, 'height') || (size === undefined && height === undefined && isPinned(flatStyle, 'top', 'bottom'))
  if (freeWidth) finalWidth = '100%'
  if (freeHeight) finalHeight = '100%'

  const a11y = accessibilityLabel
    ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel }
    : HIDDEN_A11Y

  const bare = containerStyle === undefined && !ref
  const root = bare ? {
    ...(testID !== undefined && { testID }),
    ...(nativeID !== undefined && { nativeID }),
    pointerEvents: 'none' as const,
    ...a11y,
  } : undefined

  let content: React.ReactElement | null = null

  if (isImageIcon(type)) {
    const source = IMAGE_SOURCES[type]
    const imgWidth = freeWidth ? undefined : (finalWidth as number | undefined) ?? 24
    const imgHeight = freeHeight ? undefined : (finalHeight as number | undefined) ?? 24

    content = (
      <Image
        {...root}
        source={source}
        style={[{ width: imgWidth, height: imgHeight, tintColor: color || tint }, style as ImageStyle]}
        resizeMode={resizeMode ?? 'contain'}
      />
    )
  } else {
    content = getSvgIcon(type, tint, stroke, color, finalWidth, finalHeight, style, root)
  }

  if (bare) return content

  return (
    <View ref={ref} testID={testID} nativeID={nativeID} {...a11y} pointerEvents="none" style={containerStyle}>
      {content}
    </View>
  )
}

export default memo(forwardRef<React.ElementRef<typeof View>, ${COMPONENT_NAME}Props>(${COMPONENT_NAME}))
`
}

module.exports = { renderAppIcon, quote, COMPONENT_NAME }
