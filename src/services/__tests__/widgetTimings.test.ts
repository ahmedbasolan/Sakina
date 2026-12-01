/**
 * loadWidgetTimings: the prayer days the Home Screen widgets are written from
 * (spec: docs/superpowers/specs/2026-11-27-android-prayer-widget-design.md,
 * "Decided by Ahmed, 2026-11-29"). The prayer widget prints the time, so only
 * dated days count as real; "Your path" keeps getting a padded week.
 */
import { loadSchedulingTimings, loadWidgetTimings } from '../schedulingTimings';

jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(() => Promise.resolve(null)) }));
jest.mock('../locationStorage', () => ({ getUserLocation: jest.fn() }));

const mockService = {
  getCalendarByCity: jest.fn(),
  getTimingsByCity: jest.fn(),
  getWeeklyLocalTimings: jest.fn(),
};
jest.mock('../prayerTimesService', () => ({
  __esModule: true,
  default: { getInstance: () => mockService },
}));

const mockOrder: string[] = [];
const mockInitialize = jest.fn(async () => {
  mockOrder.push('preferences');
});
jest.mock('../preferencesService', () => ({
  PreferencesService: { getInstance: () => ({ initialize: () => mockInitialize() }) },
}));

const { getUserLocation } = require('../locationStorage') as { getUserLocation: jest.Mock };

const timings = (fajr: string) => ({ Fajr: fajr, Sunrise: '06:30', Dhuhr: '12:06', Asr: '15:08', Maghrib: '17:28', Isha: '18:58' });
/** Days 1..n of a month, each with a Fajr that names its date. */
const month = (y: number, m: number, n: number) =>
  Array.from({ length: n }, (_, i) => {
    const dd = String(i + 1).padStart(2, '0');
    const mm = String(m).padStart(2, '0');
    return { date: `${y}-${mm}-${dd}`, timings: timings(`05:${dd}`) };
  });

const CITY = { city: 'Dubai', country: 'UAE' };

beforeEach(() => {
  jest.clearAllMocks();
  mockService.getTimingsByCity.mockResolvedValue({ timings: timings('05:00') });
});

describe('loadWidgetTimings', () => {
  it('no saved location is not located', async () => {
    getUserLocation.mockResolvedValue(null);
    const result = await loadWidgetTimings(new Date(2026, 10, 20, 10, 0));
    expect(result.located).toBe(false);
    expect(result.realDays).toBe(0);
    expect(result.weekly).toEqual(Array(7).fill(timings('05:00')));
    expect(mockService.getTimingsByCity).toHaveBeenCalledWith('Dubai', 'UAE');
    expect(mockService.getCalendarByCity).not.toHaveBeenCalled();
  });

  it('GPS users have seven real days', async () => {
    getUserLocation.mockResolvedValue({ ...CITY, latitude: 25.2, longitude: 55.3 });
    const week = Array.from({ length: 7 }, (_, i) => timings(`05:1${i}`));
    mockService.getWeeklyLocalTimings.mockReturnValue(week);
    const result = await loadWidgetTimings(new Date(2026, 10, 20, 10, 0));
    expect(result).toEqual({ weekly: week, realDays: 7, located: true });
    expect(mockService.getCalendarByCity).not.toHaveBeenCalled();
  });

  it('city users get real days from the calendar', async () => {
    getUserLocation.mockResolvedValue(CITY);
    mockService.getCalendarByCity.mockResolvedValue(month(2026, 11, 30));
    const result = await loadWidgetTimings(new Date(2026, 10, 20, 10, 0));
    expect(result.realDays).toBe(7);
    expect(result.located).toBe(true);
    expect(result.weekly[0]).toEqual(timings('05:20'));
    expect(result.weekly[6]).toEqual(timings('05:26'));
    expect(mockService.getCalendarByCity).toHaveBeenCalledTimes(1);
    expect(mockService.getCalendarByCity).toHaveBeenCalledWith('Dubai', 'UAE', 2026, 11);
  });

  it('crosses into next month', async () => {
    getUserLocation.mockResolvedValue(CITY);
    mockService.getCalendarByCity.mockImplementation(async (_c: string, _k: string, y: number, m: number) =>
      m === 11 ? month(2026, 11, 30) : month(y, m, 31),
    );
    const result = await loadWidgetTimings(new Date(2026, 10, 29, 10, 0));
    expect(mockService.getCalendarByCity).toHaveBeenCalledWith('Dubai', 'UAE', 2026, 11);
    expect(mockService.getCalendarByCity).toHaveBeenCalledWith('Dubai', 'UAE', 2026, 12);
    expect(result.realDays).toBe(7);
    expect(result.weekly[0]).toEqual(timings('05:29'));
    expect(result.weekly[2]).toEqual(timings('05:01'));
  });

  it('crosses into the next year', async () => {
    getUserLocation.mockResolvedValue(CITY);
    mockService.getCalendarByCity.mockImplementation(async (_c: string, _k: string, y: number, m: number) => month(y, m, 31));
    const result = await loadWidgetTimings(new Date(2026, 11, 30, 10, 0));
    expect(mockService.getCalendarByCity).toHaveBeenCalledWith('Dubai', 'UAE', 2027, 1);
    expect(result.realDays).toBe(7);
  });

  it('a month that cannot be fetched counts only the real days found', async () => {
    getUserLocation.mockResolvedValue(CITY);
    mockService.getCalendarByCity.mockImplementation(async (_c: string, _k: string, _y: number, m: number) => {
      if (m === 11) return month(2026, 11, 30);
      throw new Error('offline');
    });
    const result = await loadWidgetTimings(new Date(2026, 10, 29, 10, 0));
    expect(result.realDays).toBe(2);
    expect(result.weekly).toHaveLength(7);
    expect(result.weekly[1]).toEqual(timings('05:30'));
  });

  it('a gap in the calendar ends the real days there', async () => {
    getUserLocation.mockResolvedValue(CITY);
    mockService.getCalendarByCity.mockResolvedValue(month(2026, 11, 30).filter((d) => d.date !== '2026-11-22'));
    const result = await loadWidgetTimings(new Date(2026, 10, 20, 10, 0));
    expect(result.realDays).toBe(2);
  });

  // Review 2026-11-29: in the background top-up nothing has loaded the saved
  // preferences, so a Hanafi user's days were computed with the standard Asr.
  it('loads the saved Asr setting before computing any day', async () => {
    mockOrder.length = 0;
    getUserLocation.mockResolvedValue({ ...CITY, latitude: 25.2, longitude: 55.3 });
    mockService.getWeeklyLocalTimings.mockImplementation(() => {
      mockOrder.push('gps');
      return Array(7).fill(timings('05:00'));
    });
    await loadWidgetTimings(new Date(2026, 10, 20, 10, 0));
    getUserLocation.mockResolvedValue(CITY);
    mockService.getCalendarByCity.mockImplementation(async () => {
      mockOrder.push('calendar');
      return month(2026, 11, 30);
    });
    await loadWidgetTimings(new Date(2026, 10, 20, 10, 0));
    expect(mockOrder).toEqual(['preferences', 'gps', 'preferences', 'calendar']);
  });

  it('no calendar at all falls back for Your path only', async () => {
    getUserLocation.mockResolvedValue(CITY);
    mockService.getCalendarByCity.mockRejectedValue(new Error('offline'));
    const result = await loadWidgetTimings(new Date(2026, 10, 29, 10, 0));
    expect(result.realDays).toBe(0);
    expect(result.located).toBe(true);
    expect(result.weekly).toEqual(Array(7).fill(timings('05:00')));
  });
});

// 2026-11-30: the prayer card and notifications schedule from this, so they
// get the same real week as the widgets.
describe('loadSchedulingTimings', () => {
  it('city users get the real calendar week', async () => {
    jest.useFakeTimers({ now: new Date(2026, 10, 20, 10, 0), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    try {
      getUserLocation.mockResolvedValue(CITY);
      mockService.getCalendarByCity.mockResolvedValue(month(2026, 11, 30));
      const week = await loadSchedulingTimings();
      expect(week).toHaveLength(7);
      expect(week).toEqual(Array.from({ length: 7 }, (_, i) => timings(`05:${20 + i}`)));
    } finally {
      jest.useRealTimers();
    }
  });

  // Review 2026-11-30: LocationCompass saves country '' when reverse geocoding
  // returns nothing. Home shows times for `country || 'UAE'`; the alerts must
  // use the same method, or Fajr and Isha differ between screen and alert.
  it('a blank saved country uses the same fallback as Home', async () => {
    getUserLocation.mockResolvedValue({ city: '', country: '', latitude: 25.2, longitude: 55.3 });
    mockService.getWeeklyLocalTimings.mockReturnValue(Array(7).fill(timings('05:00')));
    await loadSchedulingTimings();
    expect(mockService.getWeeklyLocalTimings).toHaveBeenCalledWith(25.2, 55.3, 'UAE');

    getUserLocation.mockResolvedValue({ city: '', country: '' });
    mockService.getCalendarByCity.mockResolvedValue([]);
    await loadSchedulingTimings();
    expect(mockService.getCalendarByCity).toHaveBeenCalledWith('Dubai', 'UAE', expect.any(Number), expect.any(Number));
  });

  it('no saved location keeps Dubai', async () => {
    getUserLocation.mockResolvedValue(null);
    expect(await loadSchedulingTimings()).toEqual(Array(7).fill(timings('05:00')));
    expect(mockService.getTimingsByCity).toHaveBeenCalledWith('Dubai', 'UAE');
  });
});
