# react-native-typed-icons

**Typed SVG and PNG icons for React Native. Drop your icon files into the project, run one command, and get a single `<IconView icon="..." />` with autocomplete for every icon name and one `color` prop that recolours SVGs completely.**

[![npm version](https://img.shields.io/npm/v/react-native-typed-icons.svg)](https://www.npmjs.com/package/react-native-typed-icons)
[![license](https://img.shields.io/npm/l/react-native-typed-icons.svg)](https://github.com/sergeymild/react-native-icon/blob/main/LICENSE)

<p align="center">
  <img width="260" src="https://raw.githubusercontent.com/sergeymild/react-native-icon/main/docs/media/showcase-ios.png" alt="react-native-typed-icons example app on iOS" />
  &nbsp;&nbsp;
  <img width="260" src="https://raw.githubusercontent.com/sergeymild/react-native-icon/main/docs/media/showcase-android.png" alt="react-native-typed-icons example app on Android" />
</p>

```tsx
import { IconView } from 'react-native-typed-icons';

<IconView icon="heart" size={24} color="#FF3366" />;
```

The library scans your project for `.svg`, `.png`, `.jpg`, `.webp` and `.gif` files, generates a typed component from them, and renders SVGs with [`react-native-svg`](https://github.com/software-mansion/react-native-svg). There is no native code and no icon font. The `icon` prop is a union of your file names, so a wrong name is a TypeScript error.

## Why react-native-typed-icons

- **Typed icon names.** `icon` autocompletes with every icon you have and fails to compile on a typo. The type is generated from your files, so it never goes stale.
- **Nothing generated in your repo.** The generated component is written into `node_modules/react-native-typed-icons/src/types/AppIcon.tsx`. You import `IconView` from the package anywhere, regenerate whenever you like, and never commit or review a big generated file. No merge conflicts on it, ever.
- **One `color` prop recolours an SVG completely.** Fill, stroke or both, detected per icon at generation time. Semi-transparent parts keep their opacity. Multi-colour icons render as drawn, and become a one-colour silhouette as soon as you pass `color`. Gradients and masks are left intact.
- **One component for SVG, PNG, JPG, WebP and GIF.** Rasters are tinted with `tintColor` and support `resizeMode`.
- **Aspect-ratio sizing.** Pass only `width` or only `height` and the other side follows the icon's real proportions.
- **Accessible by default.** Icons are hidden from screen readers unless you give them an `accessibilityLabel`. `testID`, `nativeID` and `ref` work as you would expect.
- **Cheap to render.** One native view per icon in the common case. See [Performance](#performance) for real numbers.
- **No native setup beyond `react-native-svg`.** No font linking, no extra pods, no rebuild when you add an icon.

## Requirements

- React Native `>=0.73`, React `>=18`, `react-native-svg` `>=13`.
- Tested on React Native 0.75 and 0.88 with `react-native-svg` 15.
- Node `>=18` for the generator.
- Metro with `react-native-svg-transformer` (for `.svg` imports).
- iOS and Android. There is no web support.

## Installation

```sh
yarn add react-native-typed-icons react-native-svg
yarn add -D react-native-svg-transformer
# or
npm install react-native-typed-icons react-native-svg
npm install --save-dev react-native-svg-transformer

cd ios && pod install
```

### 1. Configure Metro

`react-native-svg-transformer` makes Metro treat `.svg` files as components instead of assets. In `metro.config.js`:

```js
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

const defaultConfig = getDefaultConfig(__dirname);

/** @type {import('metro-config').MetroConfig} */
const config = {
  transformer: {
    babelTransformerPath: require.resolve('react-native-svg-transformer'),
  },
  resolver: {
    assetExts: defaultConfig.resolver.assetExts.filter((ext) => ext !== 'svg'),
    sourceExts: [...defaultConfig.resolver.sourceExts, 'svg'],
  },
};

module.exports = mergeConfig(defaultConfig, config);
```

Restart Metro with a clean cache once: `npx react-native start --reset-cache`.

### 2. Generate the icons

Put your icons anywhere in the project and run:

```sh
npx typed-icons generate src
```

The argument is the folder to scan. Use `.` for the whole project.

### 3. Generate on install

The generated file lives inside `node_modules`, so a reinstall wipes it. Add this to your app's `package.json`, plus a script to rerun the generator after you add or rename icons:

```json
{
  "scripts": {
    "postinstall": "typed-icons generate src",
    "icons": "typed-icons generate src"
  }
}
```

After that, `yarn icons` refreshes the types and the component. If TypeScript does not pick up a new name straight away, restart the TS server in your editor.

## Usage

### Basic

```tsx
import { IconView } from 'react-native-typed-icons';

export function Toolbar() {
  return (
    <>
      <IconView icon="home" size={24} />
      <IconView icon="home" size={24} color="#E0245E" />
    </>
  );
}
```

Icon names come from file names: `arrowLeft.svg`, `arrow-left.svg` and `arrow_left.svg` all become `arrow_left` (see [Icon names](#icon-names)).

### Colours

The generator looks at every SVG and records whether it is drawn with `fill`, `stroke` or both. You do not have to know which: `color` always recolours the whole icon.

```tsx
<IconView icon="calendar" size={24} color="#E0245E" />
<IconView icon="send" size={24} color="#3366FF" />
<IconView icon="badge" size={24} color="#111111" />
```

- A fill icon gets the colour as its fill.
- A stroke icon gets it as its stroke.
- An icon with both gets it on both. That is what you want for a glyph inside a circle, and the result is a solid shape if the stroke and the fill touch.
- Semi-transparent parts keep their opacity, so a translucent circle with an arrow stays translucent.
- `tint` is an alias for `color`. If both are given, `color` wins.

To colour the stroke differently from the fill, set `color` for the fill and `stroke` for the outline:

```tsx
<IconView icon="badge" size={24} color="#FFE08A" stroke="#7A5C00" />
```

`stroke` overrides only the stroke colour. On a fill-only icon it adds an outline in that colour on top of the fill.

#### Multi-colour icons

Without `color` a multi-colour icon renders exactly as drawn. With `color` it becomes a one-colour silhouette. For that the generator writes a monochrome variant of the icon into `__mono__/` next to the generated component, and `IconView` switches to it when a colour is passed.

```tsx
<IconView icon="logo_flat" size={32} />
<IconView icon="logo_flat" size={32} color="#999999" />
```

Gradients (`url(#...)` paints) and masks are left as they are. A gradient icon is not flattened to one colour.

#### PNG, JPG, WebP and GIF

Raster icons are tinted with `tintColor`, so `color` and `tint` work too. `resizeMode` defaults to `contain`.

```tsx
<IconView icon="logo_png" size={48} color="#FFFFFF" resizeMode="cover" />
```

`stroke` has no effect on rasters.

GIF files work like the other rasters, including `iconImageSource`. Animated GIFs play on iOS. On Android the app needs Fresco's animated image support (`com.facebook.fresco:animated-gif`) for them to animate; without it a GIF shows its first frame.

If your rasters are stored at a higher density than 1 (say, only the former `@3x` files, without a suffix), generate with `--image-scale 3`. Without `size`, `width` and `height`, `IconView` then renders a raster at pixel size divided by 3. An explicit `scale` prop still wins.

#### Native image sources

Native APIs take an image source, not a component. `iconImageSource` returns one for a raster icon by its typed name. `AppImageIconType` is the union of raster names only, so an SVG name, a renamed file or a typo is a TypeScript error.

```tsx
import { iconImageSource } from 'react-native-typed-icons';

navigation.setOptions({
  headerRight: () => null,
  unstable_headerRightItems: () => [
    { type: 'button', label: 'Filter', icon: { type: 'image', source: iconImageSource('filter_png') }, onPress },
  ],
});

<Marker coordinate={coordinate} image={iconImageSource('pin_png')} />

<ImageBackground source={iconImageSource('card_bg_jpg')} style={styles.card} />
```

The source is `{ uri, width, height, scale }` with `width` and `height` in points, so a raster stored at 3x keeps its point size. It is built once per icon and cached. SVG icons have no image source: render them with `IconView`.

### Sizing

| You pass | Result |
| --- | --- |
| `size={24}` | 24 x 24 |
| `width={120}` | width 120, height follows the aspect ratio |
| `height={16}` | height 16, width follows the aspect ratio |
| `width` and `height` | used as given, the icon may be stretched |
| `style={{ width, height }}` | same as the props; the props win |
| nothing | the icon's own size from its `viewBox` or pixel dimensions |
| `scale={2}` | the icon's own size divided by 2 (only when no size is given) |

`0` is a valid size. If an SVG has no usable `viewBox` or `width`/`height`, a single `width` or `height` falls back to a square.

```tsx
// wide_pill is 48 x 16
<IconView icon="wide_pill" width={120} /> // 120 x 40
<IconView icon="wide_pill" height={16} /> // 48 x 16
```

### Accessibility and test IDs

An icon is decorative by default: it is hidden from screen readers and ignores touches. Give it an `accessibilityLabel` and it becomes an image element that TalkBack and VoiceOver read.

```tsx
<IconView icon="warning" size={20} accessibilityLabel="Warning" />
<IconView icon="warning" size={20} testID="form.warning" />
```

`testID` is a real `testID`. It no longer ends up in the accessibility label.

### Ref and styles

`ref` is forwarded to a `View` that wraps the icon, so you can measure it.

```tsx
const ref = useRef<View>(null);

<IconView ref={ref} icon="heart" size={24} />;
```

`style` is applied to the icon itself. Two cases need a wrapping `View`, and `IconView` adds it for you: a `ref`, or a `style` with `padding*`, `border*` or `overflow*` keys. Use `containerStyle` when you want to be explicit; it always wraps the icon in a `View`. `contentStyle` goes to the icon element and is merged after `style`.

```tsx
<IconView icon="heart" size={24} containerStyle={{ padding: 8, backgroundColor: '#eee' }} />
```

## How it works

```text
  your project                           react-native-typed-icons
  ------------                           ------------------------
  src/icons/home.svg          scan
  src/icons/arrowLeft.svg   --------->   find .svg / .png / .jpg / .webp / .gif
  assets/logo.png                              |
                                               v
                                        normalize each SVG in place
                                        (colours moved to the root <svg>,
                                         unsupported tags removed)
                                               |
                                               v
                                        node_modules/react-native-typed-icons/
                                          src/types/AppIcon.tsx
                                          (AppIconType, ICON_META, component)
                                               |
                                               v
                                        <IconView icon="home" /> reads it
```

1. **Scan.** The generator walks the folder you give it, recursively. It skips `node_modules` and `.git` at any depth and `ios`, `android`, `build` and `artifacts` at the top level. Use `--ignore` to skip more.
2. **Normalize.** Each SVG is rewritten so that its colours sit on the root `<svg>` element. That is what lets one prop recolour the whole icon. Colours from `style` attributes are moved to plain attributes, and, when a file has to be rewritten anyway, `<filter>` tags are dropped (a file that needs no other change keeps them). The generator also records whether the icon is fill, stroke or both, and its intrinsic size.
3. **Generate.** It writes `AppIcon.tsx` with the `AppIconType` union, an `ICON_META` table and the component. It writes the file only when its content changed.

**The generator edits your SVG files in place.** After the first run, `git status` will show them as modified. Commit those changes. A second run changes nothing.

### Icon names

The icon name is the file name without its extension:

- every capital letter becomes `_` plus its lower case form, so a leading capital gives a leading underscore: `arrowLeft.svg` is `arrow_left`, `ArrowLeft.svg` is `_arrow_left`, `HTTPIcon.svg` is `_h_t_t_p_icon`
- spaces and dashes become `_`: `arrow-left.svg` is `arrow_left`
- other special characters, including dots, are removed
- a leading digit gets an `i_` prefix: `2factor.svg` is `i_2factor`

Two files with the same final name stop the generator with an error that names both paths. `arrowLeft.svg` and `arrow-left.svg` clash, for example. `ArrowLeft.svg` and `arrow-left.svg` do not (`_arrow_left` and `arrow_left`).

## CLI

```sh
npx typed-icons generate <dir> [--output <dir>] [--ignore <path|glob>]... [--image-scale <n>]
```

| Option | Description |
| --- | --- |
| `<dir>` | Folder to scan. Required. |
| `--output`, `-o` | Where to write `AppIcon.tsx`. Default: `src/types` inside the installed package. |
| `--ignore` | A path or glob relative to `<dir>` to skip. Repeat it for several. Supports `*`, `**` and `?`. |
| `--image-scale` | The density your raster files are stored at. Default: `1`. With `3`, a 72 px file is 24 points. |

```sh
npx typed-icons generate . --ignore "legacy/**" --ignore "**/*.draft.svg"
```

The old entry point still works:

```sh
node node_modules/react-native-typed-icons/scripts/icons/generate.js <dir>
```

The command prints the generated path, the number of SVG and image icons, and how many SVG files it rewrote. The exit code is `1` on any error, including a missing folder and duplicate names. The output is deterministic: the same files give a byte-identical `AppIcon.tsx`, and an empty folder generates a component with no icons (`AppIconType` is `never`).

### Finding unused icons

Metro has no tree-shaking, and the generated component imports every icon file, so an icon the app never uses still ships in the bundle. `unused` lists them:

```sh
npx typed-icons unused <dir> [--src <path>]... [--ignore <path|glob>]... [--ignore-name <name>]... [--output <dir>] [--delete]
```

| Option | Description |
| --- | --- |
| `<dir>` | The same icons folder you pass to `generate`. Required. |
| `--src` | A folder or file with your app code. Repeat it for several. Default: `src`. Scans `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs` and `.cjs`, skipping `node_modules` and folders that start with a dot. Symlinked folders are followed. |
| `--ignore` | Same as in `generate`: files it skips are not icons, so they are not reported. |
| `--ignore-name` | An icon name to treat as used. Repeat it for several. |
| `--output` | The same `--output` you pass to `generate`. The generated `AppIcon.tsx` there is not read as code, and the `__mono__` folder there is not scanned for icons. Default: the same default as `generate`. |
| `--delete` | Delete the unused files instead of listing them. |

An icon counts as used when its name (the same name `generate` gives it, such as `arrow_left` for `arrow-left.svg`) appears in the code as a word between identical quotes: `"arrow_left"`, `'arrow_left'` or `` `arrow_left` ``, also inside `${}` of a template. This covers `icon="arrow_left"`, `iconImageSource('arrow_left')` and names kept as values in a map or an array. A name that appears only as an unquoted object key (`{ arrow_left: ... }` read with `Object.keys`) is not seen either. Point `--src` at all of your app code (`--src .` is fine): an icon used only in a folder left out of `--src` is reported as unused, and `--delete` would remove it. A name built at runtime (`` `arrow_${dir}` ``) is not seen: list those icons with `--ignore-name`.

Without `--delete` the command prints the unused files and exits with `1` if there are any, so it works as a CI step. With `--delete` it removes them and exits with `0`; run `typed-icons generate` again afterwards. A missing folder or `--src` path, or a file or folder it cannot read, prints an error and exits with `2`.

```sh
npx typed-icons unused src/icons --src src --ignore-name arrow_left --ignore-name arrow_right
```

## API

### `IconView` props

| Prop | Type | Description |
| --- | --- | --- |
| `icon` | `AppIconType` | Icon name. Required. |
| `size` | `number` | Square size. Wins over `width` and `height`. |
| `width` | `number` | Width. Without `height`, height follows the aspect ratio. |
| `height` | `number` | Height. Without `width`, width follows the aspect ratio. |
| `color` | `string` | Recolours the whole icon (SVG) or tints it (PNG, JPG, WebP, GIF). |
| `tint` | `string` | Alias for `color`. `color` wins if both are set. |
| `stroke` | `string` | Overrides the stroke colour only. |
| `scale` | `number` | Divides the icon's own size. Ignored when a size is given. |
| `resizeMode` | `ImageResizeMode` | For PNG, JPG, WebP and GIF. Default `contain`. |
| `style` | `StyleProp<ViewStyle>` | Style of the icon. Its `width` and `height` size the icon. |
| `contentStyle` | `StyleProp<ViewStyle \| ImageStyle>` | Merged after `style`. |
| `containerStyle` | `StyleProp<ViewStyle>` | Wraps the icon in a `View` with this style. |
| `testID` | `string` | Real `testID` of the icon's native view. |
| `accessibilityLabel` | `string` | Makes the icon an accessible image. Without it the icon is hidden from screen readers. |
| `nativeID` | `string` | Passed to the native view. |
| `ref` | `Ref<View>` | Forwarded to a wrapping `View`. |

`IconView` is wrapped in `React.memo` and `React.forwardRef`.

### `AppIconType`

The union of all icon names, exported from the package:

```ts
import type { AppIconType, IconViewProps } from 'react-native-typed-icons';

const tabs: { icon: AppIconType; title: string }[] = [
  { icon: 'home', title: 'Home' },
];
```

### `AppImageIconType` and `iconImageSource`

```ts
type AppImageIconType = 'back_png' | 'close_jpg'; // raster names only, `never` without rasters

function iconImageSource(icon: AppImageIconType): ImageSourcePropType;
```

See [Native image sources](#native-image-sources).

### `ICON_META`

`ICON_META` is a table with the kind of every icon and what the generator learned about it:

```ts
import { ICON_META } from 'react-native-typed-icons';

ICON_META.home; // { kind: 'svg', svgType: 'fill', width: 24, height: 24 }
```

| Field | Meaning |
| --- | --- |
| `kind` | `'svg'` or `'image'` |
| `svgType` | `'fill'`, `'stroke'` or `'both'` (SVG only) |
| `multi` | `true` for multi-colour SVGs |
| `width`, `height` | intrinsic size in pixels |
| `scale` | the `--image-scale` the raster was generated with (rasters only) |

## Performance

The numbers below are from the example app and the Node benchmark in this repo. They are small because the icons are small, and I do not claim more than they show.

**Node benchmark** (`yarn bench`, Node 22, Jest and React Test Renderer, median of 7 runs after warm-up):

| | before the render optimisations | now |
| --- | --- | --- |
| mount 500 `IconView` | 11.1 ms | 7.0 ms |
| change the colour of 500 icons | 7.9 ms | 5.4 ms |
| native views per icon | 2 | 1 |

**On a device** (release builds with Hermes, iOS simulator and Android emulator, 500 icons on one screen): mounting takes about 96 to 99 ms on iOS and 115 to 154 ms on the Android emulator. Almost all of it is native layout and the `ScrollView`, not JavaScript, so the JS-side savings above are visible in the benchmark and hard to see on screen.

**Startup:** evaluating a generated file with 168 icons takes about 2 ms.

I tried two other ideas and dropped them. A lookup table instead of the generated `switch` made no measurable difference. Lazy `require` for every icon saved nothing when Metro `inlineRequires` is on, which is the default in new React Native projects, because those requires are already lazy.

## Comparison

As of December 2026. A dash means I did not check it.

| | react-native-typed-icons | svg-transformer + manual imports | vector-icons / icon fonts | `<Image>` with PNGs |
| --- | --- | --- | --- | --- |
| Typed icon names with autocomplete | yes, generated from your files | no, you import each file | partly (name types per font) | no |
| One component for SVG and PNG | yes | no | no | PNG only |
| Recolour fill and stroke with one prop | yes | no, props per file | yes (one colour) | `tintColor` only |
| Multi-colour icons | yes, as drawn | yes | no, a font glyph has one colour | yes |
| Aspect-ratio sizing from one side | yes | manual | no, glyphs are square | manual |
| Generated code in your repo | none | none | a font file and often a glyph map | none |
| Merge conflicts on generated code | none | none | possible on the glyph map | none |
| Native setup | `react-native-svg` only | `react-native-svg` only | font linking and a rebuild | none |
| Works without a codegen step | no | yes | yes, with a ready font | yes |
| Bundle and startup cost | one module per icon, evaluated lazily with `inlineRequires` | same | one font file | one asset per icon |

If you only need a few icons, importing the SVG files directly through `react-native-svg-transformer` is simpler, and you do not need this library. If you want the glyphs of a popular set such as Ionicons or Material icons, use a font library. This library is for the case where the design team gives you a folder of icons and you want to use them safely.

### Where it is weaker

- It needs the Metro transformer config.
- It needs a generate step: in `postinstall`, and again after you add or rename icons.
- It rewrites your SVG files in place.
- No web support.
- Every multi-colour icon adds one generated file for its monochrome variant.
- A very large icon set is imported eagerly. I measured lazy requires and dropped them: Metro `inlineRequires` already covers it.

## Migrating

### From 2.x (`react-native-icon`)

3.0.0 is published to npm as `react-native-typed-icons`. Before, the package was installed as a git dependency named `react-native-icon`.

1. Replace the dependency: remove `react-native-icon`, add `react-native-typed-icons`.
2. Update imports: `from 'react-native-icon'` becomes `from 'react-native-typed-icons'`.
3. Update the generate script: `node node_modules/react-native-icon/scripts/icons/generate.js .` becomes `typed-icons generate .`. The `installIconsDeps` script is no longer needed.
4. `testID` is now a real `testID`. In 2.x it was written into `accessibilityLabel`. If your tests looked icons up by label, pass `accessibilityLabel` too.
5. Remove `scaleType`. It has done nothing since 2.0.0. Use `resizeMode`: `centerCrop` becomes `cover`, `fitCenter` becomes `contain`.
6. Icons are now decorative by default (hidden from screen readers). Add `accessibilityLabel` where an icon carries meaning.
7. Recolouring now also covers semi-transparent parts and multi-colour icons. Nothing changes unless you pass `color`, `tint` or `stroke`.
8. Nested `ios`, `android`, `build` and `artifacts` folders are now scanned (2.x skipped them at any depth). If you keep native modules with images inside the scanned folder, add `--ignore "**/android" --ignore "**/ios"` to the generate script.
9. Run the generator and commit the SVG files it normalized.

### From `react-native-svg-transformer` with manual imports

```tsx
// before
import HomeIcon from './icons/home.svg';

<HomeIcon width={24} height={24} fill="#E0245E" />;

// after
import { IconView } from 'react-native-typed-icons';

<IconView icon="home" size={24} color="#E0245E" />;
```

Keep the Metro config you already have. Install the package, add the `postinstall` script, and run the generator on the folder that holds your SVGs. You can migrate one screen at a time, because both ways work side by side.

## FAQ

**Do I have to regenerate after `yarn install`?**
Yes, because the generated file lives in `node_modules` and a reinstall removes it. That is what the `postinstall` script does. Run it manually (`yarn icons`) after you add, rename or remove an icon.

**What about CI?**
Install dependencies as usual. `postinstall` runs the generator, so type checking and builds see the icons. If your CI installs with `--ignore-scripts`, run `npx typed-icons generate src` as a step before type checking.

**Can I write the generated file somewhere else?**
Yes, with `--output <dir>`. `IconView` always reads the file inside the package, so with a custom output you import the generated `AppIcon` component from that folder yourself. It takes `type` instead of `icon` and has no aspect-ratio logic of `IconView`. I have not tested pnpm or other layouts where the package folder is a link into a shared store, so check that the generator writes where you expect before relying on it there.

**Monorepos?**
Run the generator where `react-native-typed-icons` is installed and point it at the folder with the icons. It resolves symlinks and writes into the real package folder, so the app that imports `IconView` has to resolve to that same copy.

**How do I test components that use `IconView` in Jest?**
The package ships TypeScript sources, so Jest has to transform it. Generate the icons before tests, map `.svg` imports to a stub and let `transformIgnorePatterns` pass the package through:

```js
// jest.config.js
module.exports = {
  preset: 'react-native',
  moduleNameMapper: {
    '\\.svg$': '<rootDir>/test/svgStub.js',
  },
  transformIgnorePatterns: [
    'node_modules/(?!(@react-native|react-native|react-native-svg|react-native-typed-icons)/)',
  ],
};
```

```js
// test/svgStub.js
const React = require('react');
const { View } = require('react-native');

module.exports = { __esModule: true, default: (props) => React.createElement(View, props) };
```

```json
{ "scripts": { "pretest": "typed-icons generate src" } }
```

**Why does the generator change my SVG files?**
To make one prop recolour the whole icon, colours have to sit on the root `<svg>` element. The rewrite is idempotent, so after you commit the result, the next runs touch nothing.

**Icons render blank, or the import is a number.**
Metro is not transforming SVGs. Recheck the Metro config and restart with `--reset-cache`.

**Every icon name is a TypeScript error (`Type '"home"' is not assignable to type 'never'`).**
The generator has not run yet, so the package still has its empty stub and `AppIconType` is `never`. Run `npx typed-icons generate <dir>`.

## Example app

The `example` folder has a Showcase screen with every kind of icon and a Bench screen that mounts 500 icons. From the repo root:

```sh
yarn install
yarn example install
yarn example generateIcons
yarn example pods
yarn example ios
yarn example android
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the development workflow.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

MIT
