/**
 * The PREMIUM badge says "Pro opens this". It must sit only on journeys
 * Pro actually opens — not on contentless "Coming soon" stubs, which are
 * locked for everyone (a Pro user saw PREMIUM on sixteen of them).
 *
 * WHAT THIS DOES NOT CATCH: layout, and whether the screen passes the right
 * access to each row (PathsScreen.test.tsx covers a locked tap).
 */
import React from 'react';
import { render } from '@testing-library/react-native';
import { JourneyRow } from '../JourneyRow';
import { ProgressArch } from '../ProgressArch';

jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: () => null }));

const path = { id: 'path_rizq_revolution', title: 'Rizq', theme: 'Overwhelmed' as const, target: 'Trust', duration: 7 };
const noop = () => {};

it('shows PREMIUM on a journey Pro would open', () => {
  render(
    <JourneyRow path={path} isLocked proLocked statusLabel="Sakina Pro exclusive" onPress={noop} />,
  ).getByText('PREMIUM');
});

it('does not show PREMIUM on a Coming soon stub', () => {
  const { queryByText, getByText } = render(
    <JourneyRow path={path} isLocked proLocked={false} statusLabel="Coming soon" onPress={noop} />,
  );
  getByText('Coming soon');
  expect(queryByText('PREMIUM')).toBeNull();
});

it('says why a locked journey is locked', () => {
  render(
    <JourneyRow path={path} isLocked proLocked statusLabel="Free from Nov 12" onPress={noop} />,
  ).getByLabelText(/locked, free from nov 12/);
});

it('shows progress once started, and the aim before', () => {
  const progress = { pathId: path.id, currentDay: 5, startDate: 1, completedDays: [1, 2, 3, 4], isCompleted: false };
  render(<JourneyRow path={path} isLocked={false} userProgress={progress} onPress={noop} />).getByText('4 of 7 days done');
  render(<JourneyRow path={path} isLocked={false} onPress={noop} />).getByText('Trust');
});

it('keeps the Pro early access label on an open journey', () => {
  render(
    <JourneyRow path={path} isLocked={false} statusLabel="Pro early access" onPress={noop} />,
  ).getByText('Pro early access');
});

describe('the small arch', () => {
  const started = (completedDays: number[]) => ({
    pathId: path.id, currentDay: completedDays.length + 1, startDate: 1, completedDays, isCompleted: false,
  });
  const arch = (row: React.ReactElement) => render(row).UNSAFE_queryAllByType(ProgressArch)[0]?.props;

  it('fills with the days done, in the journey’s own colour', () => {
    const marriage = { ...path, id: 'path_marriage_seeker', duration: 14 };
    expect(arch(<JourneyRow path={marriage} isLocked={false} userProgress={started([1, 2])} onPress={noop} />))
      .toMatchObject({ done: 2, total: 14, color: '#F87171' });
  });

  it('is empty on a journey not started, which keeps its own line', () => {
    const row = <JourneyRow path={path} isLocked={false} onPress={noop} />;
    expect(arch(row)).toMatchObject({ done: 0 });
    render(row).getByText('Trust');
  });

  it('says "Not begun yet" when opened but no day is done', () => {
    render(<JourneyRow path={path} isLocked={false} userProgress={started([])} onPress={noop} />)
      .getByLabelText('Rizq, Not begun yet');
  });

  it('gives way to the lock on a locked journey', () => {
    expect(arch(<JourneyRow path={path} isLocked statusLabel="Coming soon" onPress={noop} />)).toBeUndefined();
  });
});
