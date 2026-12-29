/** Moving between pages of guidance and of a journey lesson, with and without Reduce Motion. */
import React from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { render } from '@testing-library/react-native';

let mockReduce = false;
jest.mock('../../hooks/useReduceMotion', () => ({ useReduceMotion: () => mockReduce }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../../services/hapticsService', () => ({ HapticsService: {} }));
jest.mock('react-native-gesture-handler', () => {
  const pan: any = new Proxy({}, { get: () => () => pan });
  return { Gesture: { Pan: () => pan }, GestureDetector: ({ children }: any) => children };
});

import GuidanceHeader from '../GuidanceHeader';
import LayerContainer from '../LayerContainer';
import LayerPager from '../LayerPager';

const page = (current: number) => (
  <>
    <GuidanceHeader mood="Sad" islamicTerm="" label="Dua" onBack={jest.fn()} onOptionsPress={jest.fn()} activeIndex={current} totalCards={3} />
    <LayerContainer currentLayer={current} totalLayers={3} onLayerChange={jest.fn()}><Text>words</Text></LayerContainer>
    <LayerPager total={3} current={current} />
  </>
);
const start = { start: jest.fn(), stop: jest.fn(), reset: jest.fn() } as any;
let moves: jest.SpyInstance[];

beforeEach(() => {
  mockReduce = false;
  moves = [jest.spyOn(Animated, 'spring').mockReturnValue(start), jest.spyOn(Animated, 'timing').mockReturnValue(start)];
});
afterEach(() => jest.restoreAllMocks());

const opacityOf = (s: ReturnType<typeof render>) => {
  for (let node = s.getByText('words').parent; node; node = node.parent) {
    const { opacity } = StyleSheet.flatten(node.props.style) ?? ({} as any);
    if (opacity !== undefined) return typeof opacity === 'number' ? opacity : opacity.__getValue();
  }
};

it('moves by default', () => {
  render(page(0)).rerender(page(1));
  moves.forEach((move) => expect(move).toHaveBeenCalled());
});

it('starts nothing under Reduce Motion, and is fully drawn at once', () => {
  mockReduce = true;
  const s = render(page(0));
  s.rerender(page(1));
  // React Native's own TouchableOpacity settles a button's opacity when it is enabled.
  const ours = moves.flatMap((move) => move.mock.calls).filter(([, to]) => to.duration !== 250);
  expect(ours).toEqual([]);
  expect(opacityOf(s)).toBe(1);
});

it('marks the name of the page as a heading', () => {
  render(page(1)).getByRole('header', { name: 'Dua' });
});
