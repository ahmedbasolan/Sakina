import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { HeartSection } from '../HeartSection';

const at = (day: number, hour: number) => new Date(2026, 11, day, hour).getTime();
const NOW = at(24, 21);
const section = (props: Partial<React.ComponentProps<typeof HeartSection>> = {}) =>
  render(
    <HeartSection selected={null} loading={null} lastCheckin={null} now={NOW} onPick={jest.fn()} {...props} />,
  );
const state = (s: ReturnType<typeof section>, name: string) =>
  s.getByRole('button', { name }).props.accessibilityState;

it('offers all nine moods by the names people see, in the agreed order', () => {
  const s = section();
  expect(s.getAllByRole('button').map((b) => b.props.accessibilityLabel)).toEqual([
    'Grateful', 'Hopeful', 'Peaceful', 'Overwhelmed', 'Lonely', 'Sad', 'Tired', 'Guilty', 'Angry',
  ]);
  s.getByRole('header', { name: 'How is your heart?' });
});

it('passes on the mood that was tapped', () => {
  const onPick = jest.fn();
  fireEvent.press(section({ onPick }).getByRole('button', { name: 'Peaceful' }));
  expect(onPick).toHaveBeenCalledWith('Calm');
});

it('announces the chosen mood as selected', () => {
  const s = section({ selected: 'Sad' });
  expect(state(s, 'Sad').selected).toBe(true);
  expect(state(s, 'Tired').selected).toBe(false);
});

it('while one loads it is busy, and no other can be tapped', () => {
  const onPick = jest.fn();
  const s = section({ loading: 'Sad', onPick });
  expect(state(s, 'Sad').busy).toBe(true);
  expect(state(s, 'Tired')).toMatchObject({ busy: false, disabled: true });
  fireEvent.press(s.getByRole('button', { name: 'Tired' }));
  expect(onPick).not.toHaveBeenCalled();
});

it.each([
  [8, 'You said lonely this morning. Has it changed?'],
  [14, 'You said lonely this afternoon. Has it changed?'],
  [20, 'You said lonely this evening. Has it changed?'],
])('a check-in at %i:00 today', (hour, words) => {
  section({ lastCheckin: { moodId: 'Lonely', timestamp: at(24, hour) } }).getByText(words);
});

it("invites, without mentioning yesterday's mood", () => {
  const invitation = 'Tap your mood — and let the Quran meet you there';
  section({ lastCheckin: { moodId: 'Lonely', timestamp: at(23, 20) } }).getByText(invitation);
  section().getByText(invitation);
});

it('says Peaceful, never Calm', () => {
  section({ lastCheckin: { moodId: 'Calm', timestamp: at(24, 8) } }).getByText(/You said peaceful/);
});

it('shows a banner under the line when given one', () => {
  section({ banner: <Text>banner</Text> }).getByText('banner');
});
