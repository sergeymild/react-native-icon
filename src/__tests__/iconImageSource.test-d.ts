import { iconImageSource } from '../index'
import type { AppIconType, AppImageIconType } from '../index'

declare const icon: AppIconType
declare const image: AppImageIconType

iconImageSource('back_png')
iconImageSource('close_jpg')
iconImageSource(image)

// @ts-expect-error svg names are not image icons
iconImageSource('home_svg_fill')

// @ts-expect-error unknown names are not image icons
iconImageSource('missing_png')

// @ts-expect-error an AppIconType is wider than AppImageIconType
iconImageSource(icon)
