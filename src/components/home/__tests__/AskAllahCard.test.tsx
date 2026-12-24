import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

let mockLantern: { animated?: boolean } = {};
jest.mock('../../SakinaLantern', () => ({
  SakinaLantern: (p: { animated?: boolean }) => { mockLantern = p; return null; },
}));

import { AskAllahCard } from '../AskAllahCard';

it('is one button: its title, then its line, beside a still lantern', () => {
  const onPress = jest.fn();
  const s = render(<AskAllahCard onPress={onPress} />);
  fireEvent.press(s.getByRole('button', { name: 'Ask Allah. Find a dua for what you need' }));
  expect(onPress).toHaveBeenCalledTimes(1);
  s.getByText('Ask Allah');
  s.getByText('Find a dua for what you need');
  expect(mockLantern.animated).toBe(false);
});
