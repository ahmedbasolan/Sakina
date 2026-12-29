/**
 * The lantern glyph the prayer row is drawn from (spec: docs/superpowers/specs/
 * 2026-12-16-android-widget-redesign-design.md, "Lantern row").
 *
 * What this does NOT catch: how the glyph looks, or whether it matches the
 * brand lantern in assets/icon.png (it is a flat stand-in, ported from the mockup).
 */
import { LANTERN_INITIALS, LANTERN_ORDER, lanternSvg, litIndex } from '../lantern';

describe('lantern row glyph', () => {
  it('runs in prayer order with one initial each', () => {
    expect(LANTERN_ORDER).toEqual(['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']);
    expect(LANTERN_ORDER.map((n) => LANTERN_INITIALS[n]).join(' ')).toBe('F D A M I');
  });

  it('lights the lantern of the prayer being shown (Fajr after Isha is the first)', () => {
    expect(LANTERN_ORDER.map(litIndex)).toEqual([0, 1, 2, 3, 4]);
  });

  it('draws every resting lantern identically', () => {
    expect(lanternSvg(false)).toBe(lanternSvg(false));
  });

  it('lights one with the gold body and the pale window, and the others with neither', () => {
    expect(lanternSvg(true)).toContain('#D4AF37');
    expect(lanternSvg(true)).toContain('#FFF1C2');
    expect(lanternSvg(false)).not.toContain('#FFF1C2');
    expect(lanternSvg(false)).not.toContain('#D4AF37');
  });

  it('draws the resting lantern filled at half opacity, never as an outline', () => {
    const resting = lanternSvg(false);
    expect(resting).toContain('fill-opacity="0.5"');
    expect(resting).not.toContain('fill="none"');
    expect(resting).not.toContain('stroke=');
  });

  it('is a complete 12 by 15 svg without NaN', () => {
    for (const lit of [true, false]) {
      const svg = lanternSvg(lit);
      expect(svg.startsWith('<svg')).toBe(true);
      expect(svg).toContain('viewBox="0 0 12 15"');
      expect(svg).not.toContain('NaN');
    }
  });
});
