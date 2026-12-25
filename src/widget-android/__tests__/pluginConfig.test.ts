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

// Spec: docs/superpowers/specs/2026-12-16-android-widget-redesign-design.md, "Widget identity and existing installs".
const SAKINA = {
  name: 'SakinaPrayer',
  label: 'Sakina',
  description: 'The next prayer, and your day with Sakina.',
  minWidth: '110dp',
  minHeight: '110dp',
  targetCellWidth: 4,
  targetCellHeight: 2,
  resizeMode: 'horizontal|vertical',
  // Prayer times and the user's day say roughly where and how someone lives: never on the Lock Screen.
  // widgetCategory is a set of FLAGS: 'not_keyguard' alone (0x8) carries no home-screen
  // bit (0x1), and launchers list only providers with that bit, so the widget would never appear.
  widgetCategory: 'home_screen|not_keyguard',
  // Android's minimum: prayer-time switches can be up to ~30 min late (Ahmed, 2026-11-27).
  updatePeriodMillis: 1800000,
  previewImage: './assets/widget/widget-preview.png',
};

describe('android widget plugin config', () => {
  it('declares the one widget, then the earlier name kept as an alias', () => {
    expect(widgetPlugin()?.widgets.map((w) => w.name)).toEqual(['SakinaPrayer', 'SakinaPath']);
  });

  it('declares the resizable widget, 4×2 by default, with the agreed options', () => {
    expect(widgetPlugin()?.widgets[0]).toEqual(SAKINA);
  });

  // An earlier install may have placed "Your path" (SakinaPath) or the prayer widget. The plugin
  // cannot hide a provider from the picker, so the alias is the same widget under an honest label.
  it('keeps SakinaPath as the same widget, labelled as the earlier version', () => {
    expect(widgetPlugin()?.widgets[1]).toEqual({
      ...SAKINA,
      name: 'SakinaPath',
      label: 'Sakina (earlier version)',
      // Anyone who adds this from the picker would lose it when the alias is dropped: steer them to the other entry.
      description: "For widgets added before this update. Add 'Sakina' instead.",
    });
  });

  it('bundles the Quran and serif fonts', () => {
    expect(widgetPlugin()?.fonts).toEqual([
      './assets/widget/fonts/AmiriQuran-Regular.ttf',
      './assets/widget/fonts/NotoSerif-Regular.ttf',
      './assets/widget/fonts/NotoSerif-SemiBold.ttf',
      './assets/widget/fonts/NotoSerif-Italic.ttf',
    ]);
  });

  it('pins the library to the exact version that was read', () => {
    expect(read('package.json').dependencies['react-native-android-widget']).toBe('0.26.0');
  });
});
