import React from 'react';
import { AccessibilityInfo } from 'react-native';
import { act, render } from '@testing-library/react-native';

const mockTimed = jest.fn();
const mockVerse = jest.fn();
jest.mock('../../services/timedReading', () => ({
  buildTimedReading: () => mockTimed(),
  buildVerseReading: (ref: string) => mockVerse(ref),
}));
jest.mock('../../context/AppContext', () => ({ useAppContext: () => ({ rotationEngine: {} }) }));

import ReadingScreen from '../ReadingScreen';

const navigation = { replace: jest.fn() };
const screen = (params?: { verseRef?: string }) => (
  <ReadingScreen navigation={navigation as any} route={{ params } as any} />
);
const settle = () => act(async () => {});
const reading = { mood: 'Calm', reading: true };

let announce: jest.SpyInstance;
beforeEach(() => {
  navigation.replace.mockClear();
  mockTimed.mockReset().mockResolvedValue(reading);
  mockVerse.mockReset().mockResolvedValue({ ...reading, islamicTerm: 'verse' });
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  announce.mockClear();
});

it('says it is opening, then replaces itself with the reading', async () => {
  const s = render(screen());
  s.getByText('Opening your reading…');
  expect(announce).toHaveBeenCalledWith('Opening your reading…');
  await settle();
  expect(navigation.replace).toHaveBeenCalledTimes(1);
  expect(navigation.replace).toHaveBeenCalledWith('Guidance', reading);
});

it('falls back to Prayer Times, which says why', async () => {
  mockTimed.mockResolvedValue(null);
  render(screen());
  await settle();
  expect(navigation.replace).toHaveBeenCalledWith('PrayerTimes', { readingFailed: true });
});

it('opens the lock-screen verse that was tapped', async () => {
  render(screen({ verseRef: 'Qaf 50:16' }));
  await settle();
  expect(mockVerse).toHaveBeenCalledWith('Qaf 50:16');
  expect(mockTimed).not.toHaveBeenCalled();
});

it('an unknown verse opens the timed reading', async () => {
  mockVerse.mockResolvedValue(null);
  render(screen({ verseRef: 'gone' }));
  await settle();
  expect(navigation.replace).toHaveBeenCalledWith('Guidance', reading);
});

it('leaving first means nothing opens later', async () => {
  const s = render(screen());
  s.unmount();
  await settle();
  expect(navigation.replace).not.toHaveBeenCalled();
});

it('a second verse tapped while the first is opening wins', async () => {
  let finishFirst: (v: unknown) => void = () => {};
  mockVerse.mockImplementation((ref: string) =>
    ref === 'one' ? new Promise((r) => { finishFirst = r; }) : Promise.resolve({ ...reading, islamicTerm: ref }));
  const s = render(screen({ verseRef: 'one' }));
  s.rerender(screen({ verseRef: 'two' }));
  await settle();
  await act(async () => finishFirst({ ...reading, islamicTerm: 'one' }));
  expect(navigation.replace).toHaveBeenCalledTimes(1);
  expect(navigation.replace.mock.calls[0][1].islamicTerm).toBe('two');
});
