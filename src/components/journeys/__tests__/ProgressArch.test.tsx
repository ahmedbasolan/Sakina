import React from 'react';
import { render } from '@testing-library/react-native';
import { ProgressArch } from '../ProgressArch';

jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: () => null }));

const HEIGHT = 56;
const arch = (done: number, total: number) => (
  <ProgressArch done={done} total={total} icon="ring" color="#F87171" />
);
const light = (done: number, total: number) =>
  render(arch(done, total)).queryByTestId('progress-light', { includeHiddenElements: true });

it('is empty before the first day', () => {
  expect(light(0, 7)).toBeNull();
});

it.each([
  [2, 7, (HEIGHT * 2) / 7],
  [7, 7, HEIGHT],
  [9, 7, HEIGHT],
])('%i of %i fills from the floor', (done, total, height) => {
  const rect = light(done, total)!;
  expect(rect.props.height).toBeCloseTo(height, 3);
  expect(rect.props.y).toBeCloseTo(HEIGHT - height, 3);
});

it('gives two arches on one screen ids of their own', () => {
  const json = JSON.stringify(
    render(
      <>
        {arch(1, 7)}
        {arch(2, 7)}
      </>,
    ).toJSON(),
  );
  const ids = [...json.matchAll(/"name":"(progress[^"]+)"/g)].map((m) => m[1]);
  expect(ids.length).toBeGreaterThanOrEqual(4);
  expect(new Set(ids).size).toBe(ids.length);
});

it('is silent: the row says the progress', () => {
  expect(render(arch(2, 7)).queryByTestId('progress-arch')).toBeNull();
});
