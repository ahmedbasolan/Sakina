/**
 * The three windows: light fades both ways, and a label stays readable on it.
 * Does not catch: how the fade looks on a phone.
 */
import React from 'react';
import { AccessibilityInfo, Animated, StyleSheet } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { getDua, getTopic } from '../../../data/duaData';
import { DuaWindows } from '../DuaWindows';

const duas = getTopic('work')!.set.map(({ id }) => getDua(id)!);
const hidden = { includeHiddenElements: true };
const draw = (open: number) => <DuaWindows duas={duas} open={open} onOpen={jest.fn()} />;

let timing: jest.SpyInstance;
beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  timing = jest.spyOn(Animated, 'timing');
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

async function start() {
  const s = render(draw(0));
  await act(async () => {});
  s.getAllByTestId('arch-frame').forEach((a) =>
    fireEvent(a, 'layout', { nativeEvent: { layout: { width: 110, height: 72 } } }),
  );
  return s;
}
const opacity = (s: Awaited<ReturnType<typeof start>>, id: string) =>
  s.getAllByTestId(id, hidden).map((n) => StyleSheet.flatten(n.props.style).opacity);

it('settles on plain numbers: one lit window, dark words only on light', async () => {
  const s = await start();
  expect(opacity(s, 'arch-light')).toEqual([1, 0, 0]);
  expect(opacity(s, 'label-dark')).toEqual([1, 0, 0]);
  expect(opacity(s, 'label-light')).toEqual([0, 1, 1]);
});

it('fades one window out while the other fills, then settles', async () => {
  const s = await start();
  timing.mockClear();
  s.rerender(draw(1));
  expect(timing.mock.calls.map((c) => c[1].toValue).sort()).toEqual([0, 1]);
  await act(async () => void jest.advanceTimersByTime(400));
  expect(opacity(s, 'arch-light')).toEqual([0, 1, 0]);
  expect(opacity(s, 'label-dark')).toEqual([0, 1, 0]);
});

it('changes at once under Reduce Motion', async () => {
  (AccessibilityInfo.isReduceMotionEnabled as jest.Mock).mockResolvedValue(true);
  const s = await start();
  timing.mockClear();
  s.rerender(draw(2));
  expect(timing).not.toHaveBeenCalled();
  expect(opacity(s, 'arch-light')).toEqual([0, 0, 1]);
});
