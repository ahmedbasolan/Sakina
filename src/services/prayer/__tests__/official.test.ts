/**
 * The fitted formulas against the published tables. Fixtures and the town
 * coordinates come from github.com/ahmedabdelhadyit-bit/official-prayer-methods
 * (MIT, see ../official.ts).
 */
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { computePrayerDay } from '../computeTimes';
import { MethodId } from '../../../types';

const NAMES = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const;

const fixture = (f: string) =>
  readFileSync(resolve(__dirname, 'fixtures', f), 'utf8').trim().split(/\r?\n/);

/** Minutes after midnight of "HH:MM", "HHMM" or "H:MMp". */
function minutes(s: string): number {
  const [, h, m, pm] = /^(\d{1,2}):?(\d{2})(p?)$/.exec(s)!;
  return (pm && Number(h) < 12 ? Number(h) + 12 : Number(h)) * 60 + Number(m);
}

/** How far each computed time is from the table, in `offsetHours` from UTC. */
function misses(
  method: MethodId,
  place: { lat: number; lon: number; elevation?: number },
  offsetHours: number,
  day: { y: number; m: number; d: number },
  official: string[],
): string[] {
  const t = computePrayerDay({ ...place, day, method, madhab: 'standard' });
  return NAMES.flatMap((n, i) => {
    const local = new Date(t[n].getTime() + offsetHours * 3_600_000);
    const off = local.getUTCHours() * 60 + local.getUTCMinutes() - minutes(official[i]);
    return Math.abs(off) <= 1 ? [] : [`${day.y}-${day.m}-${day.d} ${n} ${off}`];
  });
}

describe('UAE', () => {
  it.each(['gaiae-masfah-2026.txt', 'gaiae-masfah-2027-sample.txt'])(
    'is within a minute of the Abu Dhabi table, %s',
    (file) => {
      const rows = fixture(file);
      const wrong = rows.flatMap((line) => {
        const [date, ...official] = line.trim().split(' ');
        const [y, m, d] = date.split('-').map(Number);
        return misses('uae', { lat: 24.4539, lon: 54.3773 }, 4, { y, m, d }, official);
      });
      expect(rows.length).toBeGreaterThan(20);
      expect(wrong).toEqual([]);
    },
  );
});

describe('Oman', () => {
  it.each([
    [{ y: 2026, m: 11, d: 5 }, '04:58 06:15 11:55 15:08 17:31 18:43'],
    [{ y: 2026, m: 1, d: 1 }, '05:29 06:49 12:15 15:16 17:36 18:52'],
    [{ y: 2026, m: 6, d: 15 }, '03:52 05:20 12:12 15:30 19:00 20:22'],
    [{ y: 2027, m: 1, d: 1 }, '05:28 06:49 12:15 15:16 17:36 18:52'],
  ])('is within a minute of the Muscat table on %p', (day, row) => {
    expect(misses('oman', { lat: 23.58413, lon: 58.40778 }, 4, day, row.split(' '))).toEqual([]);
  });
});

// Town id in the Habous fixture -> coordinates and metres above sea level.
const TOWNS: Record<string, { lat: number; lon: number; elevation: number }> = {
  1: { lat: 34.0209, lon: -6.8416, elevation: 75 }, // Rabat
  58: { lat: 33.5731, lon: -7.5898, elevation: 50 }, // Casablanca
  104: { lat: 31.6295, lon: -7.9811, elevation: 466 }, // Marrakech
  81: { lat: 34.0331, lon: -5.0003, elevation: 410 }, // Fes
  14: { lat: 35.7595, lon: -5.834, elevation: 80 }, // Tangier
  117: { lat: 30.4278, lon: -9.5981, elevation: 25 }, // Agadir
  31: { lat: 34.6867, lon: -1.9114, elevation: 470 }, // Oujda
  156: { lat: 27.1253, lon: -13.1625, elevation: 60 }, // Laayoune
  165: { lat: 23.6848, lon: -15.9579, elevation: 10 }, // Dakhla
  138: { lat: 30.9189, lon: -6.8934, elevation: 1140 }, // Ouarzazate
  128: { lat: 31.9314, lon: -4.4244, elevation: 1050 }, // Errachidia
  39: { lat: 35.1681, lon: -2.9335, elevation: 5 }, // Nador
};

describe('Morocco', () => {
  const rows = fixture('habous-2026-10-11.txt').map((line) => {
    const [town, month, days] = line.trim().split('|');
    return { town: TOWNS[town], month: Number(month), days: days.split(',').map((d) => d.split(' ')) };
  });
  const wrong = (place: (t: (typeof TOWNS)[string]) => { lat: number; lon: number; elevation?: number }) =>
    rows.flatMap((r) =>
      r.days.flatMap((official, i) =>
        misses('morocco', place(r.town), 0, { y: 2026, m: r.month, d: i + 1 }, official)));

  it('is within a minute of the tables of 12 towns, given their elevation', () => {
    expect(rows.reduce((n, r) => n + r.days.length, 0)).toBe(12 * 61);
    expect(wrong((t) => t)).toEqual([]);
  });

  // The app has no elevation (GPS and a picked city must give the same times),
  // so in the high towns Sunrise and Maghrib can be up to 3 minutes out.
  it('without elevation stays within three minutes', () => {
    const far = wrong(({ lat, lon }) => ({ lat, lon })).filter((m) => Math.abs(Number(m.split(' ')[2])) > 3);
    expect(far).toEqual([]);
  });
});
