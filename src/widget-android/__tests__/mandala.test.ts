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

  it('draws one lattice with its three rings (outer, middle, core) and no turned copy', () => {
    expect(count('<circle')).toBe(3);
    expect(svg).not.toContain('rotate(');
  });

  it('keeps the faint Home-screen opacity, not the stronger mockup one', () => {
    expect(svg).toContain(`stroke-opacity="${0.35 * 0.32}"`);
  });

  it('puts the centre 23 dp in from the top-right corner, as on iPhone', () => {
    expect(svg).toContain('cx="145" cy="23"');
  });
});
