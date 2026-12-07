import {
  ImageResizeMode,
  ImageStyle,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle
} from 'react-native'
import React from 'react';
import AppIcon, { AppIconType, ICON_META, IconMeta } from './types/AppIcon';
import { resolveIconSize } from './resolveIconSize';

export type { AppIconType };

export type IconViewProps = {
  icon: AppIconType;
  testID?: string;
  nativeID?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle | ImageStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  /** Square shorthand: sets both width and height. */
  size?: number;
  /** Explicit width. If set without height, height keeps the icon's aspect ratio. */
  width?: number;
  /** Explicit height. If set without width, width keeps the icon's aspect ratio. */
  height?: number;
  tint?: string;
  stroke?: string;
  color?: string;
  scale?: number;
  resizeMode?: ImageResizeMode;
};

const EMPTY = {};

const isPercentAxis = (style: ViewStyle & ImageStyle, size: 'width' | 'height') =>
  style[size] !== undefined && typeof style[size] !== 'number';

const isPinned = (
  style: ViewStyle & ImageStyle,
  start: 'left' | 'top',
  end: 'right' | 'bottom'
) => style.position === 'absolute' && style[start] != null && style[end] != null;

const isWrapperKey = (key: string) =>
  !/^(margin\w*|width|height|alignSelf|position|top|right|bottom|left|zIndex|backgroundColor)$/.test(key);

const IconViewBase = (props: IconViewProps, ref: React.Ref<React.ElementRef<typeof View>>) => {
  const hasStyle = !!props.style || !!props.contentStyle;
  const flattenedStyle: ViewStyle & ImageStyle = hasStyle
    ? StyleSheet.flatten([props.style, props.contentStyle]) || EMPTY
    : EMPTY;

  // Explicit dimensions: direct props win, then fall back to style width/height.
  const explicitWidth =
    props.width ??
    (typeof flattenedStyle.width === 'number' ? flattenedStyle.width : undefined);
  const explicitHeight =
    props.height ??
    (typeof flattenedStyle.height === 'number' ? flattenedStyle.height : undefined);

  // Intrinsic dimensions drive aspect-ratio sizing when only one side is given.
  const meta = ICON_META[props.icon] as IconMeta | undefined;
  const unsized =
    props.size === undefined &&
    explicitWidth === undefined &&
    explicitHeight === undefined;
  const freeWidth =
    props.size === undefined &&
    props.width === undefined &&
    (isPercentAxis(flattenedStyle, 'width') ||
      (unsized && isPinned(flattenedStyle, 'left', 'right')));
  const freeHeight =
    props.size === undefined &&
    props.height === undefined &&
    (isPercentAxis(flattenedStyle, 'height') ||
      (unsized && isPinned(flattenedStyle, 'top', 'bottom')));
  const resolved = resolveIconSize({
    width: explicitWidth,
    height: explicitHeight,
    size: props.size,
    scale: props.scale ?? meta?.scale,
    intrinsicWidth: meta?.width,
    intrinsicHeight: meta?.height,
  });
  const width = freeWidth ? undefined : resolved.width;
  const height = freeHeight ? undefined : resolved.height;

  const wrapped =
    ref != null || (hasStyle && Object.keys(flattenedStyle).some(isWrapperKey));

  let containerStyle: StyleProp<ViewStyle> | undefined;
  let contentStyle: StyleProp<ViewStyle | ImageStyle> | undefined;
  if (wrapped) {
    containerStyle = [
      props.style,
      width !== undefined ? { width } : undefined,
      height !== undefined ? { height } : undefined,
    ];
    contentStyle =
      freeWidth || freeHeight
        ? [
            props.contentStyle,
            freeWidth ? { width: '100%' } : undefined,
            freeHeight ? { height: '100%' } : undefined,
          ]
        : props.contentStyle;
  } else if (hasStyle) {
    contentStyle = [
      props.style,
      props.contentStyle,
      width !== undefined ? { width } : undefined,
      height !== undefined ? { height } : undefined,
    ];
  }

  const iconElement = (
    <AppIcon
      ref={ref}
      type={props.icon}
      testID={props.testID}
      nativeID={props.nativeID}
      accessibilityLabel={props.accessibilityLabel}
      containerStyle={containerStyle}
      style={contentStyle}
      tint={props.tint}
      stroke={props.stroke}
      color={props.color}
      width={width}
      height={height}
      resizeMode={props.resizeMode}
    />
  );

  if (props.containerStyle) {
    return <View style={props.containerStyle}>{iconElement}</View>;
  }

  return iconElement;
};

export const IconView = React.memo(React.forwardRef(IconViewBase));

IconView.displayName = 'IconView';
