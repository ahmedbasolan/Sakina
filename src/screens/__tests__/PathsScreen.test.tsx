/**
 * Journeys screen: which tab opens, what is listed, and where a tap goes.
 * Does not catch: layout, or the access rule itself (journeyAccess.test.ts).
 */
import React from 'react';
import { Dimensions, FlatList, ScrollView, StyleSheet } from 'react-native';
import { act, fireEvent, render, waitFor, within } from '@testing-library/react-native';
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
import { AVAILABLE_PATH_IDS } from '../../constants/journeyAvailability';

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
  setTextSize(1);
  mockFocus = [];
  mockProgress.mockResolvedValue([]);
  mockLastOpened.mockResolvedValue(null);
});

const setTextSize = (fontScale: number) =>
  act(() => Dimensions.set({ window: { width: 390, height: 844, scale: 3, fontScale } }));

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

const search = (s: Awaited<ReturnType<typeof open>>, text: string) => {
  fireEvent.press(s.getByLabelText('Search journeys'));
  fireEvent.changeText(s.getByPlaceholderText('Search journeys'), text);
};

it('finds a journey that is under another tab', async () => {
  mockProgress.mockResolvedValue(SIX);
  const s = await open();
  search(s, title('path_career_choice'));
  s.getByText(title('path_career_choice'));
});

it.each(['suicidal', 'Suicide', 'self harm', 'i want to die'])('reaches Holding On to Hope by searching "%s"', async (text) => {
  mockProgress.mockResolvedValue(SIX);
  const s = await open();
  search(s, text);
  s.getByText('Holding On to Hope');
  s.getByText('Talk to someone now');
});

it('does not offer it for an unrelated or half-typed search', async () => {
  const s = await open();
  search(s, 'sa');
  expect(s.queryByText('Holding On to Hope')).toBeNull();
});

it('lists Holding On to Hope above every coming-soon journey in Explore', async () => {
  const s = await open();
  const ids = s.UNSAFE_getByType(FlatList).props.data.map((p: { id: string }) => p.id);
  const firstStub = ids.findIndex((id: string) => !AVAILABLE_PATH_IDS.has(id));
  expect(firstStub).toBeGreaterThan(0);
  expect(ids.indexOf('path_hope_after_crisis')).toBe(firstStub - 1);
  // It sits past the first rows rendered, so any copy found here would be a second one under the list.
  expect(s.queryByText('Holding On to Hope')).toBeNull();
});

it('scrolls the header with the list at large text sizes, and pins it otherwise', async () => {
  const s = await open();
  const inList = () => within(s.UNSAFE_getByType(ScrollView)).queryByText('Sacred Journeys');
  expect(inList()).toBeNull();
  setTextSize(2);
  expect(inList()).not.toBeNull();
});

it('draws no line against the Hope card', async () => {
  const s = await open();
  const { ItemSeparatorComponent: Line } = s.UNSAFE_getByType(FlatList).props;
  const height = (id: string) =>
    StyleSheet.flatten(render(<Line leadingItem={{ id }} />).toJSON().props.style);
  expect(height('path_rizq_revolution').backgroundColor).toBeTruthy();
  expect(height('path_hope_after_crisis').backgroundColor).toBeUndefined();
});
