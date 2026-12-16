/**
 * The four button icons, 16 × 16 outlines ported from the mockup
 * (docs/superpowers/previews/android-widget/lantern-row.html): a heart for
 * Check in, a pencil for Reflect, a compass for Journey, an open book for Verse.
 * Flat strokes only, for AndroidSVG 1.4.
 */
import type { ButtonId } from './widgetLayout';

const PATHS: Record<ButtonId, string> = {
  checkIn: 'M8 13.4S2.6 10.1 2.6 6.3A2.9 2.9 0 0 1 8 4.8a2.9 2.9 0 0 1 5.4 1.5C13.4 10.1 8 13.4 8 13.4Z',
  reflect: 'M3 13l.7-2.9 6.8-6.8a1.2 1.2 0 0 1 1.7 0l.4.4a1.2 1.2 0 0 1 0 1.7L5.8 12.3Z',
  journey: 'M8 2.2a5.8 5.8 0 1 0 0 11.6A5.8 5.8 0 0 0 8 2.2Zm2.6 3.2L9.1 9.1 5.4 10.6 6.9 6.9Z',
  verse: 'M2.4 3.6h4a1.6 1.6 0 0 1 1.6 1.6v7.9a1.2 1.2 0 0 0-1.2-1.2H2.4ZM13.6 3.6h-4A1.6 1.6 0 0 0 8 5.2v7.9a1.2 1.2 0 0 1 1.2-1.2h4.4Z',
};

/** The icon as a complete svg, stroked in `color`. */
export function buttonIconSvg(id: ButtonId, color: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">` +
    `<path d="${PATHS[id]}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linejoin="round"/></svg>`
  );
}
