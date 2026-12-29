import { computePrayerDay } from '../computeTimes';
import { methodForCountry, methodLabel } from '../methods';

const NAMES = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const;

const AMMAN = { day: { y: 2027, m: 1, d: 15 }, lat: 31.9539, lon: 35.9106, madhab: 'standard' as const };
const minutesBetween = (a: Date, b: Date) => (b.getTime() - a.getTime()) / 60_000;

describe('methodForCountry', () => {
  it.each([
    ['UAE', 'uae'],
    ['United Arab Emirates', 'uae'],
    ['AE', 'uae'],
    ['Oman', 'oman'],
    ['Morocco', 'morocco'],
    ['ma', 'morocco'],
    ['Jordan', 'jordan'],
    ['Tunisia', 'tunisia'],
    ['Algeria', 'algeria'],
    ['France', 'france'],
    ['Russia', 'russia'],
    ['Saudi Arabia', 'umm_al_qura'],
    ['Bahrain', 'gulf'],
    ['Yemen', 'gulf'],
    ['Kuwait', 'kuwait'],
    ['Qatar', 'qatar'],
    ['Egypt', 'egypt'],
    ['Pakistan', 'karachi'],
    ['India', 'karachi'],
    [' Türkiye ', 'turkey'],
    ['Singapore', 'singapore'],
    ['Malaysia', 'singapore'],
    ['Indonesia', 'singapore'],
    ['United States', 'isna'],
    ['Canada', 'isna'],
    ['Germany', 'mwl'],
    ['', 'mwl'],
  ])('%s -> %s', (country, method) => {
    expect(methodForCountry(country)).toBe(method);
  });

  it('keeps the Malaysian and Indonesian labels', () => {
    expect(methodLabel('singapore', 'MY')).toBe('JAKIM (Malaysia)');
    expect(methodLabel('singapore', 'Indonesia')).toBe('KEMENAG (Indonesia)');
    expect(methodLabel('singapore', 'Singapore')).toBe('Singapore');
    expect(methodLabel('uae')).toBe('UAE Awqaf');
  });
});

describe('computePrayerDay', () => {
  it('puts Jordan Maghrib five minutes after sunset', () => {
    const jordan = computePrayerDay({ ...AMMAN, method: 'jordan' });
    // Tunisia is the same 18/18 angles with Maghrib at sunset.
    const sunset = computePrayerDay({ ...AMMAN, method: 'tunisia' }).Maghrib;
    expect(minutesBetween(sunset, jordan.Maghrib)).toBe(5);
  });

  it('returns six ordered times in Oslo at midsummer', () => {
    const t = computePrayerDay({
      day: { y: 2027, m: 6, d: 21 }, lat: 59.9139, lon: 10.7522, method: 'mwl', madhab: 'standard',
    });
    const times = NAMES.map((n) => t[n].getTime());
    expect(times.every(Number.isFinite)).toBe(true);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
  });

  it('adds adjustment minutes, past midnight too', () => {
    // Longitude chosen so Isha falls just before 00:00 UTC.
    const place = { day: { y: 2027, m: 1, d: 15 }, lat: 25, lon: -73, method: 'mwl' as const, madhab: 'standard' as const };
    const plain = computePrayerDay(place);
    const moved = computePrayerDay({ ...place, adjustments: { Isha: 30, Fajr: -4 } });
    expect(minutesBetween(plain.Isha, moved.Isha)).toBe(30);
    expect(minutesBetween(plain.Fajr, moved.Fajr)).toBe(-4);
    expect(moved.Dhuhr).toEqual(plain.Dhuhr);
    expect(plain.Isha.toISOString().slice(11, 13)).toBe('23');
    expect(moved.Isha.toISOString().slice(11, 13)).toBe('00');
  });

  it('changes only Asr for Hanafi', () => {
    const standard = computePrayerDay({ ...AMMAN, method: 'mwl' });
    const hanafi = computePrayerDay({ ...AMMAN, method: 'mwl', madhab: 'hanafi' });
    expect(minutesBetween(standard.Asr, hanafi.Asr)).toBeGreaterThan(20);
    NAMES.filter((n) => n !== 'Asr').forEach((n) => expect(hanafi[n]).toEqual(standard[n]));
  });
});
