/**
 * The dua page: every word shown in full, the right dua open, its story below.
 * Does not catch: how the arch looks, or clipping by a parent on a device.
 */
import React from 'react';
import { AccessibilityInfo, Dimensions, ScrollView, StyleSheet, Text } from 'react-native';
import { act, fireEvent, render, within } from '@testing-library/react-native';
import * as data from '../../data/duaData';
import { Colors } from '../../theme/DesignSystem';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../../components/SakinaLantern', () => ({ SakinaLantern: () => null }));
jest.mock('../../services/keptDuasRepository', () => ({
  getKeptDuas: () => Promise.resolve([]),
}));

import DuaScreen from '../DuaScreen';

const { getDua, getTopic, TOPICS } = data;
const setTextSize = (fontScale: number) =>
  act(() => Dimensions.set({ window: { width: 390, height: 844, scale: 3, fontScale } }));

const navigation = { goBack: jest.fn(), navigate: jest.fn() };
async function open(topicId: string, duaId?: string) {
  const route = { params: { topicId, duaId } };
  const s = render(<DuaScreen navigation={navigation} route={route} />);
  await act(async () => {});
  return s;
}
const duasOf = (topicId: string) => getTopic(topicId)!.set.map((e) => getDua(e.id)!);
/** All the text on screen, in reading order. */
const words = (s: Awaited<ReturnType<typeof open>>) => {
  const out: string[] = [];
  const walk = (node: unknown): void => {
    if (typeof node === 'string') out.push(node);
    else if (Array.isArray(node)) node.forEach(walk);
    else if (node) walk((node as { children?: unknown }).children);
  };
  walk(s.toJSON());
  return out.join('');
};
const fade = (s: Awaited<ReturnType<typeof open>>) =>
  StyleSheet.flatten(s.getByTestId('dua-words').props.style).opacity;

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  setTextSize(1);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it('shows every dua of every topic in full, with its source and grade', async () => {
  for (const topic of TOPICS) {
    for (const entry of topic.set) {
      const dua = getDua(entry.id)!;
      const s = await open(topic.id, dua.id);
      const shown = words(s);
      const parts = [dua.arPre, dua.ar, dua.enPre, dua.en, dua.source, dua.grade, entry.why];
      parts.push(dua.who, dua.when, dua.why, dua.after, dua.note, dua.transliteration?.text ?? '');
      parts.push(...(dua.steps ?? []));
      expect(parts.filter((part) => !shown.includes(part))).toEqual([]);
      s.UNSAFE_getAllByType(Text).forEach((t) => expect(t.props.numberOfLines).toBeUndefined());
      s.unmount();
    }
  }
});

it('dims the words before a dua without dropping them', async () => {
  const dua = data.DUAS.find((d) => d.arPre && d.enPre)!;
  const topic = TOPICS.find((t) => t.set.some((e) => e.id === dua.id))!;
  const s = await open(topic.id, dua.id);
  [dua.arPre, dua.enPre].forEach((pre) => {
    const node = s.getByText(new RegExp(`^${pre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`));
    expect(StyleSheet.flatten(node.props.style).color).toBe(Colors.text.muted);
  });
});

it('marks Arabic as Arabic, right to left', async () => {
  const s = await open('work');
  const arabic = s.getByTestId('dua-arabic');
  expect(arabic.props.accessibilityLanguage).toBe('ar');
  expect(StyleSheet.flatten(arabic.props.style).writingDirection).toBe('rtl');
});

it('shows how to pray Istikhara before its words, in larger text', async () => {
  const dua = getDua('istikhara')!;
  const topic = TOPICS.find((t) => t.set.some((e) => e.id === dua.id))!;
  const s = await open(topic.id, dua.id);
  const shown = words(s);
  const places = ['How to pray it', ...dua.steps!, dua.ar].map((part) => shown.indexOf(part));
  expect(places).toEqual([...places].sort((a, b) => a - b));
  expect(places[0]).toBeGreaterThan(-1);
  const english = StyleSheet.flatten(s.getByTestId('dua-english').props.style);
  expect(english.fontSize).toBeGreaterThanOrEqual(18);
  expect(s.queryByTestId('dua-transliteration')).toBeNull();
});

it('leaves brackets alone in a dua with no steps', async () => {
  const topic = TOPICS.find((t) => t.set.some((e) => e.id === 'anas'))!;
  const s = await open(topic.id, 'anas');
  within(s.getByTestId('dua-english')).getByText(getDua('anas')!.en);
  expect(s.queryByText('How to pray it')).toBeNull();
});

it('has no heading for a part of the story that is empty', async () => {
  const real = getDua('musa')!;
  jest.spyOn(data, 'getDua').mockReturnValue({ ...real, after: '', note: '' });
  const s = await open('work');
  s.getByText('Who said it');
  expect(s.queryByText('What followed')).toBeNull();
  expect(s.queryByText('Good to know')).toBeNull();
});

it('opens on the dua asked for, or the first when it is unknown', async () => {
  const [first, second] = duasOf('work');
  (await open('work', second.id)).getByRole('header', { name: second.title });
  (await open('work', 'gone')).getByRole('header', { name: first.title });
  expect(navigation.goBack).not.toHaveBeenCalled();
});

it('goes back when the topic is unknown', async () => {
  await open('gone');
  expect(navigation.goBack).toHaveBeenCalledTimes(1);
});

it('changes window, says which is open and returns to the top', async () => {
  const [first, second] = duasOf('work');
  const s = await open('work');
  const selected = () => s.getAllByRole('tab').map((tab) => tab.props.accessibilityState?.selected);
  expect(selected()).toEqual([true, false, false]);
  const scrollTo = jest.spyOn(s.UNSAFE_getByType(ScrollView).instance, 'scrollTo');
  fireEvent.press(s.getAllByRole('tab')[1]);
  expect(selected()).toEqual([false, true, false]);
  s.getByRole('header', { name: second.title });
  expect(s.queryByRole('header', { name: first.title })).toBeNull();
  expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ y: 0 }));
});

it('goes round all three with Read another', async () => {
  const duas = duasOf('work');
  const s = await open('work');
  for (const next of [duas[1], duas[2], duas[0]]) {
    fireEvent.press(s.getByText(`Read another: ${next.lab}`));
    s.getByRole('header', { name: next.title });
  }
});

it('stacks the windows at large text sizes', async () => {
  const s = await open('work');
  const direction = () =>
    StyleSheet.flatten(s.getByTestId('dua-windows').props.style).flexDirection;
  expect(direction()).toBe('row');
  setTextSize(1.3);
  expect(direction()).toBe('column');
});

it('ends fully visible on the last window tapped', async () => {
  jest.useFakeTimers();
  const s = await open('work');
  fireEvent.press(s.getAllByRole('tab')[1]);
  act(() => void jest.advanceTimersByTime(80));
  fireEvent.press(s.getAllByRole('tab')[2]);
  act(() => void jest.advanceTimersByTime(1000));
  s.getByRole('header', { name: duasOf('work')[2].title });
  expect(fade(s)).toBe(1);
});

it('shows the new dua at once under Reduce Motion', async () => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const s = await open('work');
  fireEvent.press(s.getAllByRole('tab')[1]);
  expect(fade(s)).toBe(1);
});
