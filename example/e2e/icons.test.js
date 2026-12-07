/* Detox e2e: verifies the generated AppIcon components render on screen.
 *
 * Each icon in the Showcase screen carries a testID set directly on IconView;
 * RN maps it to the native accessibilityIdentifier, so Detox `by.id()` resolves it.
 */
describe('AppIcon rendering', () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true });
  });

  it('renders all icons (fill, stroke, both, raster, sizes)', async () => {
    const ids = [
      'fill',
      'stroke',
      'both',
      'png',
      'jpg',
      'size',
      'width',
      'height',
    ];
    for (const id of ids) {
      await expect(element(by.id(`example.showcase.icon.${id}`))).toBeVisible();
    }
  });

  it('captures a screenshot of the icon screen', async () => {
    await device.takeScreenshot('icons-screen');
  });
});
