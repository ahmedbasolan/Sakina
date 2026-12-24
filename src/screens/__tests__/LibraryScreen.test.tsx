/**
 * Library: saved verses in full, and search only where it works.
 * Does not catch: how the Arabic looks, or clipping by a parent on a device.
 */
import React from 'react';
import { act, fireEvent, render, within } from '@testing-library/react-native';
import { Dimensions, ScrollView, StyleSheet, Text } from 'react-native';

const mockBookmarks = jest.fn();
const mockReflections = jest.fn();
const mockProgress = jest.fn();
const mockDownload = jest.fn();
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
  loadReadingProgress: () => mockProgress(),
  getAllBookmarks: () => mockBookmarks(),
}));
jest.mock('../../services/quranService', () => ({
  getDownloadProgress: () => mockDownload(),
  prefetchAllSurahs: () => Promise.resolve(),
}));
jest.mock('../../services/reflectionRepository', () => ({
  ReflectionRepository: { getInstance: () => ({ getAll: () => mockReflections() }) },
}));

let mockDuas = false;
jest.mock('../../constants/features', () => ({
  get DUAS_ENABLED() {
    return mockDuas;
  },
}));
const mockKept = jest.fn();
jest.mock('../../services/keptDuasRepository', () => ({ getKeptDuas: () => mockKept() }));

import LibraryScreen, { SURAH_LIST } from '../LibraryScreen';
import { ArchFrame } from '../../components/duas/ArchFrame';
import { quranContent } from '../../data/quranData';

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
  mockDuas = false;
  mockKept.mockReset().mockResolvedValue([]);
  mockProgress.mockReset().mockResolvedValue(null);
  mockDownload.mockReset().mockResolvedValue({ done: true, cached: 114, total: 114 });
  mockBookmarks.mockReset().mockResolvedValue([bookmark()]);
  mockReflections.mockReset().mockResolvedValue([guidance()]);
});
afterEach(() => jest.useRealTimers());

async function open(navigate = jest.fn()) {
  const s = render(<LibraryScreen navigation={{ navigate }} />);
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

it('has only Saved and Surahs, with counts, while duas are switched off', async () => {
  const s = await open();
  s.getByLabelText('Saved, 2');
  s.getByLabelText('Surahs, 114');
  expect(s.queryByText('Duas')).toBeNull();
  expect(mockKept).not.toHaveBeenCalled();
});

describe('with duas switched on', () => {
  const BOX = 'Say it your way: a job, debt relief…';
  const kept = { duaId: 'musa', topicId: 'work', note: '', answered: false, keptAt: 1 };
  beforeEach(() => {
    mockDuas = true;
  });

  it('has a Duas tab without the surah search', async () => {
    const s = await open();
    fireEvent.press(s.getByText('Duas'));
    s.getByText('What is on your heart?');
    expect(s.queryByLabelText('Search surahs')).toBeNull();
    fireEvent.press(s.getByText('Saved'));
    s.getByLabelText('Search surahs');
  });

  it('clears the words when the tab changes', async () => {
    const s = await open();
    fireEvent.press(s.getByText('Duas'));
    fireEvent.changeText(s.getByPlaceholderText(BOX), 'job');
    fireEvent.press(s.getByText('Surahs'));
    fireEvent.press(s.getByText('Duas'));
    expect(s.getByPlaceholderText(BOX).props.value).toBe('');
  });

  it('puts only ids in the route, never the words', async () => {
    const navigate = jest.fn();
    const s = await open(navigate);
    fireEvent.press(s.getByText('Duas'));
    fireEvent.press(s.getByLabelText('Forgiveness, Guilt, return'));
    expect(navigate.mock.calls).toEqual([['Dua', { topicId: 'forgive' }]]);
  });

  it('reads kept duas again each time it comes to the front', async () => {
    const s = await open();
    fireEvent.press(s.getByText('Duas'));
    expect(s.queryByText(/My duas/)).toBeNull();
    mockKept.mockResolvedValue([kept]);
    await act(async () => { mockFocus.forEach((cb) => cb()); });
    s.getByText('My duas (1)');
    mockKept.mockRejectedValue(new Error('busy'));
    await act(async () => { mockFocus.forEach((cb) => cb()); });
    s.getByText('My duas');
  });

  it('scrolls the header with the tab at large text sizes', async () => {
    const s = await open();
    fireEvent.press(s.getByText('Duas'));
    const inList = () => within(s.UNSAFE_getByType(ScrollView)).queryByText('Sacred Words');
    expect(inList()).toBeNull();
    setTextSize(2);
    expect(inList()).not.toBeNull();
  });
});

it('opens search on the Surahs tab, the only one it filters', async () => {
  const s = await open();
  expect(s.queryByPlaceholderText(SEARCH)).toBeNull();
  fireEvent.press(s.getByLabelText('Search surahs'));
  fireEvent.changeText(s.getByPlaceholderText(SEARCH), 'kahf');
  s.getByText('Al-Kahf');
  expect(s.queryByText('Al-Baqarah')).toBeNull();
});

it('still leads from an empty Saved tab to the surahs', async () => {
  mockBookmarks.mockResolvedValue([]);
  mockReflections.mockResolvedValue([]);
  const s = await open();
  fireEvent.press(s.getByText('Browse All Surahs'));
  s.getByLabelText('Al-Fatihah, 7 verses');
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

describe('the way back into the Quran', () => {
  const surahs = async (navigate = jest.fn()) => {
    const s = await open(navigate);
    fireEvent.press(s.getByText('Surahs'));
    return s;
  };
  const stopped = { surahNumber: 18, surahName: 'Al-Kahf', verseIndex: 9, timestamp: 1 };

  it('names the verse reading stopped at, and opens that surah', async () => {
    mockProgress.mockResolvedValue(stopped);
    const navigate = jest.fn();
    const s = await surahs(navigate);
    s.getByText('You stopped at verse 10 of 110');
    fireEvent.press(s.getByRole('button', { name: 'Continue reading Al-Kahf, from verse 10' }));
    expect(navigate).toHaveBeenCalledWith('SurahReader', expect.objectContaining({ surahNumber: 18, verseCount: 110 }));
  });

  it('offers Al-Fatihah to someone who has not begun', async () => {
    const navigate = jest.fn();
    const s = await surahs(navigate);
    fireEvent.press(s.getByRole('button', { name: 'Start reading Al-Fatihah' }));
    expect(navigate).toHaveBeenCalledWith('SurahReader', expect.objectContaining({ surahNumber: 1 }));
  });

  it.each([
    ['is still loading', () => new Promise(() => {})],
    ['could not be read', () => Promise.reject(new Error('busy'))],
  ])('offers nothing while the saved place %s', async (_, load) => {
    mockProgress.mockImplementation(load);
    const s = await surahs();
    expect(s.queryByText(/(Start|Continue) reading/)).toBeNull();
  });

  it('steps aside while searching', async () => {
    const s = await surahs();
    fireEvent.changeText(s.getByPlaceholderText(SEARCH), 'kahf');
    expect(s.queryByText('Start reading')).toBeNull();
    fireEvent.changeText(s.getByPlaceholderText(SEARCH), '');
    s.getByText('Start reading');
  });

  it('keeps the download banner, above it', async () => {
    mockDownload.mockResolvedValue({ done: false, fetching: false, cached: 3, total: 114 });
    const s = await surahs();
    const words = s.UNSAFE_getAllByType(Text).map((x) => x.props.children);
    const banner = words.indexOf('Download paused — tap to retry');
    expect(banner).toBeGreaterThan(-1);
    expect(banner).toBeLessThan(words.indexOf('Start reading'));
  });

  it('marks the surah last read', async () => {
    mockProgress.mockResolvedValue({ ...stopped, surahNumber: 2 });
    const s = await surahs();
    s.getByText('Last read');
    s.getByLabelText('Al-Baqarah, last read, 286 verses');
  });

  it('keeps a two-word Arabic name on one line, and still finds it', async () => {
    const twoWords = SURAH_LIST.find((x) => x.arabic.includes(' '))!;
    const s = await surahs();
    fireEvent.changeText(s.getByPlaceholderText(SEARCH), twoWords.arabic);
    const name = s.getByText(twoWords.arabic.replace(/ /g, '\u00a0'), { normalizer: (x) => x });
    expect(name.props.textBreakStrategy).toBe('simple');
  });
});

describe('the verse in the light', () => {
  const lit = (s: Awaited<ReturnType<typeof open>>) => s.UNSAFE_getAllByType(ArchFrame);

  it('is the newest only', async () => {
    const s = await open();
    expect(lit(s)).toHaveLength(1);
    expect(lit(s)[0].props.sky).toBe(true);
    within(lit(s)[0]).getByText(LONG_ENGLISH);
    expect(within(lit(s)[0]).queryByText('Only the meaning')).toBeNull();
  });

  it('moves to a verse saved since', async () => {
    const s = await open();
    mockBookmarks.mockResolvedValue([
      bookmark(),
      bookmark({ id: '9', translation: 'Newer', bookmarkedAt: new Date(2026, 11, 20).getTime() }),
    ]);
    await act(async () => { mockFocus.forEach((cb) => cb()); });
    expect(lit(s)).toHaveLength(1);
    within(lit(s)[0]).getByText('Newer');
  });

  it('holds a verse saved without its Arabic', async () => {
    mockBookmarks.mockResolvedValue([]);
    within(lit(await open())[0]).getByText('Only the meaning');
  });

  it('holds the longest verse in the app, whole', async () => {
    const longest = quranContent.map((c) => c.arabicText ?? '').reduce((a, b) => (b.length > a.length ? b : a));
    mockBookmarks.mockResolvedValue([bookmark({ arabicText: longest })]);
    const arabic = within(lit(await open())[0]).getByText(longest, { normalizer: (x) => x });
    expect(arabic.props.numberOfLines).toBeUndefined();
  });
});

describe('arriving from Ask Allah', () => {
  const show = (tab?: 'duas') => {
    const navigation = { navigate: jest.fn(), setParams: jest.fn() };
    const screen = (params?: object) => <LibraryScreen navigation={navigation} route={{ params }} />;
    return { s: render(screen(tab && { tab })), screen, navigation };
  };
  const chosen = (s: ReturnType<typeof render>, name: string) =>
    s.getByRole('tab', { name }).props.accessibilityState.selected;

  it('opens on Duas, even when Surahs was open', async () => {
    mockDuas = true;
    const { s, screen, navigation } = show();
    await act(async () => {});
    fireEvent.press(s.getByRole('tab', { name: 'Surahs' }));
    s.rerender(screen({ tab: 'duas' }));
    await act(async () => {});
    expect(chosen(s, 'Duas')).toBe(true);
    expect(navigation.setParams).toHaveBeenCalledWith({ tab: undefined });
  });

  it('does not pull them back once they choose another tab', async () => {
    mockDuas = true;
    const { s, screen } = show('duas');
    await act(async () => {});
    s.rerender(screen({ tab: undefined }));
    fireEvent.press(s.getByRole('tab', { name: 'Saved' }));
    await act(async () => { mockFocus.forEach((cb) => cb()); });
    expect(chosen(s, 'Saved')).toBe(true);
  });

  it('ignores it when duas are off', async () => {
    const { s } = show('duas');
    await act(async () => {});
    expect(chosen(s, 'Saved')).toBe(true);
  });
});
