/**
 * Journeys screen: which tab opens, what is listed, and where a tap goes.
 * Does not catch: layout, or the access rule itself (journeyAccess.test.ts).
 */
import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { STATIC_SPIRITUAL_PATHS } from '../../data/staticPaths';

const mockNavigate = jest.fn();
const mockProgress = jest.fn();
const mockLastOpened = jest.fn();
let mockFocus: (() => void)[] = [];

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
  useFocusEffect: (cb: () => void) => {
    const { useEffect } = jest.requireActual('react');
    useEffect(() => {
      mockFocus.push(cb);
      return cb();
    }, [cb]);
  },
}));
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: () => null }));
jest.mock('expo-haptics', () => ({ impactAsync: jest.fn(), ImpactFeedbackStyle: { Light: 'light' } }));
jest.mock('../../components/AnimatedMandala', () => ({ AnimatedMandala: () => null }));
jest.mock('../../services/pathsService', () => ({
  PathsService: {
    getInstance: () => ({
      getAllPaths: () => jest.requireActual('../../data/staticPaths').STATIC_SPIRITUAL_PATHS,
      getAllProgress: mockProgress,
      getLastOpenedPath: mockLastOpened,
    }),
  },
}));
jest.mock('../../services/subscriptionService', () => ({
  SubscriptionService: { getInstance: () => ({ isPremium: () => false }) },
}));

import PathsScreen from '../PathsScreen';

const started = (pathId: string, startDate: number, days = 1) => ({
  pathId, startDate, currentDay: days + 1, isCompleted: false,
  completedDays: Array.from({ length: days }, (_, i) => i + 1),
});
const SIX = [
  started('path_salah_transformation', 600, 5),
  started('path_marriage_seeker', 500),
  started('path_prayer_leadership', 400),
  started('path_study_journaling', 300),
  started('path_rizq_revolution', 200),
  started('path_tawbah_intensive', 100),
];
const title = (id: string) => STATIC_SPIRITUAL_PATHS.find((p) => p.id === id)!.title;

beforeEach(() => {
  jest.clearAllMocks();
  mockFocus = [];
  mockProgress.mockResolvedValue([]);
  mockLastOpened.mockResolvedValue(null);
});

async function open() {
  const screen = render(<PathsScreen />);
  await waitFor(() => screen.getByRole('tab', { selected: true }));
  return screen;
}
const selectedTab = (s: Awaited<ReturnType<typeof open>>) =>
  s.getByRole('tab', { selected: true }).props.accessibilityLabel as string;

it('opens on Explore when nothing is under way', async () => {
  expect(selectedTab(await open())).toMatch(/^Explore/);
});

it('opens on Active, features one journey and lists three more until asked', async () => {
  mockProgress.mockResolvedValue(SIX);
  const s = await open();
  expect(selectedTab(s)).toBe('Active, 6');
  s.getByLabelText('5 of 7 days done');
  expect(s.queryByText(title('path_rizq_revolution'))).toBeNull();
  fireEvent.press(s.getByText('Show 2 more'));
  s.getByText(title('path_rizq_revolution'));
  s.getByText(title('path_tawbah_intensive'));
});

it('does not move the tab when the screen is focused again', async () => {
  const s = await open();
  mockProgress.mockResolvedValue(SIX);
  await act(async () => { mockFocus.forEach((cb) => cb()); });
  expect(selectedTab(s)).toMatch(/^Explore/);
});

it('searches everything in the tab, including what was folded away', async () => {
  mockProgress.mockResolvedValue(SIX);
  const s = await open();
  fireEvent.press(s.getByLabelText('Search journeys'));
  fireEvent.changeText(s.getByPlaceholderText('Search journeys'), title('path_tawbah_intensive').slice(0, 6));
  s.getByText(title('path_tawbah_intensive'));
  expect(s.queryByText(/^Show \d+ more/)).toBeNull();
  expect(s.queryByLabelText('5 of 7 days done')).toBeNull();
});

it('shows only its own card when Holding On to Hope is the one active journey', async () => {
  mockProgress.mockResolvedValue([started('path_hope_after_crisis', 900, 2)]);
  const s = await open();
  s.getByText('Holding On to Hope');
  s.getByText('Talk to someone now');
  expect(s.queryByText(/of 7 days done/)).toBeNull();
  expect(s.queryByText('Continue')).toBeNull();
  expect(s.queryByText('No active journeys')).toBeNull();
});

it('sends a Pro-locked journey to Support and leaves a stub where it is', async () => {
  const s = await open();
  fireEvent.press(s.getByText(title('path_career_choice')));
  expect(mockNavigate).toHaveBeenCalledWith('Support');
  mockNavigate.mockClear();
  fireEvent.changeText(
    (fireEvent.press(s.getByLabelText('Search journeys')), s.getByPlaceholderText('Search journeys')),
    title('path_grief_loss'),
  );
  fireEvent.press(s.getByText(title('path_grief_loss')));
  expect(mockNavigate).not.toHaveBeenCalled();
});
