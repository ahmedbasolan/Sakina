import { CITIES, findCity } from '../cityData';

describe('cityData', () => {
  it('gives every city coordinates and a real time zone', () => {
    expect(CITIES).toHaveLength(330);
    for (const c of CITIES) {
      expect([c.city, Math.abs(c.lat) <= 90, Math.abs(c.lon) <= 180]).toEqual([c.city, true, true]);
      expect(() => new Intl.DateTimeFormat(undefined, { timeZone: c.timeZone })).not.toThrow();
      expect(c.timeZone).toContain('/');
    }
  });

  it('finds a city whatever the casing and spacing', () => {
    expect(findCity('sarajevo', 'Bosnia And Herzegovina')).toBeDefined();
    expect(findCity('  abu   dhabi ', 'uae')).toBeDefined();
  });

  it('has nothing for an unknown city or the wrong country', () => {
    expect(findCity('Atlantis', 'UAE')).toBeUndefined();
    expect(findCity('Dubai', 'Oman')).toBeUndefined();
  });

  it('places Dubai and London where they are', () => {
    const dubai = findCity('Dubai', 'UAE')!;
    expect(Math.abs(dubai.lat - 25.2)).toBeLessThan(0.3);
    expect(Math.abs(dubai.lon - 55.27)).toBeLessThan(0.3);
    expect(dubai.timeZone).toBe('Asia/Dubai');
    expect(findCity('London', 'United Kingdom')!.timeZone).toBe('Europe/London');
  });
});
