/**
 * The Hope journey is never counted, on any screen its lessons pass through.
 * Does not catch: Home, which reads its card inline in HomeScreen.
 */
import React from 'react';
import { render } from '@testing-library/react-native';
import { STATIC_SPIRITUAL_PATHS } from '../../data/staticPaths';
import { UserPathProgress } from '../../types';
import { HOPE_PATH_ID } from '../../utils/journeyShelf';
import PathCompletionCelebration from '../PathCompletionCelebration';
import PathTopBar from '../PathTopBar';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@expo/vector-icons', () => ({
  MaterialCommunityIcons: () => null,
  Ionicons: () => null,
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../../config/supabaseClient', () => ({ supabase: {} }));
jest.mock('../../services/errorLoggingService', () => ({ logServiceError: jest.fn() }));
jest.mock('../../services/hapticsService', () => ({
  HapticsService: { impactAsync: jest.fn(), notificationAsync: jest.fn() },
}));

const COUNTED = /\bday \d|\d+ days|\d+ of \d+|\d+\/\d+|%|one more day/i;

const card = (id: string, day: number) => {
  const path = STATIC_SPIRITUAL_PATHS.find((p) => p.id === id)!;
  const userProgress = {
    pathId: id,
    startDate: 1,
    currentDay: day + 1,
    isCompleted: false,
    completedDays: Array.from({ length: day }, (_, i) => i + 1),
  } as UserPathProgress;
  return render(
    <PathCompletionCelebration
      visible
      path={path}
      step={path.dailySteps[day - 1]}
      userProgress={userProgress}
      onContinue={jest.fn()}
      onClose={jest.fn()}
      onSupport={jest.fn()}
    />,
  );
};
const words = (view: ReturnType<typeof render>) =>
  view
    .queryAllByText(/./)
    .map((t) => [t.props.children].flat(9).join(''))
    .join(' | ');

it.each([1, 6, 7])('ends day %i without counting it', (day) => {
  expect(words(card(HOPE_PATH_ID, day))).not.toMatch(COUNTED);
});

it('still counts the others', () => {
  expect(words(card('path_rizq_revolution', 3))).toMatch(/3 of 7 days/);
});

it('names the journey in the lesson bar instead of the day', () => {
  const view = render(
    <PathTopBar
      currentDay={3}
      totalDays={7}
      completedDays={2}
      title="Holding On to Hope"
      onBack={jest.fn()}
    />,
  );
  view.getByText('Holding On to Hope');
  expect(words(view)).not.toMatch(COUNTED);
});

it('ends Hope with no confetti and no ask for money, though others keep both', () => {
  const confetti = (view: ReturnType<typeof render>) => view.queryByTestId('confetti');
  const hope = card(HOPE_PATH_ID, 7);
  expect(confetti(hope)).toBeNull();
  expect(hope.queryByLabelText(/support/i)).toBeNull();
  const rizq = card('path_rizq_revolution', 7);
  expect(confetti(rizq)).not.toBeNull();
  expect(rizq.queryByLabelText(/support/i)).not.toBeNull();
});
