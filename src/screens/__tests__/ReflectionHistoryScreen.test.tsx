/**
 * Journal: the question, the ways to begin, and never losing what was written.
 * Does not catch: keyboard behaviour, or whether SQLite really stored the row.
 */
import React from 'react';
import { AppState, Dimensions, Modal, StyleSheet, ViewStyle } from 'react-native';
import { act, fireEvent, render, waitFor, within } from '@testing-library/react-native';
import { formatDateYMD } from '../../utils/date';

const mockMoods = jest.fn();
const mockInsert = jest.fn();
const mockFreeform = jest.fn();
const mockSaved = jest.fn();
let mockFocus: (() => void)[] = [];

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn() }),
  useFocusEffect: (cb: () => void) => {
    jest.requireActual('react').useEffect(() => {
      mockFocus.push(cb);
      return cb();
    }, [cb]);
  },
}));
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: () => null, Ionicons: () => null }));
jest.mock('../../components/AnimatedMandala', () => ({ AnimatedMandala: () => null }));
jest.mock('../../services/errorLoggingService', () => ({ logServiceError: jest.fn() }));
jest.mock('../../services/reflectionRepository', () => ({
  getFreeformReflections: () => mockFreeform(),
  insertFreeformReflection: (...a: unknown[]) => mockInsert(...a),
}));
jest.mock('../../services/rotationEngine', () => ({
  RotationEngine: { getInstance: () => ({ getSavedReflections: () => mockSaved() }) },
}));
jest.mock('../../services/moodHistoryService', () => ({
  moodHistoryService: { getMoodCalendar: () => mockMoods() },
}));
jest.mock('../../services/freemiumService', () => ({
  PREMIUM_HISTORY_WINDOW_DAYS: 90,
  FreemiumService: {
    getInstance: () => ({ getCurrentLimits: () => ({ historyWindowDays: 30 }), isPremium: () => false }),
  },
}));

import ReflectionHistoryScreen from '../ReflectionHistoryScreen';
import { ArchFrame } from '../../components/duas/ArchFrame';

const GENERAL = 'What would you like to tell Allah today?';
const felt = (mood: string) => ({ [formatDateYMD()]: { date: formatDateYMD(), mood } });
const BODY = 'Write freely — even a few words count';

beforeEach(() => {
  mockFocus = [];
  mockMoods.mockReset().mockResolvedValue({});
  mockInsert.mockReset().mockResolvedValue(undefined);
  mockFreeform.mockReset().mockResolvedValue([]);
  mockSaved.mockReset().mockResolvedValue([]);
});

async function open() {
  const s = render(<ReflectionHistoryScreen />);
  await act(async () => {});
  return s;
}

it('says where entries live and claims no encryption', async () => {
  const s = await open();
  s.getByText('Stays on this phone.');
  expect(s.queryByText(/Encrypted/)).toBeNull();
});

it('uses the lit page as the empty state', async () => {
  const s = await open();
  s.getByText(GENERAL);
  s.getByText('Or begin with');
  expect(s.queryByText('Your journal is empty')).toBeNull();
});

it('starts from the mood of today, Guilty included', async () => {
  mockMoods.mockResolvedValue(felt('Guilty'));
  const s = await open();
  s.getByText('You felt guilty today. What would you like to tell Allah about it?');
  fireEvent.press(s.getByText('Start writing'));
  expect(s.getByLabelText('GUILTY').props.accessibilityState).toMatchObject({ selected: true });
});

it('still shows entries and a general question when the mood lookup fails', async () => {
  mockMoods.mockRejectedValue(new Error('offline'));
  mockFreeform.mockResolvedValue([{ id: '1', title: 'My week', content: 'Slow days', createdAt: 1 }]);
  const s = await open();
  s.getByText(GENERAL);
  s.getByText('My week');
});

it('asks again when the tab is opened again', async () => {
  const s = await open();
  mockMoods.mockResolvedValue(felt('Hopeful'));
  await act(async () => { mockFocus.forEach((cb) => cb()); });
  s.getByText(/^You felt hopeful today/);
});

it('keeps entries on screen when a reload fails', async () => {
  mockFreeform.mockResolvedValueOnce([{ id: '1', title: 'My week', content: 'Slow days', createdAt: 1 }]);
  const s = await open();
  mockFreeform.mockRejectedValue(new Error('busy'));
  await act(async () => { mockFocus.forEach((cb) => cb()); });
  s.getByText('My week');
});

it('keeps the words and says so when saving fails', async () => {
  mockInsert.mockRejectedValueOnce(new Error('disk full'));
  const s = await open();
  fireEvent.press(s.getByText('Start writing'));
  fireEvent.changeText(s.getByPlaceholderText(BODY), 'Ya Allah');
  await act(async () => { fireEvent.press(s.getByLabelText('Save reflection')); });
  s.getByText('This could not be saved. Your words are still here. Please try again.');
  expect(s.getByPlaceholderText(BODY).props.value).toBe('Ya Allah');
  await act(async () => { fireEvent.press(s.getByLabelText('Save reflection')); });
  await waitFor(() => expect(s.queryByPlaceholderText(BODY)).toBeNull());
  expect(mockInsert.mock.calls[1][2]).toBe('Ya Allah');
});

it('saves once however often the button is tapped', async () => {
  let finish: () => void = () => {};
  mockInsert.mockReturnValue(new Promise<void>((resolve) => { finish = resolve; }));
  const s = await open();
  fireEvent.press(s.getByText('A blank page'));
  fireEvent.changeText(s.getByPlaceholderText(BODY), 'Ya Allah');
  fireEvent.press(s.getByLabelText('Save reflection'));
  fireEvent.press(s.getByLabelText('Save reflection'));
  await act(async () => { finish(); });
  expect(mockInsert).toHaveBeenCalledTimes(1);
});

it('never replaces unsaved writing with a new start, but does replace an untouched one', async () => {
  const s = await open();
  fireEvent.press(s.getByText('Something I am grateful for'));
  fireEvent.press(s.getByLabelText('Close'));
  fireEvent.press(s.getByText('Something I am asking for'));
  expect(s.getByPlaceholderText('TITLE…').props.value).toBe('Something I am asking for');
  fireEvent.changeText(s.getByPlaceholderText(BODY), 'Guide me');
  fireEvent.press(s.getByLabelText('Close'));
  fireEvent.press(s.getByText('Something I am grateful for'));
  expect(s.getByPlaceholderText('TITLE…').props.value).toBe('Something I am asking for');
  expect(s.getByPlaceholderText(BODY).props.value).toBe('Guide me');
});

it('holds the sheet still while a save is running, so nothing is lost or hidden', async () => {
  let fail: (e: Error) => void = () => {};
  mockInsert.mockReturnValue(new Promise<void>((_, reject) => { fail = reject; }));
  const s = await open();
  fireEvent.press(s.getByText('A blank page'));
  fireEvent.changeText(s.getByPlaceholderText(BODY), 'Ya Allah');
  fireEvent.press(s.getByLabelText('Save reflection'));
  s.getByText('SAVING…');
  expect(s.getByPlaceholderText(BODY).props.editable).toBe(false);
  expect(s.getByPlaceholderText('TITLE…').props.editable).toBe(false);
  fireEvent.press(s.getByLabelText('Close'));
  fireEvent.press(s.getByLabelText('Dismiss new reflection'));
  act(() => s.UNSAFE_getAllByType(Modal)[0].props.onRequestClose());
  await act(async () => { fail(new Error('disk full')); });
  s.getByText(/^This could not be saved/);
  expect(s.getByPlaceholderText(BODY).props).toMatchObject({ value: 'Ya Allah', editable: true });
});

describe('the lit page', () => {
  const resize = (width: number, fontScale: number) =>
    act(() => Dimensions.set({ window: { width, height: 800, scale: 3, fontScale } }));
  const STARTS = ['Something I am grateful for', 'Something I am asking for', 'A blank page'];
  const arches = (s: Awaited<ReturnType<typeof open>>) => s.UNSAFE_queryAllByType(ArchFrame);
  beforeEach(() => resize(390, 1));

  it('holds the question and the button, and opens wherever it is touched', async () => {
    const s = await open();
    const page = within(arches(s)[0]);
    page.getByText('Start writing');
    fireEvent.press(page.getByText(GENERAL));
    s.getByPlaceholderText(BODY);
  });

  it('offers the three beginnings as arches, in order', async () => {
    const s = await open();
    expect(arches(s)).toHaveLength(4);
    STARTS.forEach((label, i) => within(arches(s)[i + 1]).getByText(label));
    fireEvent.press(s.getByRole('button', { name: STARTS[1] }));
    s.getByDisplayValue(STARTS[1]);
  });

  it.each([
    ['large text', 390, 1.5],
    ['a narrow phone', 320, 1],
  ])('lists them as rows with %s', async (_, width, scale) => {
    resize(width, scale);
    const s = await open();
    expect(arches(s)).toHaveLength(1);
    STARTS.forEach((name) => s.getByRole('button', { name }));
  });

  it('has no ruled lines to fill', async () => {
    const s = await open();
    const lines = s.UNSAFE_root.findAll(
      (n: { type: unknown; props: { style?: ViewStyle } }) => typeof n.type === 'string' && StyleSheet.flatten(n.props.style)?.height === StyleSheet.hairlineWidth,
    );
    expect(lines).toHaveLength(0);
  });
});

it('asks about today when the app is woken the next morning', async () => {
  const woken: ((state: string) => void)[] = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementationOnce((_e, handler) => {
    woken.push(handler as (state: string) => void);
    return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>;
  });
  mockMoods.mockResolvedValue(felt('Hopeful'));
  const s = await open();
  s.getByText(/^You felt hopeful today/);
  mockMoods.mockResolvedValue({});
  await act(async () => woken.forEach((wake) => wake('active')));
  s.getByText(GENERAL);
});

it('gives a screen reader one way in, not two', async () => {
  const s = await open();
  const page = s.UNSAFE_getAllByProps({ accessible: false }).find((n) => n.props.onPress);
  expect([page?.props.importantForAccessibility, page?.props.focusable]).toEqual(['no', false]);
});
