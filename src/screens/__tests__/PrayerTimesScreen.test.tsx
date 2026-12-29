import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AccessibilityInfo, Alert } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null, MaterialCommunityIcons: () => null }));
jest.mock('../../components/LocationPickerModal', () => ({ LocationPickerModal: () => null }));
jest.mock('../../context/AppContext', () => ({
  useSession: () => ({ timeFormat: '12h', setTimeFormat: jest.fn() }),
  useAppContext: () => ({ rotationEngine: {} }),
}));
jest.mock('../../services/liveActivity/liveActivitySwitch', () => ({
  shouldShowLiveActivityInvite: async () => false,
  markLiveActivityInviteSeen: jest.fn(),
  turnOnLiveActivity: jest.fn(),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const mockLocation = jest.fn();
jest.mock('../../services/locationStorage', () => ({ getUserLocation: () => mockLocation() }));
const mockTimings = jest.fn();
jest.mock('../../services/prayerTimesService', () => ({
  __esModule: true,
  formatPrayerTime: (t: string) => t,
  formatCountdown: () => '1h',
  default: {
    getInstance: () => ({
      getTimingsByCity: () => mockTimings(),
      getCurrentPrayerContext: async () => 'asr',
      getNextPrayerInfo: () => ({ name: 'Asr', time: '15:17', minutesRemaining: 60 }),
      parseTimeToMinutes: () => 0,
    }),
  },
}));
const mockBuild = jest.fn();
const mockWarm = jest.fn();
jest.mock('../../services/timedReading', () => ({
  buildTimedReading: () => mockBuild(),
  warmFridayKahf: () => mockWarm(),
}));

import PrayerTimesScreen from '../PrayerTimesScreen';

const navigation = { navigate: jest.fn(), goBack: jest.fn(), isFocused: () => true };
const settle = () => act(async () => {});
const open = async (params?: { readingFailed?: true }) => {
  const s = render(<PrayerTimesScreen navigation={navigation} route={{ params } as any} />);
  await settle();
  return s;
};
const onDay = (day: number) =>
  jest.useFakeTimers({ now: new Date(2026, 11, day, 14, 0), doNotFake: ['setImmediate', 'setTimeout', 'nextTick'] });

let announce: jest.SpyInstance;
beforeEach(() => {
  onDay(24);
  navigation.navigate.mockClear();
  mockWarm.mockClear();
  mockLocation.mockReset().mockResolvedValue({ city: 'Dubai', country: 'UAE' });
  mockTimings.mockReset().mockResolvedValue({
    timings: { Fajr: '05:30', Sunrise: '06:50', Dhuhr: '12:20', Asr: '15:17', Maghrib: '17:40', Isha: '19:00' },
    meta: { method: { name: 'Dubai' }, timezone: 'Asia/Dubai' },
    date: { readable: '', hijri: { day: '1', month: { en: 'x' }, year: '1448', designation: { abbreviated: 'AH' } }, gregorian: { weekday: { en: 'x' } } },
  });
  mockBuild.mockReset().mockResolvedValue({ mood: 'Calm', reading: true });
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  announce.mockClear();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => jest.useRealTimers());

it('offers a reading, named for the time of day', async () => {
  const s = await open();
  s.getByText('A reading for this time');
  s.getByText('The Golden Hour');
  fireEvent.press(s.getByRole('button', { name: /A reading for this time/ }));
  await settle();
  expect(navigation.navigate).toHaveBeenCalledWith('Guidance', { mood: 'Calm', reading: true });
});

it('is Al-Kahf on a Friday, and has it ready', async () => {
  onDay(25);
  const s = await open();
  s.getByText('Surah Al-Kahf');
  s.getByText('The first ten verses, for Friday');
  expect(mockWarm).toHaveBeenCalled();
});

it.each([
  ['while loading', () => mockTimings.mockReturnValue(new Promise(() => {}))],
  ['with no location', () => mockLocation.mockResolvedValue(null)],
  ['when timings fail', () => mockTimings.mockRejectedValue(new Error('offline'))],
])('is there %s', async (_name, arrange) => {
  arrange();
  (await open()).getByText('A reading for this time');
});

it('tapping twice opens one reading', async () => {
  let finish: (v: unknown) => void = () => {};
  mockBuild.mockReturnValue(new Promise((r) => { finish = r; }));
  const s = await open();
  const row = s.getByRole('button', { name: /A reading for this time/ });
  fireEvent.press(row);
  fireEvent.press(row);
  expect(announce).toHaveBeenCalledWith('Opening your reading…');
  await act(async () => finish({ mood: 'Calm' }));
  expect(mockBuild).toHaveBeenCalledTimes(1);
  expect(navigation.navigate).toHaveBeenCalledTimes(1);
});

it('says when it could not open, and can be tried again', async () => {
  mockBuild.mockResolvedValueOnce(null);
  const s = await open();
  const row = () => s.getByRole('button', { name: /A reading for this time/ });
  fireEvent.press(row());
  await settle();
  s.getByText('This reading could not open. Please try again.');
  expect(announce).toHaveBeenCalledWith('This reading could not open. Please try again.');
  fireEvent.press(row());
  await settle();
  expect(s.queryByText('This reading could not open. Please try again.')).toBeNull();
  expect(navigation.navigate).toHaveBeenCalledTimes(1);
});

it('explains a reminder that could not open its reading, once', async () => {
  const words = 'Your reading could not open. You can try it from here.';
  const s = await open({ readingFailed: true });
  s.getByText(words);
  await act(async () => { jest.advanceTimersByTime(120_000); });
  expect(announce.mock.calls.filter(([said]) => said === words)).toHaveLength(1);
});

it('opens the calculation settings from the method line', async () => {
  const s = await open();
  fireEvent.press(s.getByRole('button', { name: 'Change prayer calculation' }));
  expect(navigation.navigate).toHaveBeenCalledWith('PrayerCalculation');
});

it('reloads the times when the screen is returned to', async () => {
  let focus: () => void = () => {};
  const nav = { ...navigation, addListener: (_e: string, cb: () => void) => { focus = cb; return () => {}; } };
  const s = render(<PrayerTimesScreen navigation={nav} route={{ params: undefined } as any} />);
  await settle();
  mockTimings.mockResolvedValue({ ...(await mockTimings()), meta: { method: { name: 'Karachi' }, timezone: 'Asia/Dubai' } });
  await act(async () => focus());
  s.getByText('Karachi · Asia/Dubai');
});

const NOTICE =
  'We improved prayer time accuracy. Compare with your local mosque and adjust if needed.';

it('says once that the times were improved, until dismissed', async () => {
  await AsyncStorage.setItem('@prayer_accuracy_notice', 'pending');
  const s = await open();
  s.getByText(NOTICE);
  await act(async () => { fireEvent.press(s.getByRole('button', { name: 'Dismiss' })); });
  expect(s.queryByText(NOTICE)).toBeNull();
  expect((await open()).queryByText(NOTICE)).toBeNull();
});

it('says nothing on a fresh install', async () => {
  await AsyncStorage.clear();
  expect((await open()).queryByText(NOTICE)).toBeNull();
});

it('asks to pick again when the saved city is not in the list', async () => {
  mockTimings.mockRejectedValue(new Error('Unknown city: Atlantis, UAE'));
  await open();
  expect(Alert.alert).toHaveBeenCalledWith('Choose your city again', expect.any(String));
});
