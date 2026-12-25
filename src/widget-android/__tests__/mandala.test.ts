/**
 * The Home mandala behind the widget, reduced to ONE web (Ahmed, 2026-12-16:
 * "too many webs"). Spec: docs/superpowers/specs/2026-12-16-android-widget-
 * redesign-design.md, "Mandala".
 *
 * What this does NOT catch: whether it reads as the Home screen's mandala once
 * drawn on the phone.
 */
import { mandalaSvg } from '../mandala';

const svg = mandalaSvg({ width: 168, height: 186 });
const count = (needle: string | RegExp) => (svg.match(needle instanceof RegExp ? needle : new RegExp(needle, 'g')) ?? []).length;

describe('mandalaSvg', () => {
  it('draws one {12/3} web: twelve chords, no {12/4} web', () => {
    const paths = svg.match(/<path d="([^"]+)"/g) ?? [];
    expect(paths).toHaveLength(1);
    expect(count(/M /g)).toBe(12);
  });

  it('draws the outer ring and the core, no middle ring and no turned copy', () => {
    expect(count('<circle')).toBe(2);
    expect(svg).not.toContain('rotate(');
  });

  it('draws at the strength of the approved mockup: rings 0.25, web 0.13', () => {
    expect(svg.match(/<circle [^>]*stroke-opacity="0\.25"/g)).toHaveLength(2);
    expect(svg).toMatch(/<path [^>]*stroke-opacity="0\.13"/);
  });

  it('puts the centre 23 dp in from the top-right corner, as on iPhone', () => {
    expect(svg).toContain('cx="145" cy="23"');
  });
});
