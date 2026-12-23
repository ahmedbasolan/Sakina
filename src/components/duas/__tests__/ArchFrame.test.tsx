import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import Svg, { Path } from 'react-native-svg';
import { archPath } from '../../../utils/archPath';
import { ArchFrame } from '../ArchFrame';

it('draws an arch of its own size behind its children once measured', () => {
  const { getByTestId, getByText, UNSAFE_queryAllByType } = render(
    <ArchFrame glass="#11563F">
      <Text>Provision</Text>
    </ArchFrame>,
  );
  getByText('Provision');
  expect(UNSAFE_queryAllByType(Path)).toHaveLength(0);

  fireEvent(getByTestId('arch-frame'), 'layout', {
    nativeEvent: { layout: { width: 104, height: 150 } },
  });

  const paths = UNSAFE_queryAllByType(Path);
  expect(paths.length).toBeGreaterThan(0);
  paths.forEach((p) => expect(p.props.d).toBe(archPath(104, 150)));
  expect(paths[0].props.fill).toBe('#11563F');
});

it('as open sky has no solid fill, so the night shows through', () => {
  const view = render(
    <ArchFrame sky>
      <Text>verse</Text>
    </ArchFrame>,
  );
  fireEvent(view.getByTestId('arch-frame'), 'layout', { nativeEvent: { layout: { width: 300, height: 400 } } });
  const json = JSON.stringify(view.toJSON());
  expect(json).toContain('archSky');
  expect(json).not.toContain('nightfall');
});

it('draws only the top of a very tall sky arch, and carries its sides down with borders', () => {
  // Android gives each Svg a bitmap its own size, and refuses one that is too big.
  const view = render(
    <ArchFrame sky>
      <Text>a very long verse</Text>
    </ArchFrame>,
  );
  const layout = (height: number) =>
    fireEvent(view.getByTestId('arch-frame'), 'layout', { nativeEvent: { layout: { width: 360, height } } });
  const drawn = () => view.UNSAFE_getByType(Svg).props.height;
  const sides = () => view.queryByTestId('arch-sides', { includeHiddenElements: true });

  layout(400);
  expect(drawn()).toBe(400);
  expect(sides()).toBeNull();

  layout(6000);
  expect(drawn()).toBeLessThanOrEqual(640);
  expect(StyleSheet.flatten(sides()!.props.style).top).toBe(drawn());
});
