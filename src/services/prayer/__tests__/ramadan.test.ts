import { computePrayerDay } from '../computeTimes';
import { isRamadan } from '../ramadan';
import { MethodId } from '../../../types';

describe('isRamadan', () => {
  it.each([
    [{ y: 2027, m: 2, d: 7 }, false],
    [{ y: 2027, m: 2, d: 8 }, true],
    [{ y: 2027, m: 3, d: 8 }, true],
    [{ y: 2027, m: 3, d: 9 }, false],
    [{ y: 2033, m: 12, d: 22 }, true],
  ])('%p -> %s', (day, expected) => {
    expect(isRamadan(day)).toBe(expected);
  });
});

describe('Ramadan Isha', () => {
  const gap = (method: MethodId, m: number) => {
    const t = computePrayerDay({
      day: { y: 2027, m, d: 20 }, lat: 24.7136, lon: 46.6753, method, madhab: 'standard',
    });
    return (t.Isha.getTime() - t.Maghrib.getTime()) / 60_000;
  };

  it('is two hours after Maghrib in Saudi Arabia during Ramadan', () => {
    expect(gap('umm_al_qura', 2)).toBe(120);
    expect(gap('umm_al_qura', 1)).toBe(90);
  });

  it('leaves Qatar at ninety minutes', () => {
    expect(gap('qatar', 2)).toBe(90);
  });
});
