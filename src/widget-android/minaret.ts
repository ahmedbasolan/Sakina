/**
 * The prayer widget's scene, "The minaret's shadow" (spec: docs/superpowers/
 * specs/2026-11-27-android-prayer-widget-design.md, "What it shows" and
 * "Look"). Ported from `minaret()` in
 * docs/superpowers/previews/live-activity/prayer-widget.html, Ahmed's chosen
 * mockup; the words are TextWidgets, not part of this SVG.
 *
 * Mosques kept time with sundials: noon when a shadow is shortest, Asr by the
 * length of a shadow, Maghrib at sunset. A minaret stands on the horizon, the
 * sun sits where it will be at the coming prayer (illustrative, not the real
 * solar position) and the minaret's shadow is laid on the ground as a gold
 * rule. The Asr rule is the app's own (adhan `SolarTime.afternoon`): the noon
 * shadow plus one minaret length, plus two for a Hanafi Asr setting.
 *
 * Flat fills and hairlines only, for AndroidSVG 1.4: no radialGradient, no
 * filter, no blur (Ahmed: "not generic, ai slop").
 */
import type { PrayerWidgetState } from '../services/widget/prayerTimeline';
import type { WidgetBox } from './fit';
import { prayerHorizon, SMALL_WIDTH } from './prayerFit';

const GOLD = '#D4AF37';
const CREAM = '#F5EDE3';
const INK = '#040810';
const GROUND = '#050a13';
/** The mockup's reference size; the scene scales from it. */
const REF = { width: 164, height: 180 } as const;
/** The faint ground marks (the shadow, Fajr's first-light edge): cream at 30%. */
const SHADOW_OPACITY = 0.3;
const SHADOW_STROKE = `stroke="${CREAM}" stroke-opacity="${SHADOW_OPACITY}"`;
/** The noon shadow, in minaret heights (illustrative). */
const NOON_SHADOW = 0.25;

type Sky = 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';
const SKIES: Record<Sky, Array<[number, string]>> = {
  Fajr: [[0, '#04080f'], [0.72, '#0c1830'], [1, '#2a3550']],
  // Daytime ("B · Bright day", Ahmed 2026-11-30: the earlier navy skies "feel
  // like it is still night time"). The words sit on the dark ground strip.
  Dhuhr: [[0, '#3a76ad'], [1, '#9cc4e2']],
  Asr: [[0, '#3c6c98'], [0.65, '#8fb0c8'], [1, '#e0c393']],
  Maghrib: [[0, '#08111f'], [0.65, '#1c2236'], [1, '#5a3a2a']],
  Isha: [[0, '#03070d'], [1, '#0a1628']],
};
/** [x, y, r] at the reference size. */
const STARFIELD: Array<[number, number, number]> = [
  [18, 26, 0.7], [44, 14, 0.5], [66, 40, 0.6], [101, 19, 0.5], [138, 34, 0.7],
  [150, 70, 0.5], [27, 62, 0.45], [124, 58, 0.45], [84, 66, 0.4],
];
/** Where along its arc the sun stands at each prayer (none at Fajr or Isha). */
const SUN_AT: Partial<Record<Sky, number>> = { Dhuhr: 0.5, Asr: 0.76, Maghrib: 1 };

const f = (n: number) => n.toFixed(1);

function linearGradient(id: string, stops: Array<[number, string, number?]>, horizontal = false): string {
  const dir = horizontal ? 'x1="0" y1="0" x2="1" y2="0"' : 'x1="0" y1="0" x2="0" y2="1"';
  return `<linearGradient id="${id}" ${dir}>${stops
    .map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`)
    .join('')}</linearGradient>`;
}

export function minaretSvg(state: PrayerWidgetState, box: WidgetBox): string {
  const { width: w, height: h } = box;
  const small = w < SMALL_WIDTH;
  const message = state.kind !== 'prayer';
  const sky: Sky = state.kind === 'prayer' ? state.name : 'Isha';
  const k = Math.min(w / REF.width, h / REF.height);
  const HZ = prayerHorizon(state, box);
  const bx = Math.round(w * (small ? 0.8 : 0.61));
  const u = k * (message ? 0.62 : 1);
  const mh = 62 * u;

  // The sun's daily path: a quadratic arc from horizon to horizon.
  const apex = h * 0.15;
  const P0: [number, number] = [8, HZ];
  const C: [number, number] = [w / 2, 2 * apex - HZ];
  const P2: [number, number] = [w - 8, HZ];
  const at = (t: number): [number, number] => [
    (1 - t) ** 2 * P0[0] + 2 * (1 - t) * t * C[0] + t * t * P2[0],
    (1 - t) ** 2 * P0[1] + 2 * (1 - t) * t * C[1] + t * t * P2[1],
  ];

  const defs: string[] = [linearGradient('sky', SKIES[sky])];
  const stars = (opacity: number) =>
    STARFIELD.map(
      ([x, y, r]) => `<circle cx="${f((x * w) / REF.width)}" cy="${f((y * h) / REF.height)}" r="${r}" fill="${CREAM}" opacity="${opacity}"/>`,
    ).join('');
  const night = sky === 'Isha' || sky === 'Fajr' ? stars(sky === 'Isha' ? 0.6 : 0.35) : '';
  const arc = message
    ? ''
    : `<path d="M${P0[0]},${P0[1]} Q${f(C[0])},${f(C[1])} ${P2[0]},${P2[1]}" fill="none" stroke="${CREAM}" stroke-opacity="0.22" stroke-width="0.8" stroke-dasharray="1 4"/>`;

  let sun = '';
  const sunT = message ? undefined : SUN_AT[sky];
  if (sunT !== undefined) {
    const [sx, sy] = at(sunT);
    sun =
      `<circle cx="${f(sx)}" cy="${f(sy)}" r="${f(10 * k)}" fill="none" stroke="${GOLD}" stroke-opacity="0.35" stroke-width="0.7"/>` +
      `<circle cx="${f(sx)}" cy="${f(sy)}" r="${f(5.5 * k)}" fill="${GOLD}"/>`;
  }

  // The shadow is a faint cream mark on the ground, not gold (2026-11-30,
  // Ahmed: a gold shadow beside the next-prayer bar read as "2 progress bar";
  // he chose "B · Faint shadow"). The bar under the time is the only gold line.
  const rule = (x1: number, x2: number, tick: boolean) =>
    `<line x1="${f(x1)}" y1="${HZ + 3}" x2="${f(x2)}" y2="${HZ + 3}" ${SHADOW_STROKE} stroke-width="1.2"/>` +
    (tick ? `<line x1="${f(x2)}" y1="${HZ}" x2="${f(x2)}" y2="${HZ + 6}" ${SHADOW_STROKE} stroke-width="1"/>` : '');

  let shadow = '';
  let dawn = '';
  if (state.kind === 'prayer') {
    if (sky === 'Dhuhr') shadow = rule(bx, bx - NOON_SHADOW * mh, false);
    if (sky === 'Asr') {
      const end = bx - (NOON_SHADOW + state.asrShadow) * mh;
      // Too long for the widget (Hanafi on a small box): it runs off the edge, no tick.
      shadow = end >= 2 ? rule(bx, end, true) : rule(bx, 0, false);
    }
    if (sky === 'Maghrib') {
      defs.push(linearGradient('dusk', [[0, CREAM, 0], [1, CREAM, SHADOW_OPACITY]], true));
      shadow = `<rect x="0" y="${HZ + 2.4}" width="${bx}" height="1.2" fill="url(#dusk)"/>`;
    }
    if (sky === 'Fajr') {
      defs.push(linearGradient('dawn', [[0, GOLD, 0], [1, GOLD, 0.28]]));
      dawn =
        `<rect x="0" y="${f(HZ - 14 * k)}" width="${f(w * 0.58)}" height="${f(14 * k)}" fill="url(#dawn)"/>` +
        `<line x1="0" y1="${f(HZ - 0.6)}" x2="${f(w * 0.5)}" y2="${f(HZ - 0.6)}" ${SHADOW_STROKE} stroke-width="1.1"/>`;
    }
  }

  const y = (d: number) => f(HZ - d * u);
  const x = (d: number) => f(bx + d * u);
  const tower =
    `<line x1="${x(0)}" y1="${y(60)}" x2="${x(0)}" y2="${y(66)}" stroke="${INK}" stroke-width="1"/>` +
    `<path d="M${x(-5)} ${HZ} L${x(-5)} ${y(40)} L${x(-8)} ${y(40)} L${x(-8)} ${y(44)} L${x(8)} ${y(44)} L${x(8)} ${y(40)} L${x(5)} ${y(40)} L${x(5)} ${HZ} Z ` +
    `M${x(-3.5)} ${y(44)} L${x(-3.5)} ${y(52)} L${x(3.5)} ${y(52)} L${x(3.5)} ${y(44)} Z M${x(-4)} ${y(52)} Q${x(0)} ${y(62)} ${x(4)} ${y(52)} Z" fill="${INK}"/>` +
    `<path d="M${x(-26)} ${HZ} L${x(-26)} ${y(10)} Q${x(-16)} ${y(24)} ${x(-6)} ${y(10)} L${x(-6)} ${HZ} Z" fill="${INK}"/>`;
  // A message hides the minaret where its words would reach it.
  const showTower = !(message && small);

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<defs>${defs.join('')}</defs>` +
    `<rect width="${w}" height="${h}" fill="url(#sky)"/>${night}${arc}${sun}${dawn}` +
    `<rect x="0" y="${HZ}" width="${w}" height="${h - HZ}" fill="${GROUND}"/>` +
    `<line x1="0" y1="${HZ}" x2="${w}" y2="${HZ}" stroke="${CREAM}" stroke-opacity="0.12" stroke-width="0.6"/>` +
    `${showTower ? tower : ''}${shadow}</svg>`
  );
}
