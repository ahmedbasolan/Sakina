import React from 'react';
import { render } from '@testing-library/react-native';
import { JourneyCorridor } from '../JourneyCorridor';

it('reads as one line', () => {
  render(<JourneyCorridor total={7} done={5} color="#F87171" />).getByLabelText('5 of 7 days done');
});
