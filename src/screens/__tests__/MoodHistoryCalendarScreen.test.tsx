/**
 * Mood history: what each kind of user is told and shown.
 * Does not catch: layout, the window maths (historyWindow tests) or the stats
 * maths (moodHistoryService tests).
 */
import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

let mockAuth = { user: { id: 'u' } as object | null, isGuest: false };
let mockPremium = false;
let mockSlowMonth: { month: number; days: Promise<object> } | null = null;
const mockStats = jest.fn();
const mockNavigate = jest.fn();
let mockDuas = true;
jest.mock('../../constants/features', () => ({ get DUAS_ENABLED() { return mockDuas; } }));
jest.mock('../../components/SakinaLantern', () => ({ SakinaLantern: () => null }));
const mockDetail = jest.fn();

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: (...a: unknown[]) => mockNavigate(...a), goBack: jest.fn() }),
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
      mockSlowMonth && month === mockSlowMonth.month
        ? mockSlowMonth.days
        : month === 11
        ? {
            '2026-12-21': { date: '2026-12-21', mood: 'Hopeful' },
            '2026-12-22': { date: '2026-12-22', mood: 'Lonely' },
          }
        : {},
    getStatsAndInsights: () => mockStats(),
    getDayDetail: (date: string) => mockDetail(date),
  },
}));

import { getDua, getTopic } from '../../data/duaData';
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

describe('quick taps', () => {
  afterEach(() => {
    mockSlowMonth = null;
  });

  it('never shows one month under the name of another', async () => {
    const s = await open();
    let arrive: (days: object) => void = () => {};
    mockSlowMonth = { month: 10, days: new Promise((r) => (arrive = r)) };
    fireEvent.press(s.getByLabelText('Previous month'));
    fireEvent.press(s.getByLabelText('Next month'));
    await act(async () => {});
    await act(async () => arrive({ '2026-11-30': { date: '2026-11-30', mood: 'Sad' } }));
    s.getByText('Your heart in December');
    s.getByText(/^2 days checked in/);
  });

  it('counts nothing for a month still loading', async () => {
    const s = await open();
    mockSlowMonth = { month: 10, days: new Promise(() => {}) };
    fireEvent.press(s.getByLabelText('Previous month'));
    await act(async () => {});
    expect(s.queryByText(/2 days checked in/)).toBeNull();
  });

  it('shows the last day tapped, even when the first answers late', async () => {
    const s = await open();
    const arrive: Record<string, (d: object) => void> = {};
    mockDetail.mockImplementation((date: string) => new Promise((r) => (arrive[date] = r)));
    const day = (date: string, mood: string) => ({
      date, mood, entries: [{ timestamp: 1, mood, reflectionText: `verse for ${mood}` }],
    });
    fireEvent.press(s.getByLabelText(/December 21/));
    fireEvent.press(s.getByLabelText(/December 22/));
    await act(async () => arrive['2026-12-22'](day('2026-12-22', 'Lonely')));
    await act(async () => arrive['2026-12-21'](day('2026-12-21', 'Hopeful')));
    expect(s.queryByText(/verse for Hopeful/)).toBeNull();
    s.getByText(/verse for Lonely/);
  });
});

describe('a dua for the mood they feel most', () => {
  const dua = getDua(getTopic('lonely')!.set[0].id)!;
  const CARD = `Lonely on 8 of the last 30 days. ${dua.title}, ${dua.source}`;
  beforeEach(() => {
    mockDuas = true;
    mockNavigate.mockReset();
    mockStats.mockResolvedValue({ stats, insights: [], duaMood: { mood: 'Lonely', days: 8 } });
  });
  afterEach(() => { mockDuas = true; });

  it.each([[false], [true]])('shows one card that opens the topic (Pro: %s)', async (pro) => {
    mockPremium = pro;
    const s = await open();
    s.getByText('Lonely on 8 of the last 30 days');
    s.getByText(`${dua.title}, ${dua.source}`);
    fireEvent.press(s.getByRole('button', { name: CARD }));
    expect(mockNavigate).toHaveBeenCalledWith('Dua', { topicId: 'lonely' });
  });

  it('is absent without such a mood, or with duas off', async () => {
    mockDuas = false;
    const off = await open();
    expect(off.queryByText(/of the last 30 days/)).toBeNull();
    off.unmount();
    mockDuas = true;
    mockStats.mockResolvedValue({ stats, insights: [], duaMood: null });
    expect((await open()).queryByText(/of the last 30 days/)).toBeNull();
  });

  it('is absent when history fails to load', async () => {
    mockStats.mockRejectedValue(new Error('offline'));
    expect((await open()).queryByText(/of the last 30 days/)).toBeNull();
  });
});

it('reads the translation aloud, not the words "Verse translation"', async () => {
  const s = await open();
  mockDetail.mockResolvedValue({
    date: '2026-12-21', mood: 'Sad', entries: [{ timestamp: 1, mood: 'Sad', arabicText: 'نص', englishTranslation: 'A whole verse' }],
  });
  await act(async () => { fireEvent.press(s.getByLabelText(/December 21/)); });
  const verse = s.getByRole('button', { name: 'A whole verse' });
  expect(verse.props.accessibilityState.expanded).toBe(false);
  expect(s.getByText('نص').props.accessibilityLanguage).toBe('ar');
});
