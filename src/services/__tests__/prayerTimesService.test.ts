import axios from 'axios';
import PrayerTimesService from '../prayerTimesService';
import { findCity } from '../../data/cityData';

const mockStore: Record<string, string> = {};

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(mockStore[key] ?? null)),
  setItem: jest.fn((key: string, val: string) => { mockStore[key] = val; return Promise.resolve(); }),
}));
jest.mock('axios');
jest.mock('../retryUtils', () => ({ withRetry: jest.fn((fn: () => unknown) => fn()) }));
jest.mock('../errorLoggingService', () => ({ logNetworkError: jest.fn(), logServiceError: jest.fn() }));
jest.mock('../locationStorage', () => ({ getUserLocation: jest.fn().mockResolvedValue(null) }));

const mockPrefs = { asrMadhab: 'standard', calculationMethod: 'auto', prayerAdjustments: {} as Record<string, number> };
jest.mock('../preferencesService', () => ({
  PreferencesService: { getInstance: () => ({ initialize: async () => mockPrefs, getPreferences: () => mockPrefs }) },
}));

const getUserLocation = require('../locationStorage').getUserLocation as jest.Mock;
const get = axios.get as jest.Mock;
const service = PrayerTimesService.getInstance();

const HIJRI = { day: '4', month: { en: 'Muharram', ar: '' }, year: '1448', designation: { abbreviated: 'AH' } };

const at = (iso: string) =>
  jest.useFakeTimers({ now: new Date(iso), doNotFake: ['setImmediate', 'setTimeout', 'clearTimeout', 'nextTick', 'queueMicrotask'] });
const phoneZone = (timeZone: string) => {
  const real = Intl.DateTimeFormat.prototype.resolvedOptions;
  jest.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockImplementation(function (this: Intl.DateTimeFormat) {
    return { ...real.call(this), timeZone };
  });
};
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

beforeEach(() => {
  Object.keys(mockStore).forEach((k) => delete mockStore[k]);
  Object.assign(mockPrefs, { asrMadhab: 'standard', calculationMethod: 'auto', prayerAdjustments: {} });
  get.mockReset().mockResolvedValue({ data: { code: 200, data: { hijri: HIJRI } } });
  getUserLocation.mockReset().mockResolvedValue(null);
  at('2027-01-15T08:00:00Z');
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('one calculation for every location', () => {
  it('GPS and a picked city give identical times', async () => {
    phoneZone('Asia/Dubai');
    const dubai = findCity('Dubai', 'UAE')!;
    const gps = await service.getTimingsByCoordinates(dubai.lat, dubai.lon, 'AE');
    const picked = await service.getTimingsByCity('Dubai', 'UAE');
    expect(picked.timings).toEqual(gps.timings);
    expect(picked.meta).toEqual({ method: { name: 'UAE Awqaf' }, timezone: 'Asia/Dubai' });
    expect(gps.meta).toEqual(picked.meta);
  });

  it('touches the network only for the Hijri date', async () => {
    await service.getTimingsByCity('Dubai', 'UAE');
    await service.getTimingsByCoordinates(25.2, 55.27, 'UAE');
    for (const [url] of get.mock.calls) expect(url).toContain('/v1/gToH/');
  });

  it('shows a picked city in its own time zone, on its own date', async () => {
    at('2027-01-01T22:00:00Z'); // 2 January in Jakarta
    const data = await service.getTimingsByCity('Jakarta', 'Indonesia');
    expect(data.meta.timezone).toBe('Asia/Jakarta');
    expect(data.date.readable).toBe('2 Jan 2027');
    expect(get.mock.calls[0][0]).toContain('/gToH/02-01-2027');
    expect(minutes(data.timings.Fajr)).toBeGreaterThan(minutes('04:00'));
    expect(minutes(data.timings.Fajr)).toBeLessThan(minutes('05:00'));
  });

  it('follows the London clock change', async () => {
    at('2027-03-28T10:00:00Z');
    const data = await service.getTimingsByCity('London', 'United Kingdom');
    expect(data.timings.Dhuhr.startsWith('13:0')).toBe(true);
  });

  it('rejects a city that is not in the list', async () => {
    await expect(service.getTimingsByCity('Atlantis', 'UAE')).rejects.toThrow('Unknown city');
    expect(() => service.getWeeklyCityTimings('Atlantis', 'UAE')).toThrow('Unknown city');
  });

  it('applies the chosen method and minutes', async () => {
    const auto = await service.getTimingsByCity('Dubai', 'UAE');
    Object.assign(mockPrefs, { calculationMethod: 'mwl', prayerAdjustments: { Dhuhr: 5 } });
    const chosen = await service.getTimingsByCity('Dubai', 'UAE');
    expect(chosen.meta.method.name).toBe('Muslim World League');
    expect(chosen.timings.Fajr).not.toBe(auto.timings.Fajr);
    mockPrefs.prayerAdjustments = {};
    const plain = await service.getTimingsByCity('Dubai', 'UAE');
    expect(minutes(chosen.timings.Dhuhr) - minutes(plain.timings.Dhuhr)).toBe(5);
  });

  it('takes the Asr school from the preference unless one is passed', async () => {
    const standard = await service.getTimingsByCity('Dubai', 'UAE');
    mockPrefs.asrMadhab = 'hanafi';
    const hanafi = await service.getTimingsByCity('Dubai', 'UAE');
    expect(minutes(hanafi.timings.Asr)).toBeGreaterThan(minutes(standard.timings.Asr));
    expect((await service.getTimingsByCity('Dubai', 'UAE', 'standard')).timings.Asr).toBe(standard.timings.Asr);
  });
});

describe('getWeeklyLocalTimings / getWeeklyCityTimings', () => {
  it('computes seven consecutive days, each from its own date, offline', () => {
    phoneZone('Asia/Dubai');
    const dubai = findCity('Dubai', 'UAE')!;
    const gps = service.getWeeklyLocalTimings(dubai.lat, dubai.lon, 'UAE');
    const city = service.getWeeklyCityTimings('Dubai', 'UAE');
    expect(city).toEqual(gps);
    expect(city).toHaveLength(7);
    expect(city[6]).not.toEqual(city[0]);
    expect(get).not.toHaveBeenCalled();
  });
});

describe('getCurrentPrayerContext', () => {
  it.each([
    ['GPS', { city: 'Dubai', country: 'UAE', latitude: 25.2, longitude: 55.27 }],
    ['a picked city', { city: 'Dubai', country: 'UAE' }],
    ['no saved location', null],
  ])('needs no network with %s', async (_name, saved) => {
    getUserLocation.mockResolvedValue(saved);
    const decide = jest.spyOn(service, 'determineContextFromTimings');
    await service.getCurrentPrayerContext();
    // Which window it is depends on the test machine's clock.
    expect(decide).toHaveBeenCalledTimes(1);
    expect(get).not.toHaveBeenCalled();
  });

  it('is "general" for a city it does not know', async () => {
    getUserLocation.mockResolvedValue({ city: 'Atlantis', country: 'UAE' });
    expect(await service.getCurrentPrayerContext()).toBe('general');
  });
});

describe('the Hijri date', () => {
  it('is cached per day', async () => {
    await service.getTimingsByCity('Dubai', 'UAE');
    await service.getTimingsByCity('Dubai', 'UAE');
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('falls back to the last known one when the network fails', async () => {
    await service.getTimingsByCity('Dubai', 'UAE');
    at('2027-01-16T08:00:00Z');
    get.mockRejectedValue(new Error('offline'));
    const data = await service.getTimingsByCity('Dubai', 'UAE');
    expect(data.date.hijri).toEqual(HIJRI);
    expect(data.timings.Fajr).toMatch(/^\d\d:\d\d$/);
  });

  it('never holds back the times when nothing is cached', async () => {
    get.mockRejectedValue(new Error('offline'));
    const data = await service.getTimingsByCity('Dubai', 'UAE');
    expect(data.date.hijri.day).toBe('');
    expect(data.timings.Isha).toMatch(/^\d\d:\d\d$/);
  });

  it('does not stall the times behind a hanging request', async () => {
    jest.useRealTimers();
    jest.useFakeTimers({ now: new Date('2027-01-15T08:00:00Z') });
    get.mockReturnValue(new Promise(() => {}));
    const pending = service.getTimingsByCity('Dubai', 'UAE');
    await jest.advanceTimersByTimeAsync(3_000);
    expect((await pending).timings.Fajr).toMatch(/^\d\d:\d\d$/);
  });
});

describe('a city week beside a phone on another date', () => {
  // Alerts and widgets count the days from the phone's own date.
  it("starts from the phone's date, not the city's", () => {
    phoneZone('Asia/Dubai');
    at('2027-02-07T20:30:00Z'); // 8 February in Dubai, still the 7th in Makkah
    const [first] = service.getWeeklyCityTimings('Mecca', 'Saudi Arabia');
    // 8 February is 1 Ramadan: Isha is two hours after Maghrib.
    expect(minutes(first.Isha) - minutes(first.Maghrib)).toBe(120);
  });
});

describe('an Isha after midnight', () => {
  const late = { Fajr: '03:00', Sunrise: '05:20', Dhuhr: '13:30', Asr: '17:45', Maghrib: '21:35', Isha: '00:10' };
  const clock = (h: number, m: number) => jest.useFakeTimers({ now: new Date(2027, 5, 15, h, m) });

  it.each([
    [23, 0, 'Isha', 70],
    [0, 5, 'Isha', 5],
    [0, 20, 'Fajr', 160],
    [12, 0, 'Dhuhr', 90],
  ])('at %i:%i the next prayer is %s', (h, m, name, inMinutes) => {
    clock(h, m);
    expect(service.getNextPrayerInfo(late)).toMatchObject({ name, minutesRemaining: inMinutes });
  });

  it.each([
    [23, 0, 'maghrib_post'],
    [0, 5, 'maghrib_post'],
    [0, 30, 'isha'],
  ])('at %i:%i the window is %s', (h, m, context) => {
    clock(h, m);
    expect(service.determineContextFromTimings(late)).toBe(context);
  });
});

describe('GPS with no country', () => {
  it('uses the same method in the prayer context as on the screens', async () => {
    getUserLocation.mockResolvedValue({ city: '', country: '', latitude: 48.85, longitude: 2.35 });
    phoneZone('Europe/Paris');
    const shown = await service.getTimingsByCoordinates(48.85, 2.35, '');
    const decide = jest.spyOn(service, 'determineContextFromTimings');
    await service.getCurrentPrayerContext();
    expect(decide).toHaveBeenCalledWith(shown.timings);
  });
});
