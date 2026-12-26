import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import { ALL_VERSE_REFS, getVerseByRef } from '../../../services/dailyVerseService';
import { VerseArch, verseSizes } from '../VerseArch';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

it('steps the size down with length, and never too small to read', () => {
  expect(verseSizes(75)).toEqual({ arabic: 29, translation: 18 });
  expect(verseSizes(76)).toEqual({ arabic: 26, translation: 17 });
  expect(verseSizes(180)).toEqual({ arabic: 26, translation: 17 });
  expect(verseSizes(181)).toEqual({ arabic: 22, translation: 16 });
  expect(verseSizes(5000)).toEqual({ arabic: 22, translation: 16 });
});

it.each(ALL_VERSE_REFS)('shows all of %s', (ref) => {
  const verse = { ...getVerseByRef(ref)!, dateKey: '2026-12-24' };
  const s = render(<VerseArch verse={verse} />);
  const arabic = s.getByText(verse.arabic);
  const translation = s.getByText(verse.translation);
  s.getByText(`Verse of the day · ${ref}`);
  for (const text of [arabic, translation]) {
    expect(text.props.numberOfLines).toBeUndefined();
    expect(StyleSheet.flatten(text.props.style).height).toBeUndefined();
  }
  expect(arabic.props.accessibilityLanguage).toBe('ar');
});
