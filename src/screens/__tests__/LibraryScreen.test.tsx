/**
 * Library: saved verses in full, and search only where it works.
 * Does not catch: how the Arabic looks, or clipping by a parent on a device.
 */
import React from 'react';
import { act, fireEvent, render, within } from '@testing-library/react-native';
import { Dimensions, ScrollView, StyleSheet } from 'react-native';

const mockBookmarks = jest.fn();
const mockReflections = jest.fn();
let mockFocus: (() => void)[] = [];

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb: () => void) => {
    jest.requireActual('react').useEffect(() => {
      mockFocus.push(cb);
      return cb();
    }, [cb]);
  },
}));
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: () => null, Ionicons: () => null }));
jest.mock('../../components/AnimatedMandala', () => ({ AnimatedMandala: () => null }));
jest.mock('../../services/readerRepository', () => ({
  loadReadingProgress: () => Promise.resolve(null),
  getAllBookmarks: () => mockBookmarks(),
}));
jest.mock('../../services/quranService', () => ({
  getDownloadProgress: () => Promise.resolve({ done: true, cached: 114, total: 114 }),
  prefetchAllSurahs: () => Promise.resolve(),
}));
jest.mock('../../services/reflectionRepository', () => ({
  ReflectionRepository: { getInstance: () => ({ getAll: () => mockReflections() }) },
}));

import LibraryScreen from '../LibraryScreen';

const SEARCH = 'Search surahs, number, meaning…';
const LONG_ARABIC = 'ا'.repeat(2000);
const LONG_ENGLISH = 'a'.repeat(2000);
const bookmark = (over = {}) => ({
  id: '1', arabicText: LONG_ARABIC, translation: LONG_ENGLISH,
  surahName: 'Al-Baqarah', verseNumber: 282, bookmarkedAt: new Date(2026, 11, 11).getTime(), ...over,
});
const guidance = (over = {}) => ({
  id: '2', arabicText: '', englishTranslation: 'Only the meaning', source: 'Surah Ad-Duha 93:3',
  mood: 'Sad', reflection: '', timestamp: new Date(2025, 8, 23).getTime(), ...over,
});

const setTextSize = (fontScale: number) =>
  act(() => Dimensions.set({ window: { width: 390, height: 844, scale: 3, fontScale } }));

beforeEach(() => {
  setTextSize(1);
  jest.useFakeTimers({
    now: new Date(2026, 11, 22, 12),
    doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate',
      'nextTick', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
  });
  mockFocus = [];
  mockBookmarks.mockReset().mockResolvedValue([bookmark()]);
  mockReflections.mockReset().mockResolvedValue([guidance()]);
});
afterEach(() => jest.useRealTimers());

async function open() {
  const s = render(<LibraryScreen navigation={{ navigate: jest.fn() }} />);
  await act(async () => {});
  return s;
}

it('shows a long saved verse in full without a tap', async () => {
  const s = await open();
  expect(s.getByText(LONG_ARABIC).props.numberOfLines).toBeUndefined();
  expect(s.getByText(LONG_ENGLISH).props.numberOfLines).toBeUndefined();
});

it('marks Arabic as Arabic, right to left', async () => {
  const s = await open();
  const arabic = s.getByText(LONG_ARABIC);
  expect(arabic.props.accessibilityLanguage).toBe('ar');
  expect(StyleSheet.flatten(arabic.props.style).writingDirection).toBe('rtl');
});

it('leaves out the Arabic line when there is no Arabic', async () => {
  const s = await open();
  s.getByText('Only the meaning');
  expect(s.queryByText('')).toBeNull();
});

it('shows the year only for an earlier year', async () => {
  const s = await open();
  s.getByText('Saved 11 Dec');
  s.getByText('Saved 23 Sep 2025');
});

it('leaves written reflections to the Journal', async () => {
  mockReflections.mockResolvedValue([guidance({ reflection: 'My note' })]);
  const s = await open();
  expect(s.queryByText('Only the meaning')).toBeNull();
});

it('has Saved and Surahs tabs with counts, and no Duas yet', async () => {
  const s = await open();
  s.getByLabelText('Saved, 2');
  s.getByLabelText('Surahs, 114');
  expect(s.queryByText('Duas')).toBeNull();
});

it('opens search on the Surahs tab, the only one it filters', async () => {
  const s = await open();
  expect(s.queryByPlaceholderText(SEARCH)).toBeNull();
  fireEvent.press(s.getByLabelText('Search surahs'));
  fireEvent.changeText(s.getByPlaceholderText(SEARCH), 'kahf');
  s.getByText('AL-KAHF');
  expect(s.queryByText('AL-BAQARAH')).toBeNull();
});

it('still leads from an empty Saved tab to the surahs', async () => {
  mockBookmarks.mockResolvedValue([]);
  mockReflections.mockResolvedValue([]);
  const s = await open();
  fireEvent.press(s.getByText('Browse All Surahs'));
  s.getByText('AL-FATIHAH');
});

it('keeps saved verses on screen when a reload fails', async () => {
  const s = await open();
  mockBookmarks.mockRejectedValue(new Error('busy'));
  await act(async () => { mockFocus.forEach((cb) => cb()); });
  s.getByText('Only the meaning');
});

it.each([['with verses', true], ['with nothing saved', false]])('scrolls the header with the list at large text sizes, %s', async (_, full) => {
  if (!full) {
    mockBookmarks.mockResolvedValue([]);
    mockReflections.mockResolvedValue([]);
  }
  const s = await open();
  const inList = () => within(s.UNSAFE_getByType(ScrollView)).queryByText('Sacred Words');
  expect(inList()).toBeNull();
  setTextSize(2);
  expect(inList()).not.toBeNull();
});
