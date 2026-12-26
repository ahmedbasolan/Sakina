/**
 * The home screen's mandala for the Android widget, as an SVG string the
 * size of the whole widget. The Home screen's geometry (and the iPhone
 * widget's `CardMandala`, targets/live-activity/LiveActivityStyle.swift),
 * reduced to ONE {12/3} web, the outer ring and the core: the two-lattice
 * version was "too many webs" (Ahmed, 2026-12-16). Drawn at the approved
 * mockup's strength, because at the Home screen's own (0.11, where two webs
 * overlap) a single web could barely be seen (Ahmed, 2026-12-25). Its centre
 * is just inside the top-right corner as on iPhone. The 2×2 has its own, smaller
 * one on the corner itself: at the 4×2's size its lines crossed the time (seen on
 * a Samsung, 2026-12-26).
 */
import type { WidgetBox } from './fit';
import { WIDE_FROM } from './widgetLayout';

/** Diameter of the outer lattice and its centre's distance in from the top-right corner, dp. */
const WIDE = { size: 170, inset: 23 }; // the iPhone's frame + offset(62, -62)
const SMALL = { size: 116, inset: 0 };
const GOLD = '#D4AF37';
const RING_OPACITY = 0.25;
const WEB_OPACITY = 0.13;

function lattice(cx: number, cy: number, diameter: number): string {
  const r = (diameter / 2) * 0.96;
  const chords: string[] = [];
  for (let i = 0; i < 12; i++) {
    const a1 = (i * Math.PI * 2) / 12 - Math.PI / 2;
    const a2 = ((i + 3) * Math.PI * 2) / 12 - Math.PI / 2;
    const p = (a: number) => `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
    chords.push(`M ${p(a1)} L ${p(a2)}`);
  }
  const rings = [1, 0.18]
    .map((k) => `<circle cx="${cx}" cy="${cy}" r="${(r * k).toFixed(2)}" stroke-opacity="${RING_OPACITY}" />`)
    .join('');
  return `<g stroke="${GOLD}" stroke-width="0.6" fill="none"><path d="${chords.join(' ')}" stroke-opacity="${WEB_OPACITY}" />${rings}</g>`;
}

export function mandalaSvg(box: WidgetBox): string {
  const w = Math.round(box.width);
  const h = Math.round(box.height);
  const { size, inset } = box.width >= WIDE_FROM ? WIDE : SMALL;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    lattice(w - inset, inset, size) +
    `</svg>`
  );
}
