/** Tabs on the main screens: announced properly and big enough to tap.
 *  Does not catch: how the underline looks, or wrapping at large text. */
import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { UnderlineTabs } from '../UnderlineTabs';

const tabs = [
  { key: 'saved' as const, label: 'Saved', count: 2 },
  { key: 'surahs' as const, label: 'Surahs', count: 114 },
];

it('announces name, count and selection, and is big enough to tap', () => {
  const onChange = jest.fn();
  const { getByLabelText } = render(<UnderlineTabs tabs={tabs} active="saved" onChange={onChange} />);
  expect(getByLabelText('Saved, 2').props.accessibilityState).toMatchObject({ selected: true });
  const surahs = getByLabelText('Surahs, 114');
  expect(StyleSheet.flatten(surahs.props.style)).toMatchObject({ minWidth: 44, minHeight: 44 });
  fireEvent.press(surahs);
  expect(onChange).toHaveBeenCalledWith('surahs');
});

it('leaves a zero count out of the label', () => {
  const { getByLabelText } = render(
    <UnderlineTabs tabs={[{ key: 'done', label: 'Done', count: 0 }]} active="done" onChange={() => {}} />,
  );
  getByLabelText('Done');
});
