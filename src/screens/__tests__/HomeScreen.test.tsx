/**
 * Home: what it shows, in what order, and where each thing leads.
 * Does not catch: how it looks, or how it scrolls on a device.
 */
import React from 'react';
import { AccessibilityInfo, Animated, StyleSheet } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';

let mockDuas = true;
let mockReduce = false;
let mockHome: Record<string, any> = {};
const mockFetch = jest.fn();
const mockWarm = jest.fn();
const mockPrompt = { isEnabled: jest.fn(async () => false), shouldShowPrompt: jest.fn(async () => null) };

jest.mock('@react-navigation/native', () => ({ useFocusEffect: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: () => null, Ionicons: () => null }));
jest.mock('../../components/AnimatedMandala', () => ({ AnimatedMandala: () => null }));
jest.mock('../../components/TwinklingStar', () => ({ TwinklingStar: () => null }));
jest.mock('../../components/SakinaLantern', () => ({ SakinaLantern: () => null }));
jest.mock('../../constants/features', () => ({ get DUAS_ENABLED() { return mockDuas; } }));
jest.mock('../../hooks/useReduceMotion', () => ({ useReduceMotion: () => mockReduce }));
jest.mock('../../hooks/useHomeData', () => ({ useHomeData: () => mockHome }));
jest.mock('../../context/AppContext', () => ({
  useAppContext: () => ({ setSelectedMood: jest.fn(), rotationEngine: {}, setStreakCount: jest.fn(), timeFormat: '12h' }),
}));
jest.mock('../../services/guidanceWindowFetch', () => ({ fetchWindowGuidance: (...a: any[]) => mockFetch(...a) }));
jest.mock('../../services/timedReading', () => ({ warmFridayKahf: () => mockWarm() }));
jest.mock('../../services/hapticsService', () => ({ HapticsService: { impactAsync: jest.fn() } }));
jest.mock('../../services/errorLoggingService', () => ({ logServiceError: jest.fn() }));
jest.mock('../../services/moodCheckinPromptService', () => ({
  __esModule: true,
  default: { getInstance: () => mockPrompt },
  getCurrentCheckInWindow: () => 'morning',
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

import HomeScreen from '../HomeScreen';

const THURSDAY = new Date(2026, 11, 24, 10).getTime();
const home = () => ({
  prayerTimings: null,
  nextPrayer: { name: 'Asr', time: '15:17', minutesRemaining: 52 },
  loadPrayerData: jest.fn(), loadActivePath: jest.fn(), loadStreakData: jest.fn(), checkTodayMood: jest.fn(),
  currentCity: 'Sharjah', located: true,
  checkedInToday: false, setCheckedInToday: jest.fn(),
  bannerDismissed: false, setBannerDismissed: jest.fn(),
  lastCheckin: null, localSelectedMood: null, setLocalSelectedMood: jest.fn(),
  streakMilestone: null, offerSupportForMilestone: false, dismissStreakMilestone: jest.fn(),
  activePath: {
    pathId: 'path_salah_transformation', title: 'Salah Transformation', pathLabel: '7-DAY PATH',
    stepTitle: 'Let Your Body Speak', stepFocus: '', currentDay: 6, doneDays: 5, totalDays: 7,
    color: '#34D399', icon: 'mosque',
  },
  dailyVerse: { dateKey: '2026-12-24', ref: 'Test 1:1', arabic: 'نص', translation: 'A verse' },
  refreshing: false, handleRefresh: jest.fn(), now: THURSDAY,
});

const navigation = () => ({
  navigate: jest.fn(), setParams: jest.fn(), isFocused: () => true, addListener: () => () => {},
});
async function open(params?: object) {
  const nav = navigation();
  const s = render(<HomeScreen navigation={nav} route={{ params }} />);
  await act(async () => {});
  return { s, nav };
}
const words = (s: any): string[] => {
  const out: string[] = [];
  const walk = (n: any): void => {
    if (typeof n === 'string') out.push(n);
    else if (Array.isArray(n)) n.forEach(walk);
    else if (n) walk(n.children);
  };
  walk(s.toJSON());
  return out;
};

beforeEach(() => {
  mockDuas = true;
  mockReduce = false;
  mockHome = home();
  mockFetch.mockReset().mockResolvedValue({ id: 'x' });
  mockWarm.mockReset();
});

it('runs from greeting to journey in the agreed order', async () => {
  mockHome.streakMilestone = 7;
  const { s } = await open();
  const said = words(s);
  const at = (text: string | RegExp) =>
    said.findIndex((w) => (typeof text === 'string' ? w === text : text.test(w)));
  const order = [
    at('Assalamu Alaikum'), at('Asr in 52 minutes'), at(/بِسْمِ/), at('A verse'), at('-Day Streak'),
    at('How is your heart?'), at('Ask Allah'), at('Sacred Journey'),
  ];
  expect(order).not.toContain(-1);
  expect(order).toEqual([...order].sort((a, b) => a - b));
});

it('no longer repeats what has its own tab', async () => {
  const { s } = await open();
  expect(words(s).join('|')).not.toMatch(/PRAYER TIMES|JOURNAL|streak|Private to you/i);
});

it("shows another city's times to nobody", async () => {
  mockHome.located = false;
  const { s, nav } = await open();
  fireEvent.press(s.getByRole('button', { name: 'See prayer times' }));
  expect(nav.navigate).toHaveBeenCalledWith('PrayerTimes');
  expect(words(s).join(' ')).not.toMatch(/Sharjah|Asr/);
});

it('downloads Al-Kahf on a Friday only', async () => {
  const { s } = await open();
  expect(mockWarm).not.toHaveBeenCalled();
  s.unmount();
  mockHome.now = new Date(2026, 11, 25, 10).getTime();
  await open();
  expect(mockWarm).toHaveBeenCalledTimes(1);
});

it('without duas, leaves out Ask Allah and nothing else', async () => {
  mockDuas = false;
  const { s } = await open();
  expect(s.queryByText('Ask Allah')).toBeNull();
  s.getByText('How is your heart?');
  s.getByText('Sacred Journey');
});

it('Ask Allah opens the duas', async () => {
  const { s, nav } = await open();
  fireEvent.press(s.getByRole('button', { name: /Ask Allah/ }));
  expect(nav.navigate).toHaveBeenCalledWith('Library', { tab: 'duas' });
});

it('the journey opens itself, and "All paths" the list', async () => {
  const { s, nav } = await open();
  fireEvent.press(s.getByRole('button', { name: 'Continue Salah Transformation' }));
  expect(nav.navigate).toHaveBeenLastCalledWith('PathDetail', { pathId: 'path_salah_transformation' });
  fireEvent.press(s.getByRole('button', { name: 'All paths' }));
  expect(nav.navigate).toHaveBeenLastCalledWith('Journeys');
});

it('invites someone without a journey to start one', async () => {
  mockHome.activePath = null;
  const { s, nav } = await open();
  fireEvent.press(s.getByRole('button', { name: /Start a Guided Journey/ }));
  expect(nav.navigate).toHaveBeenCalledWith('Journeys');
});

it('keeps the check-in banner until it is dismissed', async () => {
  const { s } = await open();
  s.getByText(/Your heart has a story today/);
  mockHome.checkedInToday = true;
  expect((await open()).s.queryByText(/Your heart has a story today/)).toBeNull();
});

it('a reminder still opens the mood pop-up', async () => {
  const { nav, s } = await open({ openCheckIn: true, window: 'night' });
  expect(nav.setParams).toHaveBeenCalledWith({ openCheckIn: undefined, window: undefined });
  expect(s.UNSAFE_getByProps({ window: 'night' }).props.visible).toBe(true);
});

it('a mood opens its guidance, as a check-in', async () => {
  const { s, nav } = await open();
  await act(async () => { fireEvent.press(s.getByRole('button', { name: 'Peaceful' })); });
  expect(mockFetch).toHaveBeenCalledWith({}, 'Calm');
  expect(nav.navigate).toHaveBeenCalledWith('Guidance', {
    experience: { id: 'x' }, mood: 'Calm', islamicTerm: 'Peaceful',
  });
});

it('puts the old mood back when a new one fails to load', async () => {
  mockHome.localSelectedMood = 'Sad';
  mockFetch.mockRejectedValue(new Error('offline'));
  const { s, nav } = await open();
  await act(async () => { fireEvent.press(s.getByRole('button', { name: 'Peaceful' })); });
  expect(mockHome.setLocalSelectedMood.mock.calls).toEqual([['Calm'], ['Sad']]);
  expect(nav.navigate).not.toHaveBeenCalled();
});

it('marks the bismillah as Arabic', async () => {
  const { s } = await open();
  expect(s.getByText(/بِسْمِ/).props.accessibilityLanguage).toBe('ar');
});

describe('the entrance', () => {
  const opacity = (s: any) =>
    StyleSheet.flatten(s.UNSAFE_getAllByProps({ testID: 'home-content' })[0].props.style).opacity;

  it('is skipped under Reduce Motion', async () => {
    mockReduce = true;
    const { s } = await open();
    expect(opacity(s)).toBe(1);
  });

  it('ends on a plain number', async () => {
    let finish: (r: { finished: boolean }) => void = () => {};
    const parallel = jest.spyOn(Animated, 'parallel').mockReturnValue({
      start: (cb: any) => { finish = cb; }, stop: jest.fn(), reset: jest.fn(),
    } as any);
    const { s } = await open();
    expect(typeof opacity(s)).not.toBe('number');
    act(() => finish({ finished: true }));
    expect(opacity(s)).toBe(1);
    parallel.mockRestore();
  });
});

it('says so when a mood could not open, and clears it on the next tap', async () => {
  const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  say.mockClear();
  const FAILED = 'This could not open. Please try again.';
  const { s } = await open();
  mockFetch.mockResolvedValueOnce(null);
  await act(async () => { fireEvent.press(s.getByRole('button', { name: 'Sad' })); });
  s.getByText(FAILED);
  expect(say.mock.calls).toEqual([[FAILED]]);
  mockFetch.mockRejectedValueOnce(new Error('offline'));
  await act(async () => { fireEvent.press(s.getByRole('button', { name: 'Sad' })); });
  s.getByText(FAILED);
  mockFetch.mockResolvedValueOnce({ content: {}, angle: {} });
  await act(async () => { fireEvent.press(s.getByRole('button', { name: 'Sad' })); });
  expect(s.queryByText(FAILED)).toBeNull();
});

it('starts its headings at the greeting', async () => {
  const { s } = await open();
  s.getByRole('header', { name: 'Assalamu Alaikum' });
});

it('the greeting ends on plain numbers', async () => {
  mockReduce = true;
  const { s } = await open();
  mockReduce = false;
  let node: any = s.getByText('Assalamu Alaikum').parent;
  const opacities = [];
  for (; node; node = node.parent) opacities.push(StyleSheet.flatten(node.props.style)?.opacity);
  expect(opacities).toContain(1);
  expect(opacities.filter((o) => typeof o === 'object')).toEqual([]);
});
