/**
 * The home screen's mandala for the Android widget, as an SVG string the
 * size of the whole widget. The Home screen's geometry (and the iPhone
 * widget's `CardMandala`, targets/live-activity/LiveActivityStyle.swift),
 * reduced to ONE {12/3} web, the outer ring, the middle ring and the core:
 * the two-lattice version was "too many webs" (Ahmed, 2026-12-16). Faint
 * gold, its centre just inside the top-right corner as on iPhone.
 */
import type { WidgetBox } from './fit';

/** Diameter of the outer lattice, dp (as on iPhone). */
const SIZE = 170;
/** Centre offset from the top-right corner: the iPhone's frame + offset(62, -62). */
const FROM_CORNER = SIZE / 2 - 62;
const GOLD = '#D4AF37';

function lattice(cx: number, cy: number, diameter: number, opacity: number): string {
  const r = (diameter / 2) * 0.96;
  const chords: string[] = [];
  for (let i = 0; i < 12; i++) {
    const a1 = (i * Math.PI * 2) / 12 - Math.PI / 2;
    const a2 = ((i + 3) * Math.PI * 2) / 12 - Math.PI / 2;
    const p = (a: number) => `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
    chords.push(`M ${p(a1)} L ${p(a2)}`);
  }
  const rings = [1, 0.5, 0.18]
    .map((k) => `<circle cx="${cx}" cy="${cy}" r="${(r * k).toFixed(2)}" />`)
    .join('');
  return `<g stroke="${GOLD}" stroke-opacity="${opacity}" stroke-width="0.6" fill="none"><path d="${chords.join(' ')}" />${rings}</g>`;
}

export function mandalaSvg(box: WidgetBox): string {
  const w = Math.round(box.width);
  const h = Math.round(box.height);
  const cx = w - FROM_CORNER;
  const cy = FROM_CORNER;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    lattice(cx, cy, SIZE, 0.35 * 0.32) +
    `</svg>`
  );
}
