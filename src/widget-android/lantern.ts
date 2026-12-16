/**
 * The lantern the prayer row is drawn from (spec: docs/superpowers/specs/
 * 2026-12-16-android-widget-redesign-design.md, "Lantern row").
 *
 * Five lanterns, one per prayer. The one for the prayer being shown is lit;
 * every other is ONE glyph, byte for byte (Ahmed, 2026-12-16: the first
 * drawing gave passed and upcoming prayers different icons and it read as
 * two different marks). There is deliberately no passed/upcoming difference:
 * a faded lantern after its prayer could read as a missed one.
 *
 * Ported from `lantern()` in docs/superpowers/previews/android-widget/
 * lantern-row.html. It is a flat stand-in, not the brand lantern in
 * assets/icon.png. Flat fills only, for AndroidSVG 1.4.
 */
import type { Salah } from '../../supabase/functions/_shared/liveActivityPlan';

export const LANTERN_ORDER: readonly Salah[] = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

export const LANTERN_INITIALS: Record<Salah, string> = { Fajr: 'F', Dhuhr: 'D', Asr: 'A', Maghrib: 'M', Isha: 'I' };

/** Width over height of the glyph's viewBox. */
export const LANTERN_ASPECT = 12 / 15;

const GOLD = '#D4AF37';
const CREAM = '#F3EBDD';
const NAVY = '#07111E';
const WINDOW = '#FFF1C2';

/** Which of the five lanterns is lit for the prayer being shown. */
export function litIndex(name: Salah): number {
  return LANTERN_ORDER.indexOf(name);
}

/** One lantern as a complete svg: lit (gold, pale window) or resting (cream at 50%, navy window). */
export function lanternSvg(lit: boolean): string {
  const body = lit ? GOLD : CREAM;
  const bodyOpacity = lit ? 1 : 0.5;
  const window = lit ? WINDOW : NAVY;
  const windowOpacity = lit ? 1 : 0.9;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="15" viewBox="0 0 12 15">` +
    `<g fill="${body}" fill-opacity="${bodyOpacity}">` +
    `<circle cx="6" cy="1.1" r="1.1"/><path d="M2.4 5.2 6 2.3 9.6 5.2Z"/>` +
    `<rect x="2.6" y="5.2" width="6.8" height="8" rx="1.6"/><rect x="3.6" y="13.2" width="4.8" height="1.7" rx="0.7"/></g>` +
    `<rect x="4.5" y="6.7" width="3" height="4.9" rx="1.5" fill="${window}" fill-opacity="${windowOpacity}"/>` +
    `</svg>`
  );
}
