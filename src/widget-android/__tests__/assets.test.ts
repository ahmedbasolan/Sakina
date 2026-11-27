/**
 * Every file the widget's config plugin bundles must exist, or prebuild fails
 * (and a missing font silently falls back to the default sans-serif).
 *
 * What this does NOT catch: whether a TTF is a real, licensed font, or how the
 * preview looks.
 */
import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.resolve(__dirname, '../../..');
const plugin = (JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8')).expo.plugins as unknown[]).find(
  (p) => Array.isArray(p) && p[0] === 'react-native-android-widget',
) as [string, { fonts: string[]; widgets: { previewImage: string }[] }];

describe('android widget assets', () => {
  it.each(plugin[1].fonts)('bundles %s as a real TrueType font', (file) => {
    const bytes = fs.readFileSync(path.join(ROOT, file));
    // TrueType files start with 0x00010000 (or 'true').
    expect([file, bytes.readUInt32BE(0) === 0x00010000 || bytes.toString('ascii', 0, 4) === 'true']).toEqual([file, true]);
  });

  it('has the preview image the widget picker shows', () => {
    const file = path.join(ROOT, plugin[1].widgets[0].previewImage);
    const bytes = fs.readFileSync(file);
    expect(bytes.toString('ascii', 1, 4)).toBe('PNG');
  });

  it('font file names match the fontFamily names the layout asks for', () => {
    const layout = fs.readFileSync(path.join(ROOT, 'src/widget-android/SakinaPathWidget.tsx'), 'utf8');
    for (const file of plugin[1].fonts) {
      expect(layout).toContain(`'${path.basename(file, '.ttf')}'`);
    }
  });
});
