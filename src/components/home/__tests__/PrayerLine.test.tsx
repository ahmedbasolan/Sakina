import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PrayerLine } from '../PrayerLine';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../../../services/errorLoggingService', () => ({ logServiceError: jest.fn() }));

const next = { name: 'Asr', time: '15:17', minutesRemaining: 52 };
const line = (props: Partial<React.ComponentProps<typeof PrayerLine>> = {}) =>
  render(<PrayerLine next={next} city="Sharjah" timeFormat="12h" onPress={jest.fn()} {...props} />);

it('says when the next prayer is, and where, in one button', () => {
  const onPress = jest.fn();
  const s = line({ onPress });
  const button = s.getByRole('button', { name: 'Asr in 52 minutes · 3:17 PM, Sharjah' });
  fireEvent.press(button);
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(StyleSheet.flatten(button.props.style).minHeight).toBeGreaterThanOrEqual(44);
});

it('follows the 24-hour clock', () => {
  line({ timeFormat: '24h' }).getByRole('button', { name: /· 15:17, Sharjah/ });
});

it.each([
  [0, 'Asr now'],
  [1, 'Asr in 1 minute'],
  [60, 'Asr in 1 hour'],
  [125, 'Asr in 2 hours 5 minutes'],
])('%i minutes reads "%s"', (minutesRemaining, words) => {
  line({ next: { ...next, minutesRemaining } }).getByRole('button', { name: `${words} · 3:17 PM, Sharjah` });
});

it('names no city or time without timings', () => {
  const s = line({ next: null });
  s.getByRole('button', { name: 'See prayer times' });
  expect(JSON.stringify(s.toJSON())).not.toMatch(/Sharjah|\d:\d/);
});
