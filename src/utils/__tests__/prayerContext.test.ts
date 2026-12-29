import { getSpiritualWindowName } from '../prayerContext';
import { PrayerContext } from '../../types';

describe('getSpiritualWindowName', () => {
  const cases: [PrayerContext, string][] = [
    ['fajr_pre', 'The Deep Night (Tahajjud)'],
    ['fajr_post', 'The Morning Light'],
    ['dhuhr', 'The High Zenith'],
    ['asr', 'The Golden Hour'],
    ['maghrib_pre', 'The Approach of Night'],
    ['maghrib_post', 'The Evening Glow'],
    ['isha', 'The Peace of Night'],
  ];

  it.each(cases)('maps %s to its window name', (context, expected) => {
    expect(getSpiritualWindowName(context)).toBe(expected);
  });

  it('falls back to a generic label for the general context', () => {
    expect(getSpiritualWindowName('general')).toBe('A Moment of Reflection');
  });
});
