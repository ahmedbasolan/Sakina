import React from 'react';
import { Linking } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { HopeJourneyCard } from '../HopeJourneyCard';
import { HELPLINE_URL } from '../../../constants/support';

it('shows no count and reaches a person in one tap', () => {
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  const onOpen = jest.fn();
  const { queryByText, getByText, getByRole } = render(<HopeJourneyCard title="Holding On to Hope" onOpen={onOpen} />);
  getByText('For when life feels too heavy. Go at any pace.');
  expect(queryByText(/of 7|\bdays?\b/i)).toBeNull();
  fireEvent.press(getByRole('link', { name: 'Talk to someone now' }));
  expect(openURL).toHaveBeenCalledWith(HELPLINE_URL);
  expect(onOpen).not.toHaveBeenCalled();
  fireEvent.press(getByText('Holding On to Hope'));
  expect(onOpen).toHaveBeenCalled();
});

it('shows the address when the link cannot open', async () => {
  jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no browser'));
  const s = render(<HopeJourneyCard title="Holding On to Hope" onOpen={jest.fn()} />);
  await act(async () => { fireEvent.press(s.getByRole('link', { name: 'Talk to someone now' })); });
  s.getByText('This could not open. In any browser, go to findahelpline.com');
});
