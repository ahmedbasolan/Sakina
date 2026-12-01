/**
 * The prayer widget's scene (spec: docs/superpowers/specs/
 * 2026-11-27-android-prayer-widget-design.md, "What it shows" and "Look").
 *
 * What this does NOT catch: whether the scene looks right. AndroidSVG draws
 * it on the phone; these only pin the rules the design states in words.
 */
import { PRAYER_COPY, PRAYER_URLS, type PrayerWidgetState } from '../../services/widget/prayerTimeline';
import type { Salah } from '../../../supabase/functions/_shared/liveActivityPlan';
import type { WidgetBox } from '../fit';
import { minaretSvg } from '../minaret';

const prayer = (name: Salah, asrShadow: 1 | 2 = 1): PrayerWidgetState => ({ kind: 'prayer', name, time: '15:22', asrShadow, url: PRAYER_URLS.prayer });
const NAMES: Salah[] = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
const MESSAGES: PrayerWidgetState[] = [
  { kind: 'locked', kicker: PRAYER_COPY.lockedKicker, text: PRAYER_COPY.lockedText, url: PRAYER_URLS.pro },
  { kind: 'noTimes', text: PRAYER_COPY.noTimes },
  { kind: 'noLocation', text: PRAYER_COPY.noLocation },
];
const ALL = [...NAMES.map((n) => prayer(n)), prayer('Asr', 2), ...MESSAGES];
const SAMSUNG: WidgetBox = { width: 164, height: 180 };
const SMALL: WidgetBox = { width: 110, height: 110 };
const GOLD = '#D4AF37';
const INK = '#040810';

/** Every <line> as numbers. */
const lines = (svg: string) =>
  [...svg.matchAll(/<line ([^>]*)\/>/g)].map((m) => {
    const a = (k: string) => Number(new RegExp(`${k}="([^"]+)"`).exec(m[1])?.[1]);
    return {
      x1: a('x1'), y1: a('y1'), x2: a('x2'), y2: a('y2'),
      gold: m[1].includes(GOLD),
      // The minaret's shadow: a faint cream ground mark (2026-11-30, "B · Faint shadow").
      shadow: m[1].includes('stroke="#F5EDE3" stroke-opacity="0.3"'),
    };
  });

describe('minaretSvg', () => {
  it('never glows', () => {
    for (const state of ALL) {
      for (const box of [SAMSUNG, SMALL]) {
        expect(minaretSvg(state, box)).not.toMatch(/radialGradient|filter|blur/i);
      }
    }
  });

  it('no NaN', () => {
    for (const state of ALL) {
      for (const box of [SAMSUNG, SMALL, { width: 128, height: 150 }, { width: 320, height: 320 }]) {
        expect(minaretSvg(state, box)).not.toMatch(/NaN|undefined|Infinity/);
      }
    }
  });

  it('is drawn at the box size', () => {
    expect(minaretSvg(prayer('Asr'), SAMSUNG)).toMatch(/^<svg [^>]*width="164" height="180" viewBox="0 0 164 180"/);
  });

  it('standard Asr ends in a tick; Hanafi runs off the edge', () => {
    const goldRules = (svg: string) => lines(svg).filter((l) => l.shadow && l.y1 === l.y2);
    const ticks = (svg: string) => lines(svg).filter((l) => l.shadow && l.x1 === l.x2);

    const standard = minaretSvg(prayer('Asr', 1), SAMSUNG);
    const [rule] = goldRules(standard);
    expect(rule.x2).toBeGreaterThanOrEqual(2);
    expect(ticks(standard)).toHaveLength(1);
    expect(ticks(standard)[0].x1).toBe(rule.x2);

    const hanafi = minaretSvg(prayer('Asr', 2), SAMSUNG);
    expect(goldRules(hanafi)[0].x2).toBe(0);
    expect(ticks(hanafi)).toHaveLength(0);
  });

  it('the Hanafi shadow is one minaret length longer where both fit', () => {
    const wide: WidgetBox = { width: 320, height: 180 };
    const length = (s: 1 | 2) => {
      const [rule] = lines(minaretSvg(prayer('Asr', s), wide)).filter((l) => l.shadow && l.y1 === l.y2);
      return rule.x1 - rule.x2;
    };
    // Noon shadow 0.25 + 1 (standard) or + 2 (Hanafi) minaret heights.
    expect(length(2) / length(1)).toBeCloseTo(2.25 / 1.25, 1);
  });

  it('Dhuhr marks a short noon shadow without a tick', () => {
    const svg = minaretSvg(prayer('Dhuhr'), SAMSUNG);
    const shadow = lines(svg).filter((l) => l.shadow);
    expect(shadow).toHaveLength(1);
    expect(shadow[0].x1 - shadow[0].x2).toBeGreaterThan(0);
  });

  // 2026-11-30, Ahmed: "there are 2 progress bar now. one below the mosque and
  // pillar". He chose "B · Faint shadow": the bar under the time is the only
  // gold line; the shadow and Fajr's first light are faint marks on the ground.
  it('the bar is the only gold line: the scene draws no gold line', () => {
    for (const name of NAMES) {
      for (const s of [1, 2] as const) {
        const svg = minaretSvg(prayer(name, s), SAMSUNG);
        expect([name, s, lines(svg).filter((l) => l.gold).length]).toEqual([name, s, 0]);
      }
    }
    // Maghrib's shadow is a fading rect, not a line: its gradient is faint cream too.
    const maghrib = minaretSvg(prayer('Maghrib'), SAMSUNG);
    expect(maghrib).toContain('stop-color="#F5EDE3" stop-opacity="0.3"');
    expect(maghrib).not.toContain('stop-color="#D4AF37" stop-opacity="0.9"');
  });

  it('no sun before Fajr or Isha', () => {
    for (const name of ['Fajr', 'Isha'] as Salah[]) {
      expect(minaretSvg(prayer(name), SAMSUNG)).not.toMatch(new RegExp(`<circle[^>]*fill="${GOLD}"`));
    }
    for (const name of ['Dhuhr', 'Asr', 'Maghrib'] as Salah[]) {
      expect(minaretSvg(prayer(name), SAMSUNG)).toMatch(new RegExp(`<circle[^>]*fill="${GOLD}"`));
    }
  });

  // 2026-11-30, Ahmed: the old Dhuhr/Asr skies "feel like it is still night
  // time"; he picked "B · Bright day".
  it('Dhuhr and Asr are daytime skies', () => {
    const dhuhr = minaretSvg(prayer('Dhuhr'), SAMSUNG);
    for (const c of ['#3a76ad', '#9cc4e2']) expect(dhuhr).toContain(`stop-color="${c}"`);
    const asr = minaretSvg(prayer('Asr'), SAMSUNG);
    for (const c of ['#3c6c98', '#8fb0c8', '#e0c393']) expect(asr).toContain(`stop-color="${c}"`);
    expect(minaretSvg(prayer('Isha'), SAMSUNG)).toContain('stop-color="#03070d"');
  });

  it("the picker preview uses the widget's Dhuhr sky", () => {
    const fs = jest.requireActual<typeof import('fs')>('fs');
    const path = jest.requireActual<typeof import('path')>('path');
    const script = fs.readFileSync(path.resolve(__dirname, '../../../scripts/build-android-prayer-widget-preview.mjs'), 'utf8');
    for (const c of ['#3a76ad', '#9cc4e2']) expect(script).toContain(`stop-color="${c}"`);
  });

  it('no gold in a message scene', () => {
    for (const state of MESSAGES) expect(minaretSvg(state, SAMSUNG)).not.toContain(GOLD);
  });

  it('messages leave the minaret out below 140 dp', () => {
    for (const state of MESSAGES) {
      expect(minaretSvg(state, SMALL)).not.toContain(`fill="${INK}"`);
      expect(minaretSvg(state, SAMSUNG)).toContain(`fill="${INK}"`);
    }
  });

  it('the minaret moves right below 140 dp', () => {
    const towerX = (svg: string) => Number(/<line x1="([^"]+)"[^>]*stroke="#040810"/.exec(svg)?.[1]);
    expect(towerX(minaretSvg(prayer('Asr'), SAMSUNG))).toBe(Math.round(164 * 0.61));
    expect(towerX(minaretSvg(prayer('Asr'), SMALL))).toBe(Math.round(110 * 0.8));
  });
});
