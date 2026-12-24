import React from 'react';
import { StyleSheet, ViewStyle } from 'react-native';
import { render } from '@testing-library/react-native';
import { MoodCheckInModal } from '../MoodCheckInModal';

jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: () => null, Ionicons: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../../services/hapticsService', () => ({ HapticsService: { impactAsync: jest.fn(), selectionAsync: jest.fn() } }));

it('mood cards grow with large text instead of cutting it', () => {
  const s = render(
    <MoodCheckInModal visible window="morning" onSelectMood={jest.fn()} onDismiss={jest.fn()} />,
  );
  const styles: ViewStyle[] = s.UNSAFE_root
    .findAll((n: { props: { style?: ViewStyle } }) => !!n.props.style)
    .map((n: { props: { style?: ViewStyle } }) => StyleSheet.flatten(n.props.style));
  expect(styles.filter((x) => x?.height === 94 || x?.height === 76)).toHaveLength(0);
  expect(styles.some((x) => x?.minHeight === 94)).toBe(true);
  expect(styles.some((x) => x?.minHeight === 76)).toBe(true);
});
