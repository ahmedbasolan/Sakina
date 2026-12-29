import React from 'react';
import { Switch } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
const mockLocation = jest.fn();
jest.mock('../../services/locationStorage', () => ({ getUserLocation: () => mockLocation() }));

const mockPrefs = { calculationMethod: 'auto', prayerAdjustments: {} as Record<string, number>, asrMadhab: 'standard' };
const mockService = {
  initialize: jest.fn(async () => mockPrefs),
  getPreferences: () => mockPrefs,
  setPrayerAdjustment: jest.fn(async (name: string, minutes: number) => {
    mockPrefs.prayerAdjustments = { ...mockPrefs.prayerAdjustments, [name]: minutes };
  }),
  setCalculationMethod: jest.fn(async (m: string) => { mockPrefs.calculationMethod = m; }),
  setAsrMadhab: jest.fn(async (m: string) => { mockPrefs.asrMadhab = m; }),
  resetPrayerCalculation: jest.fn(async () => {
    mockPrefs.calculationMethod = 'auto';
    mockPrefs.prayerAdjustments = {};
  }),
};
jest.mock('../../services/preferencesService', () => ({
  PreferencesService: { getInstance: () => mockService },
}));
const mockRefresh = jest.fn(async () => {});
jest.mock('../../services/widget/widgetService', () => ({
  WidgetService: { getInstance: () => ({ refreshTimings: mockRefresh }) },
}));
const mockTopUp = jest.fn(async () => true);
jest.mock('../../services/notificationTopUpTask', () => ({
  topUpScheduledNotifications: () => mockTopUp(),
}));

import PrayerCalculationScreen from '../PrayerCalculationScreen';

const navigation = { goBack: jest.fn() };
const open = async () => {
  const screen = render(<PrayerCalculationScreen navigation={navigation as any} />);
  await act(async () => {});
  return screen;
};
const press = async (node: any) => {
  await act(async () => { fireEvent.press(node); });
};

beforeEach(() => {
  jest.clearAllMocks();
  Object.assign(mockPrefs, { calculationMethod: 'auto', prayerAdjustments: {}, asrMadhab: 'standard' });
  mockLocation.mockResolvedValue({ city: 'Dubai', country: 'UAE' });
});

it('names the automatic method for the saved location', async () => {
  const s = await open();
  expect(s.getByText('Automatic (UAE Awqaf)')).toBeTruthy();
});

it('adds a minute and shows it', async () => {
  const s = await open();
  await press(s.getByLabelText('Fajr later'));
  expect(mockService.setPrayerAdjustment).toHaveBeenCalledWith('Fajr', 1);
  expect(s.getByText('+1')).toBeTruthy();
});

it('takes a minute away', async () => {
  const s = await open();
  await press(s.getByLabelText('Isha earlier'));
  expect(mockService.setPrayerAdjustment).toHaveBeenCalledWith('Isha', -1);
});

it('stops at thirty minutes', async () => {
  mockPrefs.prayerAdjustments = { Fajr: 30 };
  const s = await open();
  expect(s.getByLabelText('Fajr later').props.accessibilityState.disabled).toBe(true);
  expect(s.getByLabelText('Fajr earlier').props.accessibilityState.disabled).toBe(false);
});

it('picks a method from the list', async () => {
  const s = await open();
  expect(s.queryByText('Muslim World League')).toBeNull();
  await press(s.getByLabelText('Method'));
  await press(s.getByLabelText('Muslim World League'));
  expect(mockService.setCalculationMethod).toHaveBeenCalledWith('mwl');
  // The list closes and the row names the pick.
  expect(s.getByText('Muslim World League')).toBeTruthy();
  expect(s.queryByLabelText('Karachi')).toBeNull();
});

it('resets to automatic', async () => {
  mockPrefs.calculationMethod = 'mwl';
  mockPrefs.prayerAdjustments = { Fajr: 3 };
  const s = await open();
  await press(s.getByLabelText('Reset to automatic'));
  expect(mockService.resetPrayerCalculation).toHaveBeenCalled();
  expect(s.getByText('Automatic (UAE Awqaf)')).toBeTruthy();
});

it.each([
  ['a minute', ['Fajr later']],
  ['a method', ['Method', 'Karachi']],
  ['the Asr school', []],
  ['a reset', ['Reset to automatic']],
])('reschedules once after changing %s', async (_name, presses) => {
  const s = await open();
  for (const label of presses) await press(s.getByLabelText(label));
  if (!presses.length) await act(async () => { fireEvent(s.UNSAFE_getByType(Switch), 'valueChange', true); });
  expect(mockTopUp).toHaveBeenCalledTimes(1);
  expect(mockRefresh).not.toHaveBeenCalled();
});

it('still refreshes the widgets when there is nothing to reschedule', async () => {
  mockTopUp.mockResolvedValueOnce(false);
  const s = await open();
  await press(s.getByLabelText('Fajr later'));
  expect(mockRefresh).toHaveBeenCalledTimes(1);
});

it('names the general method for a GPS save with no country', async () => {
  mockLocation.mockResolvedValue({ city: '', country: '', latitude: 48.85, longitude: 2.35 });
  const s = await open();
  expect(s.getByText('Automatic (Muslim World League)')).toBeTruthy();
});
