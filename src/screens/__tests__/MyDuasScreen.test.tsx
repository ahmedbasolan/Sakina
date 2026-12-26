/**
 * My duas: every kept dua, all stars alike, and nothing lost quietly.
 * Does not catch: how the sky looks, or a tap landing on the right star.
 */
import React from 'react';
import { AccessibilityInfo, FlatList, StyleSheet, Text } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { getDua, TOPICS } from '../../data/duaData';
import type { KeptDua } from '../../services/keptDuasRepository';

let mockFocus: (() => void)[] = [];
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb: () => void) => {
    jest.requireActual('react').useEffect(() => {
      mockFocus.push(cb);
      return cb();
    }, [cb]);
  },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
const mockKept = jest.fn();
jest.mock('../../services/keptDuasRepository', () => ({ getKeptDuas: () => mockKept() }));

import MyDuasScreen from '../MyDuasScreen';

const EMPTY = 'Your sky is waiting. Open a dua and tap Keep this dua.';
const FAILED = 'Your duas could not be opened. Please try again.';
const pairs = TOPICS.flatMap((t) => t.set.map((e) => ({ duaId: e.id, topicId: t.id }))).filter(
  (p, i, all) => all.findIndex((q) => q.duaId === p.duaId) === i,
);
const row = (over: Partial<KeptDua> = {}): KeptDua => ({
  duaId: 'musa',
  topicId: 'work',
  note: '',
  answered: false,
  keptAt: 1,
  ...over,
});
const many = (n: number) => pairs.slice(0, n).map((p, i) => row({ ...p, answered: i % 2 === 0 }));

const navigation = { goBack: jest.fn(), navigate: jest.fn() };
async function open(rows: KeptDua[]) {
  mockKept.mockResolvedValue(rows);
  const s = render(<MyDuasScreen navigation={navigation} />);
  await act(async () => {});
  return s;
}
type Screen = Awaited<ReturnType<typeof open>>;
const stars = (s: Screen) => s.queryAllByTestId('sky-star', { includeHiddenElements: true });
const opacity = (s: Screen, i = 0) =>
  StyleSheet.flatten(
    s.getAllByTestId('sky-star-light', { includeHiddenElements: true })[i].props.style,
  ).opacity;

beforeEach(() => {
  jest.useFakeTimers();
  mockFocus = [];
  navigation.navigate.mockClear();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it('shows ten stars and lists every dua', async () => {
  const s = await open(many(12));
  expect(stars(s)).toHaveLength(10);
  expect(s.UNSAFE_getByType(FlatList).props.data).toHaveLength(12); // drawn as you scroll
});

it('draws every star the same, answered or not, and hides them from the screen reader', async () => {
  const s = await open(many(4));
  const look = (i: number) => {
    const { left: _left, top: _top, ...rest } = StyleSheet.flatten(stars(s)[i].props.style);
    return rest;
  };
  [1, 2, 3].forEach((i) => expect(look(i)).toEqual(look(0)));
  [0, 1, 2, 3].forEach((i) => expect(opacity(s, i)).toBe(1));
  expect(s.queryAllByTestId('sky-star', { includeHiddenElements: false })).toHaveLength(0);
});

it('opens a dua in the topic it was kept from, by star or by row', async () => {
  const last = TOPICS.filter((t) => t.set.some((e) => e.id === 'musa')).pop()!;
  expect(last.id).not.toBe('work');
  const s = await open([row({ topicId: last.id })]);
  fireEvent.press(stars(s)[0]);
  fireEvent.press(s.getByText(getDua('musa')!.title));
  const opened = ['Dua', { topicId: last.id, duaId: 'musa' }];
  expect(navigation.navigate.mock.calls).toEqual([opened, opened]);
});

it('shows the whole note, where it was kept from and whether it is answered', async () => {
  const note = 'a long private note '.repeat(40).trim();
  const s = await open([row({ note, answered: true }), row({ duaId: 'ali', topicId: 'debt' })]);
  s.getByText(note);
  s.getByText('Kept from Work · Answered');
  s.getByText('Kept from Debt');
  s.getByText(/Private, on this phone only\./);
  s.UNSAFE_getAllByType(Text).forEach((t) => expect(t.props.numberOfLines).toBeUndefined());
});

it('says the sky is waiting when nothing is kept', async () => {
  const s = await open([]);
  s.getByText(EMPTY);
});

it('never says it is empty when it could not be read', async () => {
  mockKept.mockRejectedValue(new Error('busy'));
  const s = render(<MyDuasScreen navigation={navigation} />);
  await act(async () => {});
  s.getByText(FAILED);
  expect(s.queryByText(EMPTY)).toBeNull();
  mockKept.mockResolvedValue([row()]);
  fireEvent.press(s.getByText('Try again'));
  await act(async () => {});
  s.getByText('Kept from Work');
  expect(s.queryByText(FAILED)).toBeNull();
});

it('reads the list again each time it comes to the front', async () => {
  const s = await open([row()]);
  mockKept.mockResolvedValue([]);
  await act(async () => mockFocus.forEach((cb) => cb()));
  expect(s.queryByText('Kept from Work')).toBeNull();
  s.getByText(EMPTY);
});

describe('a new star', () => {
  it('fades in once, for a dua kept since the page was last open', async () => {
    (await open([])).unmount();
    jest.setSystemTime(Date.now() + 5000);
    const fresh = row({ keptAt: Date.now() });
    jest.setSystemTime(Date.now() + 5000);
    const rows = [fresh, row({ duaId: 'ali', topicId: 'debt', keptAt: 1 })];
    const s = await open(rows);
    expect(opacity(s, 0)).not.toBe(1);
    expect(opacity(s, 1)).toBe(1);
    act(() => void jest.advanceTimersByTime(500));
    expect(opacity(s, 0)).toBe(1);
    s.unmount();
    expect(opacity(await open(rows), 0)).toBe(1);
  });

  it('does not fade for a dua kept before the app started', async () => {
    expect(opacity(await open([row({ keptAt: 1 })]))).toBe(1);
  });

  it('does not fade under Reduce Motion', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    (await open([])).unmount();
    jest.setSystemTime(Date.now() + 5000);
    const s = await open([row({ keptAt: Date.now() })]);
    expect(opacity(s)).toBe(1);
  });
});
