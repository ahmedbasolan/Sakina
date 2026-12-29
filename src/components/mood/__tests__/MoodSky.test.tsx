/** The month as a night sky: what each day says and whether it opens.
 *  Does not catch: star size, colour, or column alignment on a device. */
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { MoodSky } from '../MoodSky';
import { Mood } from '../../../types';

jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: () => null }));

const entry = (date: string, mood: Mood) => ({ date, mood, timestamp: 0, angleId: 'a', contentId: 'c' });
const entries = {
  '2026-12-01': entry('2026-12-01', 'Sad'),
  '2026-12-18': entry('2026-12-18', 'Calm'),
  '2026-12-22': entry('2026-12-22', 'Lonely'),
};

// The lock rule reads the real clock, so it has to agree with the `today` below.
beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 22, 12) });
});
afterEach(() => {
  jest.useRealTimers();
});

function sky(onSelect = jest.fn()) {
  return {
    onSelect,
    ...render(
      <MoodSky year={2026} month={11} entries={entries} today="2026-12-22" windowDays={7}
        selected="2026-12-18" onSelect={onSelect} />,
    ),
  };
}

it('names the day and the mood, and opens it', () => {
  const s = sky();
  const day = s.getByLabelText('December 18, Peaceful');
  expect(day.props.accessibilityState).toMatchObject({ selected: true, disabled: false });
  fireEvent.press(day);
  expect(s.onSelect).toHaveBeenCalledWith('2026-12-18');
  s.getByLabelText('December 22, Lonely, today');
});

it('keeps a locked day locked and does not name its mood', () => {
  const s = sky();
  const day = s.getByLabelText('December 1, locked — needs Sakina Pro');
  expect(day.props.accessibilityState).toMatchObject({ disabled: true });
  fireEvent.press(day);
  expect(s.onSelect).not.toHaveBeenCalled();
  expect(s.queryByLabelText(/Sad/)).toBeNull();
});

it('leaves an empty day and a day to come closed, and never calls the future locked', () => {
  const s = sky();
  expect(s.getByLabelText('December 20').props.accessibilityState).toMatchObject({ disabled: true });
  expect(s.getByLabelText('December 30').props.accessibilityState).toMatchObject({ disabled: true });
});
