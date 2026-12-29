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
  getWeeklyCityTimings: jest.fn(),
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
const week = Array.from({ length: 7 }, (_, i) => timings(`05:1${i}`));

const CITY = { city: 'Dubai', country: 'UAE' };

beforeEach(() => {
  jest.clearAllMocks();
  mockService.getWeeklyCityTimings.mockReturnValue(week);
  mockService.getWeeklyLocalTimings.mockReturnValue(week);
});

describe('loadWidgetTimings', () => {
  it('no saved location is not located', async () => {
    getUserLocation.mockResolvedValue(null);
    expect(await loadWidgetTimings()).toEqual({ weekly: week, realDays: 0, located: false });
    expect(mockService.getWeeklyCityTimings).toHaveBeenCalledWith('Dubai', 'UAE');
  });

  it('GPS users have seven real days', async () => {
    getUserLocation.mockResolvedValue({ ...CITY, latitude: 25.2, longitude: 55.3 });
    expect(await loadWidgetTimings()).toEqual({ weekly: week, realDays: 7, located: true });
    expect(mockService.getWeeklyCityTimings).not.toHaveBeenCalled();
  });

  it('city users have seven real days too', async () => {
    getUserLocation.mockResolvedValue({ city: 'London', country: 'United Kingdom' });
    expect(await loadWidgetTimings()).toEqual({ weekly: week, realDays: 7, located: true });
    expect(mockService.getWeeklyCityTimings).toHaveBeenCalledWith('London', 'United Kingdom');
  });

  it('a city that is not in the list is not located', async () => {
    getUserLocation.mockResolvedValue({ city: 'Atlantis', country: 'UAE' });
    const result = await loadWidgetTimings();
    expect(result.located).toBe(false);
    expect(result.realDays).toBe(0);
    expect(mockService.getWeeklyCityTimings).not.toHaveBeenCalledWith('Atlantis', 'UAE');
  });

  // Review 2026-11-29: in the background top-up nothing has loaded the saved
  // preferences, so a Hanafi user's days were computed with the standard Asr.
  it('loads the saved calculation settings before computing any day', async () => {
    mockOrder.length = 0;
    getUserLocation.mockResolvedValue(CITY);
    mockService.getWeeklyCityTimings.mockImplementation(() => {
      mockOrder.push('computed');
      return week;
    });
    await loadWidgetTimings();
    expect(mockOrder).toEqual(['preferences', 'computed']);
  });
});

// 2026-11-30: the prayer card and notifications schedule from this, so they
// get the same real week as the widgets.
describe('loadSchedulingTimings', () => {
  it('is the widgets\' week', async () => {
    getUserLocation.mockResolvedValue(CITY);
    expect(await loadSchedulingTimings()).toEqual(week);
  });

  // Review 2026-11-30: LocationCompass saves country '' when reverse geocoding
  // returns nothing. Home shows times for `country || 'UAE'`; the alerts must
  // use the same method, or Fajr and Isha differ between screen and alert.
  it('a blank saved country uses the same fallback as Home', async () => {
    getUserLocation.mockResolvedValue({ city: '', country: '', latitude: 25.2, longitude: 55.3 });
    await loadSchedulingTimings();
    expect(mockService.getWeeklyLocalTimings).toHaveBeenCalledWith(25.2, 55.3, 'UAE');

    getUserLocation.mockResolvedValue({ city: '', country: '' });
    await loadSchedulingTimings();
    expect(mockService.getWeeklyCityTimings).toHaveBeenCalledWith('Dubai', 'UAE');
  });

  it('no saved location keeps Dubai', async () => {
    getUserLocation.mockResolvedValue(null);
    expect(await loadSchedulingTimings()).toEqual(week);
  });

  it('schedules nothing for a city that is not in the list', async () => {
    getUserLocation.mockResolvedValue({ city: 'Atlantis', country: 'UAE' });
    await expect(loadSchedulingTimings()).rejects.toThrow('Unknown city');
  });
});
