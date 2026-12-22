/**
 * Mood history: what each kind of user is told and shown.
 * Does not catch: layout, the window maths (historyWindow tests) or the stats
 * maths (moodHistoryService tests).
 */
import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

let mockAuth = { user: { id: 'u' } as object | null, isGuest: false };
let mockPremium = false;
const mockStats = jest.fn();
const mockDetail = jest.fn();

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
  useFocusEffect: (cb: () => void) => jest.requireActual('react').useEffect(cb, [cb]),
}));
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: () => null }));
jest.mock('../../components/AnimatedMandala', () => ({ AnimatedMandala: () => null }));
jest.mock('../../components/EmptyStates', () => {
  const { Text } = jest.requireActual('react-native');
  return { NoReflections: () => <Text>start reflecting</Text> };
});
jest.mock('../../context/AuthContext', () => ({ useAuth: () => mockAuth }));
jest.mock('../../services/hapticsService', () => ({ HapticsService: { impactAsync: jest.fn() } }));
jest.mock('../../services/errorLoggingService', () => ({ logServiceError: jest.fn() }));
jest.mock('../../services/subscriptionService', () => ({
  SubscriptionService: { getInstance: () => ({ isPremium: () => mockPremium }) },
}));
jest.mock('../../services/freemiumService', () => ({
  PREMIUM_HISTORY_WINDOW_DAYS: 90,
  FreemiumService: {
    getInstance: () => ({ getCurrentLimits: () => ({ historyWindowDays: mockPremium ? 90 : 30 }) }),
  },
}));
jest.mock('../../services/moodHistoryService', () => ({
  moodHistoryService: {
    getMoodCalendar: async (_y: number, month: number) =>
      month === 11
        ? {
            '2026-12-21': { date: '2026-12-21', mood: 'Hopeful' },
            '2026-12-22': { date: '2026-12-22', mood: 'Lonely' },
          }
        : {},
    getStatsAndInsights: () => mockStats(),
    getDayDetail: (date: string) => mockDetail(date),
  },
}));

import MoodHistoryCalendarScreen from '../MoodHistoryCalendarScreen';

const stats = {
  totalDaysTracked: 67, currentStreak: 2, longestStreak: 9, mostCommonMood: 'Hopeful', positivePercentage: 52,
  moodCounts: { Hopeful: 16, Calm: 14, Lonely: 1 },
  loggedThisWeek: [false, true, true, false, false, false, false],
};

beforeEach(() => {
  jest.useFakeTimers({
    now: new Date('2026-12-22T15:00:00'),
    doNotFake: ['setTimeout', 'setInterval', 'setImmediate', 'clearTimeout', 'clearInterval',
      'clearImmediate', 'nextTick', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
  });
  mockAuth = { user: { id: 'u' }, isGuest: false };
  mockPremium = false;
  mockStats.mockResolvedValue({ stats, insights: [] });
  mockDetail.mockReset().mockResolvedValue(null);
});
afterEach(() => jest.useRealTimers());

async function open() {
  const s = render(<MoodHistoryCalendarScreen />);
  await waitFor(() => s.getByText(/^Your heart in/));
  return s;
}

it('tells a signed-in user and a guest the truth about where moods live', async () => {
  const signedIn = await open();
  signedIn.getByText('2 days checked in, one star each. Private to your account.');
  expect(signedIn.queryByText(/Encrypted|Never shared/)).toBeNull();
  signedIn.unmount();
  mockAuth = { user: null, isGuest: true };
  (await open()).getByText('2 days checked in, one star each. Stays on this phone.');
});

it('names the month and follows the arrows', async () => {
  const s = await open();
  s.getByText('Your heart in December');
  fireEvent.press(s.getByLabelText('Previous month'));
  await waitFor(() => s.getByText('Your heart in November'));
});

it('keeps the streak slim, with no ring, titles or percentages', async () => {
  const s = await open();
  s.getByText('2-day streak');
  s.getByLabelText('2-day streak, checked in 2 days this week');
  expect(s.queryByText(/Finding Rhythm|Building Up|Top Mood|%/)).toBeNull();
});

it('gives a free user the headline and a colour key, not the day counts', async () => {
  const s = await open();
  s.getByText('Mostly hopeful, then peaceful');
  s.getByText('Across the 67 days you have checked in');
  s.getByLabelText('Mood colours');
  s.getByText('How often you feel each mood');
  expect(s.queryByText('16 days')).toBeNull();
});

it('gives a Pro user the counts and no separate key', async () => {
  mockPremium = true;
  const s = await open();
  s.getByText('16 days');
  s.getByText('1 day');
  expect(s.queryByLabelText('Mood colours')).toBeNull();
  expect(s.queryByText('How often you feel each mood')).toBeNull();
});

it('invites someone with no check-ins, without a headline or an upsell', async () => {
  mockStats.mockResolvedValue({
    stats: { ...stats, totalDaysTracked: 0, currentStreak: 0, moodCounts: {}, loggedThisWeek: Array(7).fill(false) },
    insights: [],
  });
  const s = await open();
  s.getByText('start reflecting');
  s.getByText('Check in today to begin');
  expect(s.queryByText(/^Mostly/)).toBeNull();
  expect(s.queryByText('How often you feel each mood')).toBeNull();
});

it('opens today again from its row', async () => {
  const s = await open();
  s.getByText('Today, lonely');
  fireEvent.press(s.getByText('Read again'));
  await waitFor(() => expect(mockDetail).toHaveBeenCalledWith('2026-12-22'));
});
