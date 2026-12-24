/** Each mood gets the full width, so a long name is never split mid-word.
 *  Does not catch: how the text really wraps on a device. */
import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import { MoodTotals } from '../MoodTotals';

it('gives every mood a line of its own', () => {
  const s = render(<MoodTotals counts={{ Overwhelmed: 10, Lonely: 8, Angry: 1 }} />);
  const rows = s.getAllByTestId('mood-total');
  expect(rows).toHaveLength(3);
  for (const row of rows) {
    const style = StyleSheet.flatten(row.props.style);
    expect(style.width).toBe('100%');
    expect(style.flexBasis).toBeUndefined();
  }
  s.getByText('Overwhelmed');
  s.getByText('10 days');
  s.getByText('1 day');
});
