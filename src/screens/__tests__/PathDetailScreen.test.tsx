/**
 * A journey's own page: what it says at each point of the journey, and what
 * opens. The corridor and arches are drawings; their colours are tested apart.
 */
import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { STATIC_SPIRITUAL_PATHS } from '../../data/staticPaths';

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
const mockParams: { pathId: string; openToday?: boolean } = { pathId: '' };
let mockSaved: unknown;
let mockLeader: string | null = null;
let mockFocus: (() => void)[] = [];
const mockGuidance = jest.fn();
const mockSave = jest.fn();
let mockLoad = async () => mockSaved;
let mockRead = async () => mockSaved;

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@react-navigation/native', () => ({
  useRoute: () => ({ params: mockParams }),
  useNavigation: () => ({
    navigate: mockNavigate,
    goBack: mockGoBack,
    setParams: jest.fn(),
    isFocused: () => true,
  }),
  useFocusEffect: (cb: () => void) => {
    const { useEffect } = jest.requireActual('react');
    useEffect(() => {
      mockFocus.push(cb);
      return cb();
    }, [cb]);
  },
}));
jest.mock('@expo/vector-icons', () => ({
  MaterialCommunityIcons: () => null,
  Ionicons: () => null,
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light' },
}));
jest.mock('../../components/LeaderChoiceSheet', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    LeaderChoiceSheet: ({ visible }: { visible: boolean }) =>
      visible ? <Text>leader sheet</Text> : null,
  };
});
jest.mock('../../services/errorLoggingService', () => ({ logServiceError: jest.fn() }));
jest.mock('../../services/widget/widgetService', () => ({
  WidgetService: { getInstance: () => ({ refresh: jest.fn() }) },
}));
jest.mock('../../context/AppContext', () => ({
  useAppContext: () => ({
    rotationEngine: { getGuidanceForStep: mockGuidance, getHadithContent: async () => null },
  }),
}));
jest.mock('../../services/pathsService', () => {
  const find = (id: string) =>
    jest
      .requireActual('../../data/staticPaths')
      .STATIC_SPIRITUAL_PATHS.find((p: { id: string }) => p.id === id);
  return {
    PathsService: {
      getInstance: () => ({
        getPathById: find,
        loadProgress: () => mockLoad(),
        readProgress: () => mockRead(),
        saveProgress: mockSave,
        startPath: async () => mockSaved,
        setLastOpenedPath: async () => undefined,
        getLeaderChoice: () => mockLeader,
        getCompletedSteps: (id: string, p: { completedDays: number[] }) =>
          find(id).dailySteps.filter((s: { day: number }) => p.completedDays.includes(s.day)),
      }),
    },
  };
});

import { JourneyCorridor } from '../../components/JourneyCorridor';
import { PathDetailScreen } from '../PathDetailScreen';

const path = (id: string) => STATIC_SPIRITUAL_PATHS.find((p) => p.id === id)!;
const progress = (days: number, extra = {}) => ({
  startDate: 1,
  isCompleted: false,
  currentDay: days + 1,
  completedDays: Array.from({ length: days }, (_, i) => i + 1),
  ...extra,
});
async function open(pathId: string, saved?: unknown) {
  mockParams.pathId = pathId;
  mockSaved = saved;
  const view = render(<PathDetailScreen />);
  await act(async () => {});
  return view;
}
const text = (view: ReturnType<typeof render>) => JSON.stringify(view.toJSON());

const MARRIAGE = 'path_marriage_seeker';
const RIZQ = 'path_rizq_revolution';
const HOPE = 'path_hope_after_crisis';

beforeEach(() => {
  jest.clearAllMocks();
  mockParams.openToday = undefined;
  mockFocus = [];
  mockLeader = null;
  mockGuidance.mockResolvedValue({ id: 'experience' });
});

it('leads with the journey, its progress and the next lesson', async () => {
  const view = await open(MARRIAGE, progress(1));
  view.getByText('Marriage Seeker');
  view.getByText('1 of 14 days done');
  const next = path(MARRIAGE).dailySteps[1];
  view.getByRole('button', { name: `Day 2, next, ${path(MARRIAGE).dailySteps[1].title}` });
  view.getByText('Day 2');
  view.getByText(next.focus!);
  expect(view.queryByText(path(MARRIAGE).dailySteps[2].focus!)).toBeNull();

  fireEvent.press(view.getByRole('button', { name: `Continue day 2, ${next.title}` }));
  await waitFor(() =>
    expect(mockNavigate).toHaveBeenCalledWith('PathStep', expect.objectContaining({ step: next })),
  );
  expect(mockNavigate.mock.calls[0][1].accentColor).toBe('#F87171');
});

it('says begin before the first day', async () => {
  const view = await open(MARRIAGE, undefined);
  view.getByRole('button', { name: /^Begin day 1/ });
  view.getByText('Not begun yet');
});

it('offers the last day when every day is done but the journey is not finished', async () => {
  const view = await open(RIZQ, progress(7, { currentDay: 7 }));
  view.getByRole('button', { name: /^Finish day 7/ });
  expect(view.queryByText(/Every arch is open/)).toBeNull();
});

it('is simply open once finished: nothing remaining, nothing current', async () => {
  const view = await open(RIZQ, progress(7, { currentDay: 7, isCompleted: true }));
  view.getByText('All 7 days done');
  view.getByText('Every arch is open to you now. Come back to any day you need.');
  expect(text(view)).not.toMatch(/remaining|current/i);
  const days = view.getAllByRole('button', { name: /^Day \d/ });
  expect(days).toHaveLength(7);
  days.forEach((d) => expect(d.props.accessibilityState?.disabled).toBeFalsy());

  fireEvent.press(view.getByRole('button', { name: 'Find another journey' }));
  expect(mockNavigate).toHaveBeenCalledWith('Main', { screen: 'Journeys' });
});

it('keeps later days closed, and says so', async () => {
  const view = await open(MARRIAGE, progress(1));
  view.getByRole('button', { name: `Day 1, done, ${path(MARRIAGE).dailySteps[0].title}` });
  const later = view.getByRole('button', {
    name: `Day 3, not open yet, ${path(MARRIAGE).dailySteps[2].title}`,
  });
  expect(later.props.accessibilityState.disabled).toBe(true);
  fireEvent.press(later);
  await act(async () => {});
  expect(mockNavigate).not.toHaveBeenCalled();
});

it.each([0, 3, 7])(
  'never counts the Hope journey (%i days in), and puts a person first',
  async (days) => {
    const view = await open(HOPE, days ? progress(days, { isCompleted: days === 7 }) : undefined);
    const all = text(view);
    expect(all).not.toMatch(/days|corridorLit|, done,|remaining/i);
    expect(view.queryAllByTestId('day-tick', { includeHiddenElements: true })).toHaveLength(0);
    view.getByRole('link', { name: 'Talk to someone now' });
    if (days < 7) {
      const next = path(HOPE).dailySteps[days];
      expect(all.indexOf('Talk to someone now')).toBeLessThan(all.indexOf(next.title));
      view.getByRole('button', { name: new RegExp(`^(Begin|Continue), `) });
    }
  },
);

it('keeps who is leading, and the way to change it', async () => {
  mockLeader = 'woman';
  const view = await open('path_prayer_leadership', progress(1));
  fireEvent.press(view.getByRole('button', { name: 'Change who is leading' }));
  view.getByText('leader sheet');
});

it('keeps phase headings on long journeys', async () => {
  const long = STATIC_SPIRITUAL_PATHS.find((p) => p.phases && p.dailySteps.length > 0);
  if (!long) return;
  const view = await open(long.id, progress(1));
  long.phases!.forEach((phase) => view.getByText(phase.label));
});

it('says so when a lesson cannot load', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockGuidance.mockResolvedValue(null);
  const view = await open(MARRIAGE, progress(1));
  fireEvent.press(view.getByRole('button', { name: /^Continue day 2/ }));
  await waitFor(() =>
    expect(alert).toHaveBeenCalledWith(
      'A Moment of Patience',
      expect.any(String),
      expect.any(Array),
    ),
  );
});

it('shows new progress on coming back from a lesson', async () => {
  const view = await open(MARRIAGE, progress(1));
  mockSaved = progress(2);
  await act(async () => mockFocus.at(-1)!());
  view.getByText('2 of 14 days done');
});

describe('opened from the widget', () => {
  beforeEach(() => {
    mockParams.openToday = true;
  });

  it("goes straight to today's lesson", async () => {
    await open(MARRIAGE, progress(1));
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('PathStep', expect.anything()));
  });

  it('stops on the Hope page, where a person comes first', async () => {
    const view = await open(HOPE, progress(1));
    view.getByRole('link', { name: 'Talk to someone now' });
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});

describe('Begin tapped before the saved place is known', () => {
  const RIZQ = 'path_rizq_revolution';
  beforeEach(() => {
    mockSave.mockReset().mockResolvedValue(true);
    mockGuidance.mockResolvedValue({});
  });
  afterEach(() => {
    mockLoad = async () => mockSaved;
    mockRead = async () => mockSaved;
  });
  const begin = async (saved: unknown) => {
    const view = await open(RIZQ, saved);
    await act(async () => fireEvent.press(view.getAllByText('Begin')[0]));
  };

  it('keeps the days already done', async () => {
    mockLoad = () => new Promise(() => {});
    await begin(progress(5));
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('writes nothing when the saved place cannot be read', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockLoad = async () => undefined;
    mockRead = async () => {
      throw new Error('busy');
    };
    await begin(undefined);
    expect(mockSave).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalled();
    alert.mockRestore();
  });

  it('still starts a journey nobody has begun', async () => {
    await begin(null);
    expect(mockSave).toHaveBeenCalledTimes(1);
  });
});

it('lets the corridor itself fade out, with no painted strip over the sky', async () => {
  const view = await open('path_rizq_revolution', progress(2));
  expect(view.UNSAFE_getByType(JourneyCorridor).props.fade).toBe(true);
  expect(view.queryByTestId('corridor-strip')).toBeNull();
});

it('lists the Hope days without numbers, on screen or read aloud', async () => {
  const view = await open('path_hope_after_crisis', progress(2));
  view.getByLabelText('Say the Weight Out Loud');
  view.getByLabelText('Already Known, Never Withdrawn From, not open yet');
  expect(view.queryByLabelText(/^Day \d/)).toBeNull();
  expect(view.queryByText(/^\d+$/)).toBeNull();
});
