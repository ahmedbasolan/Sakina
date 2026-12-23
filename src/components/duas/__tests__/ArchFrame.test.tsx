import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { Path } from 'react-native-svg';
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
