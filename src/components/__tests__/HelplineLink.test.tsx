import React from 'react';
import { AccessibilityInfo, Linking } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { HelplineLink } from '../HelplineLink';

it('says the address aloud as well as showing it when the link cannot open', async () => {
  jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no browser'));
  const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  const s = render(<HelplineLink />);
  await act(async () => { fireEvent.press(s.getByRole('link', { name: 'Talk to someone now' })); });
  const words = 'This could not open. In any browser, go to findahelpline.com';
  s.getByText(words);
  expect(say.mock.calls).toEqual([[words]]);
});
