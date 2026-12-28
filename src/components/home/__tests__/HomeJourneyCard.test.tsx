import React from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { HOPE_PATH_ID } from '../../../utils/journeyShelf';
import { HomeJourneyCard, smallArches } from '../HomeJourneyCard';
import { journeyTones } from '../../../utils/journeyTones';

jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: () => null, Ionicons: () => null }));

const path = {
  pathId: 'path_salah_transformation', title: 'Salah Transformation', pathLabel: '7-DAY PATH',
  stepTitle: 'Let Your Body Speak', stepFocus: 'Body stillness in ruku and sujood',
  currentDay: 6, doneDays: 5, totalDays: 7, color: '#34D399', icon: 'mosque' as const,
};
const card = (over = {}, props = {}) =>
  render(<HomeJourneyCard path={{ ...path, ...over }} onOpen={jest.fn()} onSeeAll={jest.fn()} {...props} />);
const HIDDEN = { includeHiddenElements: true };
const measure = (s: ReturnType<typeof card>, width: number) =>
  fireEvent(s.getByTestId('small-arches', HIDDEN), 'layout', { nativeEvent: { layout: { width, height: 23 } } });
const setTextSize = (fontScale: number) =>
  act(() => Dimensions.set({ window: { width: 390, height: 844, scale: 3, fontScale } }));

afterEach(() => setTextSize(1));

it('keeps every arch in one row, up to 17 wide', () => {
  expect(smallArches(7, 200)).toEqual({ width: 17, gap: 7 });
  for (const total of [7, 10, 14, 21]) {
    for (const row of [119, 189, 240]) {
      const { width, gap } = smallArches(total, row);
      expect(width).toBeGreaterThan(3);
      expect(total * width + (total - 1) * gap).toBeLessThanOrEqual(row);
    }
  }
});

it('lights the finished days and outlines the next one', () => {
  const s = card();
  measure(s, 200);
  expect(s.getAllByTestId('arch-done', HIDDEN)).toHaveLength(5);
  expect(s.getAllByTestId('arch-next', HIDDEN)).toHaveLength(1);
  expect(s.getAllByTestId('arch-ahead', HIDDEN)).toHaveLength(1);
});

it('stands them side by side', () => {
  const s = card();
  measure(s, 200);
  const places = s.getAllByTestId('arch-done', HIDDEN).map((arch) => JSON.stringify(arch.props.matrix));
  expect(new Set(places).size).toBe(5);
});

it('counts finished days, not the current day', () => {
  card({ currentDay: 2, doneDays: 3 }).getByText('3 of 7 days done');
});

it('says the progress once, and hides the drawing', () => {
  const s = card();
  expect(s.getAllByText('5 of 7 days done')).toHaveLength(1);
  const row = s.getByTestId('small-arches', HIDDEN);
  expect(row.props.accessibilityElementsHidden).toBe(true);
  expect(row.props.importantForAccessibility).toBe('no-hide-descendants');
});

it('Continue can be reached: the box around it is silent', () => {
  const onOpen = jest.fn();
  const s = card({}, { onOpen });
  const box = s.getByTestId('journey-box');
  expect(box.props.accessible).toBe(false);
  expect(box.props.importantForAccessibility).toBe('no');
  fireEvent.press(s.getByRole('button', { name: 'Continue Salah Transformation' }));
  fireEvent.press(box);
  expect(onOpen).toHaveBeenCalledTimes(2);
});

it('"All paths" opens the list', () => {
  const onSeeAll = jest.fn();
  const s = card({}, { onSeeAll });
  s.getByRole('header', { name: 'Sacred Journey' });
  fireEvent.press(s.getByRole('button', { name: 'All paths' }));
  expect(onSeeAll).toHaveBeenCalledTimes(1);
});

it('puts Continue under the arches at large text sizes', () => {
  const direction = (s: ReturnType<typeof card>) =>
    StyleSheet.flatten(s.getByTestId('journey-footer').props.style).flexDirection;
  expect(direction(card())).toBe('row');
  setTextSize(1.5);
  expect(direction(card())).toBe('column');
});

it("takes the journey's own colour", () => {
  const s = card({ color: '#F87171' });
  const button = s.getByRole('button', { name: /Continue/ });
  expect(StyleSheet.flatten(button.props.style).backgroundColor).toBe('#F87171');
});

it('the Hope journey shows its name and help, and no number at all', () => {
  const s = card({ pathId: HOPE_PATH_ID, title: 'Holding On to Hope' });
  s.getByText('Holding On to Hope');
  s.getByText('Talk to someone now');
  s.getByRole('button', { name: 'All paths' });
  const words: string[] = [];
  const walk = (n: any): void => {
    if (typeof n === 'string') words.push(n);
    else if (Array.isArray(n)) n.forEach(walk);
    else if (n) walk(n.children);
  };
  walk(s.toJSON());
  expect(words.join(' ')).not.toMatch(/\d|days/);
});

it("names the journey above the lesson, in the journey's colour", () => {
  const s = card();
  const words = s.getAllByText(/Salah Transformation|Let Your Body Speak/).map((t) => t.props.children);
  expect(words).toEqual(['Salah Transformation', 'Let Your Body Speak']);
  expect(StyleSheet.flatten(s.getByText('Salah Transformation').props.style).color).toBe(
    journeyTones(path.color).accent,
  );
});

it('says the name once when there is no lesson title to show', () => {
  expect(card({ stepTitle: path.title }).getAllByText('Salah Transformation')).toHaveLength(1);
});
