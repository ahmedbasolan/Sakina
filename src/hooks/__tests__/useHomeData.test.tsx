import { AppState } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockDetail = jest.fn();
jest.mock('../../services/moodHistoryService', () => ({
  moodHistoryService: { getDayDetail: (d: string) => mockDetail(d), getStats: async () => ({ currentStreak: 0 }) },
}));
const mockLocation = jest.fn();
const mockTimes = jest.fn();
const mockVerse = jest.fn();
jest.mock('../../services/locationStorage', () => ({ getUserLocation: () => mockLocation() }));
jest.mock('../../services/prayerTimesService', () => ({
  __esModule: true,
  default: {
    getInstance: () => ({
      getTimingsByCity: (city: string) => mockTimes(city),
      determineContextFromTimings: () => 'asr',
      getNextPrayerInfo: (t: any) => ({ name: 'Asr', time: t.Asr, minutesRemaining: 5 }),
    }),
  },
}));
const mockProgress = jest.fn();
jest.mock('../../services/pathsService', () => {
  const service = {
    getAllProgress: () => mockProgress(),
    getLastOpenedPath: async () => null,
    getPathById: () => ({
      id: 'path_salah_transformation', title: 'Salah Transformation', duration: 7, dailySteps: [{ day: 2, title: 'Two' }],
    }),
  };
  return { pathsService: service, PathsService: { getInstance: () => service } };
});
jest.mock('../../services/notificationService', () => ({
  __esModule: true,
  default: {
    getInstance: () => ({
      scheduleSpiritualReminders: async () => {}, schedulePrayerNotifications: async () => {},
      scheduleMoodCheckinNotifications: async () => {},
    }),
  },
}));
jest.mock('../../services/dailyVerseService', () => ({ getDailyVerse: () => mockVerse(), getDailyVerseSync: () => ({}) }));
jest.mock('../../services/errorLoggingService', () => ({ logServiceError: jest.fn() }));
jest.mock('../../services/freemiumService', () => ({ FreemiumService: { getInstance: () => ({}) } }));
jest.mock('../../services/liveActivity/liveActivityService', () => ({
  LiveActivityService: { getInstance: () => ({ sync: jest.fn() }) },
}));
jest.mock('../../services/widget/widgetService', () => ({
  WidgetService: { getInstance: () => ({ refreshTimings: jest.fn(), refresh: jest.fn() }) },
}));
jest.mock('../../services/schedulingTimings', () => ({ loadSchedulingTimings: async () => [] }));
jest.mock('../../services/streakMilestoneStore', () => ({
  loadSeenStreakMilestones: async () => [], saveSeenStreakMilestones: async () => {},
}));
jest.mock('../../context/AppContext', () => ({ useSession: () => ({ timeFormat: '12h' }) }));

import { useHomeData } from '../useHomeData';

let wake: (state: string) => void = () => {};
const settle = () => act(async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r)); });
const freeze = (day: number, hour: number) =>
  jest.useFakeTimers({ now: new Date(2026, 11, day, hour), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
const open = async () => {
  const hook = renderHook(() => useHomeData({ setStreakCount: jest.fn() }));
  await settle();
  await settle();
  return hook;
};

beforeEach(() => {
  freeze(24, 21);
  mockLocation.mockReset().mockResolvedValue(null);
  mockTimes.mockReset().mockResolvedValue({ timings: { Fajr: '05:30', Asr: '15:17' } });
  mockVerse.mockReset().mockResolvedValue({ ref: 'today' });
  mockProgress.mockReset().mockResolvedValue([]);
  mockDetail.mockReset().mockImplementation(async (d: string) =>
    d === '2026-12-24' ? { entries: [{ mood: 'Sad', timestamp: new Date(2026, 11, 24, 20).getTime() }] } : null);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_e, fn) => {
    wake = fn as any;
    return { remove: jest.fn() } as any;
  });
});
afterEach(() => jest.useRealTimers());

it("lets go of yesterday's mood on a new day", async () => {
  const { result } = await open();
  expect(result.current.localSelectedMood).toBe('Sad');
  jest.setSystemTime(new Date(2026, 11, 25, 7));
  await act(async () => wake('active'));
  await settle();
  expect(result.current.localSelectedMood).toBeNull();
  expect(result.current.checkedInToday).toBe(false);
});

it('does the same when Home is left open past midnight', async () => {
  const { result } = await open();
  expect(result.current.localSelectedMood).toBe('Sad');
  jest.setSystemTime(new Date(2026, 11, 25, 0, 1));
  await act(async () => { jest.advanceTimersByTime(60_000); });
  await settle();
  expect(result.current.localSelectedMood).toBeNull();
});

it('a tap today is not undone by a check that found nothing yet', async () => {
  mockDetail.mockResolvedValue(null);
  const { result } = await open();
  act(() => result.current.setLocalSelectedMood('Tired'));
  await act(async () => wake('active'));
  await settle();
  expect(result.current.localSelectedMood).toBe('Tired');
});

it('knows whether the times are for a place they chose', async () => {
  expect((await open()).result.current.located).toBe(false);
  mockLocation.mockResolvedValue({ city: 'Sharjah', country: 'UAE' });
  expect((await open()).result.current.located).toBe(true);
});

it("gives a journey's name and finished days", async () => {
  mockProgress.mockResolvedValue([
    { pathId: 'path_salah_transformation', completedDays: [1, 3, 4], currentDay: 2, isCompleted: false, startDate: 1 },
  ]);
  expect((await open()).result.current.activePath).toMatchObject({
    title: 'Salah Transformation', doneDays: 3, totalDays: 7,
  });
});

describe('after choosing another place', () => {
  const london = { city: 'London', country: 'UK' };

  it('never shows the old times under the new city', async () => {
    const { result } = await open();
    expect(result.current.nextPrayer?.time).toBe('15:17');
    mockLocation.mockResolvedValue(london);
    mockTimes.mockRejectedValue(new Error('offline'));
    await act(async () => { await result.current.loadPrayerData(); });
    expect(result.current).toMatchObject({ currentCity: 'London', nextPrayer: null, prayerTimings: null });
    await act(async () => { jest.advanceTimersByTime(60_000); });
    expect(result.current.nextPrayer).toBeNull();
  });

  it('ignores the old city answering late', async () => {
    const { result } = await open();
    let late: (v: any) => void = () => {};
    mockTimes.mockImplementation((city: string) => city === 'London'
      ? Promise.resolve({ timings: { Asr: '13:40' } })
      : new Promise((done) => { late = done; }));
    act(() => { void result.current.loadPrayerData(); });
    await settle();
    mockLocation.mockResolvedValue(london);
    await act(async () => { await result.current.loadPrayerData(); });
    await act(async () => late({ timings: { Asr: '15:17' } }));
    await settle();
    expect(result.current.nextPrayer?.time).toBe('13:40');
  });

  it('keeps the times when the same place fails to refresh', async () => {
    mockLocation.mockResolvedValue(london);
    const { result } = await open();
    mockTimes.mockRejectedValue(new Error('offline'));
    await act(async () => { await result.current.loadPrayerData(); });
    expect(result.current.nextPrayer?.time).toBe('15:17');
  });
});

it('brings the new verse and prayer times when left open past midnight', async () => {
  const { result } = await open();
  mockVerse.mockResolvedValue({ ref: 'tomorrow' });
  mockTimes.mockClear();
  jest.setSystemTime(new Date(2026, 11, 25, 0, 1));
  await act(async () => { jest.advanceTimersByTime(60_000); });
  await settle();
  expect(result.current.dailyVerse).toEqual({ ref: 'tomorrow' });
  expect(mockTimes).toHaveBeenCalledTimes(1);
});

it('loads once when brought back on a new day', async () => {
  await open();
  mockTimes.mockClear();
  jest.setSystemTime(new Date(2026, 11, 25, 9));
  await act(async () => wake('active'));
  await settle();
  expect(mockTimes).toHaveBeenCalledTimes(1);
});
