# Changelog

## 3.2.0 - 2026-12-14

### Added

- `typed-icons unused <dir>` lists the icons in `<dir>` that the app code never references by name, so they can be removed from the bundle. `--src` sets the code folders (default `src`), `--ignore` works as in `generate`, `--ignore-name` marks names that only exist at runtime as used, and `--output` takes the same value as in `generate`, so the generated `AppIcon.tsx` does not count as usage, and `--delete` removes the unused files. It exits with `1` when it finds any, so it can run in CI; read errors exit with `2`.

## 3.1.1 - 2026-12-07

### Fixed

- `IconView` respects a non-numeric `width` or `height` in `style` or `contentStyle` (`'100%'`): the icon is no longer forced to its intrinsic size, so it can fill its container, for raster and SVG icons.
- An icon with `position: 'absolute'` and both `left` and `right` (or `top` and `bottom`) set, such as `StyleSheet.absoluteFill`, stretches on that axis instead of keeping the intrinsic size.

## 3.1.0 - 2026-12-07

### Added

- `iconImageSource(icon)` returns an `ImageSourcePropType` (`{ uri, width, height, scale }`, size in points) for a raster icon, for native stack header items, tab bar icons, map markers, `ImageBackground`, `Animated.Image` and `expo-image`.
- `.gif` raster icons, next to PNG, JPG and WebP: they get a typed name, work with `IconView` and `iconImageSource`, and `--image-scale` applies to them.
- `AppImageIconType`: the union of raster icon names only. An SVG name or an unknown name passed to `iconImageSource` is a TypeScript error.
- `--image-scale <n>` (default `1`): the density the raster files are stored at. It is saved as `scale` in `ICON_META`, and `IconView` renders a raster without an explicit size at pixel size divided by it. An explicit `scale` prop wins.

## 3.0.0 - 2026-12-07

The library is now published to npm as `react-native-typed-icons` (it was the `react-native-icon` git dependency). See [Migrating from 2.x](README.md#from-2x-react-native-icon).

### Breaking changes

- **Package renamed** from `react-native-icon` to `react-native-typed-icons`. Update the dependency and every import, and change the generate script path (or use the new `typed-icons generate <dir>` command).
- **`testID` is a real `testID`.** In 2.x it was written into `accessibilityLabel`. If your tests found icons by label, pass `accessibilityLabel` as well.
- **`scaleType` is removed.** It has done nothing since 2.0.0. Use `resizeMode`: `centerCrop` becomes `cover`, `fitCenter` becomes `contain`.
- **Icons are decorative by default.** They are hidden from screen readers unless you pass `accessibilityLabel`.
- **Recolouring is more complete.** `color`, `tint` and `stroke` now also cover semi-transparent parts and multi-colour icons. The look changes only for icons you recolour.
- **`IconView` is `memo` + `forwardRef`.**
- **Nested `ios`, `android`, `build` and `artifacts` folders are scanned.** Only the top-level ones are skipped now. A local native module with `android/.../mipmap` PNGs inside the scanned folder can make the generator stop on duplicate names. Skip them with `--ignore "**/android" --ignore "**/ios"`.

### Added

- `typed-icons` command: `npx typed-icons generate <dir> [--output <dir>] [--ignore <path|glob>]...`. The old `node node_modules/<package>/scripts/icons/generate.js <dir>` path still works.
- `.webp` raster icons, next to PNG and JPG.
- `--ignore` option, with `*`, `**` and `?` globs.
- `accessibilityLabel`, `nativeID` and `ref` on `IconView`.
- Multi-colour SVGs render as drawn and become a one-colour silhouette when `color` is passed. A monochrome variant of such an icon is generated into `__mono__/`.
- `ICON_META` carries the intrinsic size and the multi-colour flag of every icon.
- Node benchmark: `yarn bench`.
- Test suite for the generator, the SVG normalizer and `IconView`.

### Performance

- One native view per icon in the common case (it was two). It needs no `ref`, and `style` may hold only size, margin, position, `alignSelf`, `zIndex` and `backgroundColor`. This holds for raster icons too. Anything else (`opacity`, `transform`, `flex`, `minHeight`, `aspectRatio`, `padding`, borders, `overflow`, `elevation`) keeps the 2.x wrapper, so the icon keeps its size inside a stretched box and mirroring and fading behave as before.
- `IconView` skips `StyleSheet.flatten` and style arrays when no style is given.
- Node benchmark, 500 icons: mount 11.1 to 7.0 ms, colour change 7.9 to 5.4 ms.

### Fixed

- Ref types are `React.ElementRef<typeof View>`, so the generated file and `IconView` type-check on React Native 0.73 to 0.88.
- Upper case extensions (`.PNG`, `.WEBP`) no longer leak into the icon name.

SVG normalization:

- Masks, `<defs>` and gradients (`url(...)` paints) are left intact when recolouring.
- Colours in `style` attributes are honoured, including on the root element and with single quotes.
- Colours set on a group are scoped to that group.
- Different colour spellings (named, hex, functional) are recognised.
- `stroke-width` is no longer mistaken for `width`, and `data-fill` or `data-stroke` for a colour.
- A colour behind a `fill="none"` group (the Sketch export layout) can be recoloured, and the icon still looks the same without a colour.
- `%` sizes and `px` units in `width` and `height` are handled.
- Self-closing `<defs />` is handled.
- Running the generator a second time changes nothing.

Generator:

- Names that become the same identifier (`arrowLeft` and `arrow-left`, or `image`, `view`, `react` and `app_icon` clashing with generated code) no longer produce a broken file.
- Windows paths work.
- A run that finds no icons overwrites the previous generated file instead of leaving a stale one.
- The output is deterministic: files are sorted, and the file is rewritten only when its content changed.
- The generator no longer starts a child process.
- The `postinstall` that ran `npm install` inside `node_modules` is removed.

## 2.0.1

Removed the `packageManager: "yarn@4.13.0"` field from `package.json`.

The library is consumed as a git dependency, so the entire repository — including
`package.json` — ends up in the consumer's `node_modules`. When a consuming project
runs `yarn` inside the package (for example,
`cd node_modules/react-native-icon/scripts/icons && yarn`), yarn 1 walks up the
directory tree, finds our `packageManager` field first, and hard-errors:

```
error This project's package.json defines "packageManager": "yarn@4.13.0".
      However the current global version of Yarn is 1.22.22.
```

The pin only ever mattered for developing this library, but it broke installs for
every consumer not on yarn 4. The package no longer dictates a yarn version and
installs under any of them.

## 2.0.0

The library no longer ships native code. Icons are plain JavaScript, rendered with `react-native-svg`.

- Removed the native iOS and Android module, the native `IconView` and the `IconPath` raster helper.
- Added `react-native-svg` as a peer dependency. SVG files are imported through `react-native-svg-transformer`.
- `IconView` is a JavaScript component. Sizing: `size`, or `width` or `height` alone keeps the icon's aspect ratio.
- The generator is a JavaScript script (`generate.js`) that replaces `move_to_native.js`.
- Added unit tests (Jest and React Native Testing Library) and Detox end-to-end tests for the example app.
- Setup and usage guide rewritten.

## 0.3.0

Icon names are now snake_case, raster icons accept `resizeMode`, and the colour props behave the same for every icon type. Before 0.3.0 these changes lived in a local patch on top of 0.2.5; now they ship in the library.

- **Icon names (breaking).** The generator turns `camelCase` into `snake_case` and prefixes names that start with a digit with `i_`. `arrowLeft.svg` is now `arrow_left` (it was `arrowLeft`) and `2factor.svg` is now `i_2factor` (it was `_2factor`). Use `icon="arrow_left"` instead of `icon="arrowLeft"`.
- **`resizeMode` for raster icons.** PNG and JPG icons accept `resizeMode` (`cover`, `stretch`, `center` and so on). The default stays `contain`.
- **Colour logic.** `color` and `tint` are synonyms, `color` wins. The colour goes only to the channel the icon actually uses: a fill icon gets a fill, a stroke icon gets a stroke, an icon with both gets both. A stroke icon no longer gets a stray fill. An explicit `stroke` beats the tint colour.
- **Rewritten `IconView`.** New props `contentStyle`, `stroke`, `color` and `resizeMode`. `style` and `contentStyle` are flattened, and `width` and `height` are taken from them or from `size`. `containerStyle` wraps the icon in an outer `View`.
- **Type-only exports.** `AppIconType` is exported with `export type`, which `isolatedModules` requires.

## 0.2.7

- Error handling in `IconView`.
- Version bumps (0.2.6, 0.2.7).

## 0.2.6

- `package.json` update.

## 0.2.5

- README update.
- Raster icon paths are exported.

## 0.2.4

- Fixes.

## 0.2.3

- Cache for the downscaled raster size.

## 0.2.2

- Version bump.

## 0.2.1

- Bug fixes.

## 0.2.0

- Internal update of the native icon module (iOS and Android).

## 0.0.1

- First release: native icon view with a scale type.
