/**
 * The verse page's controls. Does not catch: whether the solid part covers
 * enough on a phone, or the reader forgetting to use the height.
 */
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '../../../theme/DesignSystem';
import { ReaderControls } from '../ReaderControls';

const controls = (onHeight = jest.fn()) =>
  render(
    <ReaderControls bottomInset={34} onHeight={onHeight}>
      <Text>1 / 7</Text>
    </ReaderControls>,
  );

it('sit on a solid base, so the text behind never shows through', () => {
  const view = controls();
  view.getByText('1 / 7');
  const base = StyleSheet.flatten(view.getByTestId('reader-controls-base').props.style);
  expect(base.backgroundColor).toBe(Colors.celestialWash[2]);
});

it('fade in at the top edge only', () => {
  const { colors } = controls().UNSAFE_getByType(LinearGradient).props;
  expect(colors).toEqual([`${Colors.celestialWash[2]}00`, Colors.celestialWash[2]]);
});

it('report their height, for the page to leave that much room', () => {
  const onHeight = jest.fn();
  const view = controls(onHeight);
  fireEvent(view.getByTestId('reader-controls'), 'layout', {
    nativeEvent: { layout: { height: 212 } },
  });
  expect(onHeight).toHaveBeenCalledWith(212);
});
