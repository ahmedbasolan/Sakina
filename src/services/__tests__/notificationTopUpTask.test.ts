/**
 * notificationTopUpTask — the background top-up that keeps prayer/spiritual
 * reminder queues full when the app isn't opened for days.
 */

jest.mock('expo-task-manager', () => ({
  defineTask: jest.fn(),
  isTaskRegisteredAsync: jest.fn().mockResolvedValue(false),
}));

jest.mock('expo-background-task', () => ({
  registerTaskAsync: jest.fn().mockResolvedValue(undefined),
  BackgroundTaskResult: { Success: 1, Failed: 2 },
}));

jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(),
}));

jest.mock('../notificationService', () => {
  const instance = {
    getPrayerEnabled: jest.fn(),
    getSpiritualEnabled: jest.fn(),
    getMoodCheckinEnabled: jest.fn(),
    scheduleSpiritualReminders: jest.fn().mockResolvedValue(undefined),
    schedulePrayerNotifications: jest.fn().mockResolvedValue(undefined),
    scheduleMoodCheckinNotifications: jest.fn().mockResolvedValue(undefined),
  };
  return { __esModule: true, default: { getInstance: () => instance }, __instance: instance };
});

jest.mock('../prayerTimesService', () => {
  const instance = {
    getTimingsByCity: jest.fn(),
    getWeeklyLocalTimings: jest.fn(),
    getCalendarByCity: jest.fn(),
  };
  return { __esModule: true, default: { getInstance: () => instance }, __instance: instance };
});

// The real one opens SQLite and retries on timers; the calendar test fakes
// timers, so it only passed after another test had loaded preferences.
jest.mock('../preferencesService', () => ({
  PreferencesService: { getInstance: () => ({ initialize: jest.fn().mockResolvedValue({}) }) },
}));

jest.mock('../locationStorage', () => ({
  getUserLocation: jest.fn(),
}));

jest.mock('../errorLoggingService', () => ({
  logServiceError: jest.fn(),
}));

const mockStore: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(mockStore[key] ?? null)),
}));

jest.mock('../liveActivity/liveActivityService', () => {
  const instance = { sync: jest.fn().mockResolvedValue(undefined) };
  return {
    __esModule: true,
    LiveActivityService: { getInstance: () => instance },
    __instance: instance,
  };
});

jest.mock('../widget/widgetService', () => {
  const instance = { setTimings: jest.fn().mockResolvedValue(undefined), refreshTimings: jest.fn().mockResolvedValue(undefined) };
  return { __esModule: true, WidgetService: { getInstance: () => instance }, __instance: instance };
});

import * as TaskManager from 'expo-task-manager';
import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import { getUserLocation } from '../locationStorage';
import {
  topUpScheduledNotifications,
  registerNotificationTopUpTask,
  NOTIFICATION_TOPUP_TASK,
} from '../notificationTopUpTask';

const mockDefineTask = TaskManager.defineTask as jest.Mock;
const mockRegisterTaskAsync = BackgroundTask.registerTaskAsync as jest.Mock;
const mockGetPermissions = Notifications.getPermissionsAsync as jest.Mock;
const mockGetUserLocation = getUserLocation as jest.Mock;
const mockNotificationInstance = (jest.requireMock('../notificationService') as any).__instance;
const mockPrayerInstance = (jest.requireMock('../prayerTimesService') as any).__instance;
const mockLiveActivityInstance = (jest.requireMock('../liveActivity/liveActivityService') as any)
  .__instance;
const mockWidgetInstance = (jest.requireMock('../widget/widgetService') as any).__instance;

// defineTask ran once, at import time — capture before beforeEach clears calls.
const defineTaskCall = mockDefineTask.mock.calls[0];

const TIMINGS = {
  Fajr: '04:00', Sunrise: '05:30', Dhuhr: '12:00',
  Asr: '15:30', Maghrib: '18:00', Isha: '19:30',
};

// The GPS path computes per-day timings for the whole week on-device.
const WEEKLY_TIMINGS = Array.from({ length: 7 }, (_, i) => ({ ...TIMINGS, Fajr: `04:0${i}` }));

beforeEach(() => {
  jest.clearAllMocks();
  mockGetPermissions.mockResolvedValue({ status: 'granted' });
  mockNotificationInstance.getPrayerEnabled.mockResolvedValue(true);
  mockNotificationInstance.getSpiritualEnabled.mockResolvedValue(true);
  mockNotificationInstance.getMoodCheckinEnabled.mockResolvedValue(true);
  mockNotificationInstance.scheduleSpiritualReminders.mockResolvedValue(undefined);
  mockNotificationInstance.schedulePrayerNotifications.mockResolvedValue(undefined);
  mockNotificationInstance.scheduleMoodCheckinNotifications.mockResolvedValue(undefined);
  mockPrayerInstance.getTimingsByCity.mockResolvedValue({ timings: TIMINGS });
  mockPrayerInstance.getWeeklyLocalTimings.mockReturnValue(WEEKLY_TIMINGS);
  mockRegisterTaskAsync.mockResolvedValue(undefined);
  mockLiveActivityInstance.sync.mockResolvedValue(undefined);
  delete mockStore['@prayer_time_format'];
});

describe('topUpScheduledNotifications', () => {
  it('re-schedules all categories from on-device weekly timings when coordinates are saved', async () => {
    mockGetUserLocation.mockResolvedValue({
      city: 'Dubai', country: 'AE', latitude: 25.2, longitude: 55.3,
    });

    const ran = await topUpScheduledNotifications();

    expect(ran).toBe(true);
    expect(mockPrayerInstance.getWeeklyLocalTimings).toHaveBeenCalledWith(25.2, 55.3, 'AE');
    // No network fetch at all on the GPS path — background connectivity is
    // the least reliable place to depend on it.
    expect(mockPrayerInstance.getTimingsByCity).not.toHaveBeenCalled();
    expect(mockNotificationInstance.scheduleSpiritualReminders).toHaveBeenCalledWith(WEEKLY_TIMINGS);
    expect(mockNotificationInstance.schedulePrayerNotifications).toHaveBeenCalledWith(WEEKLY_TIMINGS);
    expect(mockNotificationInstance.scheduleMoodCheckinNotifications).toHaveBeenCalledWith(WEEKLY_TIMINGS);
  });

  it('falls back to city lookup (Dubai default) when no location is saved', async () => {
    mockGetUserLocation.mockResolvedValue(null);

    const ran = await topUpScheduledNotifications();

    expect(ran).toBe(true);
    expect(mockPrayerInstance.getTimingsByCity).toHaveBeenCalledWith('Dubai', 'UAE');
    expect(mockPrayerInstance.getWeeklyLocalTimings).not.toHaveBeenCalled();
    // No location: Dubai's one day, repeated across the week, as before.
    expect(mockNotificationInstance.scheduleSpiritualReminders).toHaveBeenCalledWith(Array(7).fill(TIMINGS));
    expect(mockNotificationInstance.scheduleMoodCheckinNotifications).toHaveBeenCalledWith(Array(7).fill(TIMINGS));
  });

  // 2026-11-30 (Ahmed: "both, card and notifications"): a typed city gets each
  // day's own times from the calendar, not day one copied across the week.
  it('top-up schedules the real calendar days', async () => {
    jest.useFakeTimers({ now: new Date(2026, 10, 20, 3, 0), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    try {
      mockGetUserLocation.mockResolvedValue({ city: 'London', country: 'UK' });
      mockPrayerInstance.getCalendarByCity.mockResolvedValue(
        Array.from({ length: 30 }, (_, i) => ({
          date: `2026-11-${String(i + 1).padStart(2, '0')}`,
          timings: { ...TIMINGS, Fajr: `05:${String(i + 1).padStart(2, '0')}` },
        })),
      );

      await topUpScheduledNotifications();

      const [prayerWeek] = mockNotificationInstance.schedulePrayerNotifications.mock.calls[0];
      expect(prayerWeek.map((d: { Fajr: string }) => d.Fajr)).toEqual(['05:20', '05:21', '05:22', '05:23', '05:24', '05:25', '05:26']);
      const [cardWeek] = mockLiveActivityInstance.sync.mock.calls[0];
      expect(cardWeek).toEqual(prayerWeek);
      expect(mockPrayerInstance.getTimingsByCity).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('does nothing without notification permission (never prompts headless)', async () => {
    mockGetPermissions.mockResolvedValue({ status: 'denied' });

    const ran = await topUpScheduledNotifications();

    expect(ran).toBe(false);
    expect(mockGetUserLocation).not.toHaveBeenCalled();
    expect(mockNotificationInstance.schedulePrayerNotifications).not.toHaveBeenCalled();
  });

  it('does nothing when all reminder categories are disabled', async () => {
    mockNotificationInstance.getPrayerEnabled.mockResolvedValue(false);
    mockNotificationInstance.getSpiritualEnabled.mockResolvedValue(false);
    mockNotificationInstance.getMoodCheckinEnabled.mockResolvedValue(false);

    const ran = await topUpScheduledNotifications();

    expect(ran).toBe(false);
    expect(mockPrayerInstance.getTimingsByCity).not.toHaveBeenCalled();
  });

  it('propagates fetch errors so the task can report Failed to the OS', async () => {
    mockGetUserLocation.mockResolvedValue(null);
    mockPrayerInstance.getTimingsByCity.mockRejectedValue(new Error('offline, no cache'));

    await expect(topUpScheduledNotifications()).rejects.toThrow('offline, no cache');
  });
});

describe('live activity top-up', () => {
  it('syncs the on-device week with the stored clock format on the GPS path', async () => {
    mockGetUserLocation.mockResolvedValue({
      city: 'Dubai', country: 'AE', latitude: 25.2, longitude: 55.3,
    });
    mockStore['@prayer_time_format'] = '12h';

    await topUpScheduledNotifications();

    expect(mockLiveActivityInstance.sync).toHaveBeenCalledTimes(1);
    expect(mockLiveActivityInstance.sync).toHaveBeenCalledWith(WEEKLY_TIMINGS, '12h');
  });

  it('top-up on the city path syncs seven copies of the one day', async () => {
    mockGetUserLocation.mockResolvedValue(null);

    await topUpScheduledNotifications();

    const [weekly] = mockLiveActivityInstance.sync.mock.calls[0];
    expect(weekly).toHaveLength(7);
    weekly.forEach((day: unknown) => expect(day).toBe(TIMINGS));
  });

  it('defaults to the 24h clock when no format was ever saved or the value is unknown', async () => {
    mockGetUserLocation.mockResolvedValue(null);
    await topUpScheduledNotifications();
    expect(mockLiveActivityInstance.sync).toHaveBeenLastCalledWith(expect.any(Array), '24h');

    mockStore['@prayer_time_format'] = 'garbage';
    await topUpScheduledNotifications();
    expect(mockLiveActivityInstance.sync).toHaveBeenLastCalledWith(expect.any(Array), '24h');
  });

  it('runs after the three notification categories are scheduled', async () => {
    mockGetUserLocation.mockResolvedValue(null);
    const order: string[] = [];
    mockNotificationInstance.scheduleMoodCheckinNotifications.mockImplementation(async () => {
      order.push('mood');
    });
    mockLiveActivityInstance.sync.mockImplementation(async () => {
      order.push('live-activity');
    });

    await topUpScheduledNotifications();

    expect(order).toEqual(['mood', 'live-activity']);
  });

  it('is not reached when the top-up has nothing to do', async () => {
    mockGetPermissions.mockResolvedValue({ status: 'denied' });
    await topUpScheduledNotifications();
    expect(mockLiveActivityInstance.sync).not.toHaveBeenCalled();
    expect(mockWidgetInstance.refreshTimings).not.toHaveBeenCalled();
  });
});

describe('home screen widget top-up', () => {
  // The widgets load their own days (loadWidgetTimings: real calendar days
  // for city users), so the top-up never hands them the copied week.
  it('refreshes the widgets’ own prayer days', async () => {
    mockGetUserLocation.mockResolvedValue({
      city: 'Dubai', country: 'AE', latitude: 25.2, longitude: 55.3,
    });

    await topUpScheduledNotifications();

    expect(mockWidgetInstance.refreshTimings).toHaveBeenCalledTimes(1);
    expect(mockWidgetInstance.setTimings).not.toHaveBeenCalled();
  });
});

describe('background task wiring', () => {
  it('defines the task at module scope (required for headless launches)', () => {
    expect(defineTaskCall[0]).toBe(NOTIFICATION_TOPUP_TASK);
    expect(typeof defineTaskCall[1]).toBe('function');
  });

  it('the defined task returns Success when top-up works and Failed on error', async () => {
    const taskFn = defineTaskCall[1] as () => Promise<number>;

    mockGetUserLocation.mockResolvedValue(null);
    await expect(taskFn()).resolves.toBe(1); // Success

    mockPrayerInstance.getTimingsByCity.mockRejectedValue(new Error('boom'));
    await expect(taskFn()).resolves.toBe(2); // Failed — OS will retry
  });

  it('registerNotificationTopUpTask registers with a 12-hour minimum interval', async () => {
    await registerNotificationTopUpTask();
    expect(mockRegisterTaskAsync).toHaveBeenCalledWith(NOTIFICATION_TOPUP_TASK, {
      minimumInterval: 720,
    });
  });

  it('registration failure is swallowed (never blocks startup)', async () => {
    mockRegisterTaskAsync.mockRejectedValueOnce(new Error('restricted'));
    await expect(registerNotificationTopUpTask()).resolves.toBeUndefined();
  });
});
