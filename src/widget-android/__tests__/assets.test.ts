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

  it.each(plugin[1].widgets.map((w) => [w.previewImage]))('has the preview image the widget picker shows: %s', (image) => {
    const bytes = fs.readFileSync(path.join(ROOT, image));
    expect(bytes.toString('ascii', 1, 4)).toBe('PNG');
  });

  it('the prayer preview is a 510 x 510 PNG (170 dp at 3x)', () => {
    const bytes = fs.readFileSync(path.join(ROOT, 'assets/widget/prayer-preview.png'));
    expect(bytes.toString('ascii', 1, 4)).toBe('PNG');
    // IHDR: width and height are the big-endian words at bytes 16 and 20.
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([510, 510]);
  });

  it('font file names match the fontFamily names the layout asks for', () => {
    const layout = fs.readFileSync(path.join(ROOT, 'src/widget-android/SakinaPathWidget.tsx'), 'utf8');
    for (const file of plugin[1].fonts) {
      expect(layout).toContain(`'${path.basename(file, '.ttf')}'`);
    }
  });

  it('the prayer widget asks only for bundled fonts', () => {
    const layout = fs.readFileSync(path.join(ROOT, 'src/widget-android/SakinaPrayerWidget.tsx'), 'utf8');
    const bundled = plugin[1].fonts.map((f) => path.basename(f, '.ttf'));
    const asked = [...layout.matchAll(/'(NotoSerif-[A-Za-z]+|AmiriQuran-[A-Za-z]+)'/g)].map((m) => m[1]);
    expect(asked.length).toBeGreaterThan(0);
    for (const font of asked) expect(bundled).toContain(font);
  });
});
