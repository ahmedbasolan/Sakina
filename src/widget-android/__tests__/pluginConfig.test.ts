/**
 * The Android widget's declaration lives in app.json, read by the
 * react-native-android-widget config plugin at prebuild. A wrong value here
 * only shows up on a phone, so it is pinned (spec:
 * docs/superpowers/specs/2026-11-27-android-widget-design.md).
 *
 * What this does NOT catch: whether the plugin accepts these options at
 * prebuild, or how the launcher sizes the widget.
 */
import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.resolve(__dirname, '../../..');
const read = (p: string) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

function widgetPlugin() {
  const plugins: unknown[] = read('app.json').expo.plugins;
  const entry = plugins.find((p) => Array.isArray(p) && p[0] === 'react-native-android-widget') as
    | [string, { fonts: string[]; widgets: Record<string, unknown>[] }]
    | undefined;
  return entry?.[1];
}

describe('android widget plugin config', () => {
  it('declares exactly one widget with the agreed options', () => {
    const options = widgetPlugin();
    expect(options?.widgets).toEqual([
      {
        name: 'SakinaPath',
        label: 'Sakina',
        description: 'Your day with Sakina: check-in, Journey and reflection.',
        minWidth: '110dp',
        minHeight: '110dp',
        targetCellWidth: 2,
        targetCellHeight: 2,
        resizeMode: 'none',
        // On the Home Screen, never on the Lock Screen (it would show the user's day
        // to anyone holding the phone). widgetCategory is a set of FLAGS:
        // 'not_keyguard' alone (0x8) carries no home-screen bit (0x1), and launchers
        // list only providers with that bit — the widget would never appear.
        widgetCategory: 'home_screen|not_keyguard',
        // Android's minimum: prayer-time switches can be up to ~30 min late (Ahmed, 2026-11-27).
        updatePeriodMillis: 1800000,
        previewImage: './assets/widget/preview.png',
      },
    ]);
  });

  it('bundles the Quran and serif fonts', () => {
    expect(widgetPlugin()?.fonts).toEqual([
      './assets/widget/fonts/AmiriQuran-Regular.ttf',
      './assets/widget/fonts/NotoSerif-Regular.ttf',
      './assets/widget/fonts/NotoSerif-Italic.ttf',
    ]);
  });

  it('pins the library to the exact version that was read', () => {
    expect(read('package.json').dependencies['react-native-android-widget']).toBe('0.26.0');
  });
});
