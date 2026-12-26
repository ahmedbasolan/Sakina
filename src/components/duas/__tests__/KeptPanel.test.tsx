/**
 * Keeping a dua, and never losing the private note.
 * Does not catch: the phone closing the app before a background save finishes.
 */
import React from 'react';
import { AccessibilityInfo, Alert, AppState, StyleSheet } from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import { act, fireEvent, render } from '@testing-library/react-native';
import type { KeptDua } from '../../../services/keptDuasRepository';

const mockRepo = {
  getKeptDuas: jest.fn(),
  keepDua: jest.fn(),
  removeKeptDua: jest.fn(),
  setDuaNote: jest.fn(),
  setDuaAnswered: jest.fn(),
};
jest.mock('../../../services/keptDuasRepository', () => ({
  getKeptDuas: () => mockRepo.getKeptDuas(),
  keepDua: (...a: unknown[]) => mockRepo.keepDua(...a),
  removeKeptDua: (...a: unknown[]) => mockRepo.removeKeptDua(...a),
  setDuaNote: (...a: unknown[]) => mockRepo.setDuaNote(...a),
  setDuaAnswered: (...a: unknown[]) => mockRepo.setDuaAnswered(...a),
}));
const mockHaptic = jest.fn();
jest.mock('../../../services/hapticsService', () => ({
  HapticsService: { impactAsync: (style: string) => mockHaptic(style) },
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { KeptPanel } from '../KeptPanel';

const NOTE = 'In your own words (private)';
const NOT_SAVED = 'This could not be saved. Please try again.';
const row = (over: Partial<KeptDua> = {}): KeptDua => ({
  duaId: 'musa',
  topicId: 'work',
  note: '',
  answered: false,
  keptAt: 1,
  ...over,
});
const settle = () => act(async () => {});
const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));
const busy = () => Promise.reject(new Error('busy'));

let appState: ((state: string) => void)[] = [];
let ask: jest.SpyInstance;

async function open(rows: KeptDua[] = [], duaId = 'musa') {
  mockRepo.getKeptDuas.mockResolvedValue(rows);
  const s = render(<KeptPanel key={duaId} duaId={duaId} topicId="work" />);
  await settle();
  return s;
}

beforeEach(() => {
  jest.useFakeTimers();
  Object.values(mockRepo).forEach((fn) => fn.mockReset().mockResolvedValue(undefined));
  mockHaptic.mockClear();
  appState = [];
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, handler) => {
    appState.push(handler as (state: string) => void);
    return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>;
  });
  ask = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('keeping', () => {
  it('keeps once, however fast the taps, with one light haptic', async () => {
    const s = await open();
    expect(s.queryByLabelText(NOTE)).toBeNull();
    const button = s.getByText('Keep this dua');
    fireEvent.press(button);
    fireEvent.press(button);
    await settle();
    s.getByText('Kept in My duas');
    s.getByLabelText(NOTE);
    s.getByText('Mark as answered');
    expect(mockRepo.keepDua.mock.calls).toEqual([['musa', 'work']]);
    expect(mockRepo.removeKeptDua).not.toHaveBeenCalled();
    expect(mockHaptic.mock.calls).toEqual([['LIGHT']]);
  });

  it('cannot be tapped until the saved state is known', async () => {
    mockRepo.getKeptDuas.mockReturnValue(new Promise(() => {}));
    const s = render(<KeptPanel duaId="musa" topicId="work" />);
    fireEvent.press(s.getByText('Keep this dua'));
    await settle();
    expect(mockRepo.keepDua).not.toHaveBeenCalled();
  });

  it('never shows an empty note box over a note it could not read', async () => {
    mockRepo.getKeptDuas.mockImplementation(busy);
    const s = render(<KeptPanel duaId="musa" topicId="work" />);
    await settle();
    s.getByText('Your saved duas could not be opened.');
    expect(s.queryByLabelText(NOTE)).toBeNull();
    expect(s.queryByText('Keep this dua')).toBeNull();
    mockRepo.getKeptDuas.mockResolvedValue([row({ note: 'for the interview' })]);
    fireEvent.press(s.getByText('Try again'));
    await settle();
    expect(s.getByLabelText(NOTE).props.value).toBe('for the interview');
  });

  it('goes back to Keep this dua when it cannot be saved', async () => {
    mockRepo.keepDua.mockImplementation(busy);
    const s = await open();
    fireEvent.press(s.getByText('Keep this dua'));
    await settle();
    s.getByText('Keep this dua');
    s.getByText(NOT_SAVED);
  });
});

describe('the private note', () => {
  it('saves 600 ms after the last key', async () => {
    const s = await open([row()]);
    fireEvent.changeText(s.getByLabelText(NOTE), 'a');
    await wait(599);
    fireEvent.changeText(s.getByLabelText(NOTE), 'a job');
    await wait(599);
    expect(mockRepo.setDuaNote).not.toHaveBeenCalled();
    await wait(1);
    expect(mockRepo.setDuaNote.mock.calls).toEqual([['musa', 'a job']]);
  });

  it('saves at once when the page closes', async () => {
    const s = await open([row()]);
    fireEvent.changeText(s.getByLabelText(NOTE), 'a job');
    s.unmount();
    expect(mockRepo.setDuaNote.mock.calls).toEqual([['musa', 'a job']]);
    await wait(1000);
    expect(mockRepo.setDuaNote).toHaveBeenCalledTimes(1);
  });

  it('saves under the dua it was written for when the window changes', async () => {
    const s = await open([row()]);
    fireEvent.changeText(s.getByLabelText(NOTE), 'a job');
    s.rerender(<KeptPanel key="ali" duaId="ali" topicId="work" />);
    await settle();
    expect(mockRepo.setDuaNote.mock.calls).toEqual([['musa', 'a job']]);
  });

  it('saves when the app goes to the background', async () => {
    const s = await open([row()]);
    fireEvent.changeText(s.getByLabelText(NOTE), 'a job');
    act(() => appState.forEach((tell) => tell('background')));
    expect(mockRepo.setDuaNote.mock.calls).toEqual([['musa', 'a job']]);
  });

  it('does not save a note nobody changed', async () => {
    const s = await open([row({ note: 'for the interview' })]);
    act(() => appState.forEach((tell) => tell('background')));
    s.unmount();
    expect(mockRepo.setDuaNote).not.toHaveBeenCalled();
  });

  it('keeps the words on screen when saving fails, and can try again', async () => {
    mockRepo.setDuaNote.mockImplementation(busy);
    const s = await open([row()]);
    fireEvent.changeText(s.getByLabelText(NOTE), 'a job');
    await wait(600);
    s.getByText('Not saved yet');
    expect(s.getByLabelText(NOTE).props.value).toBe('a job');
    mockRepo.setDuaNote.mockResolvedValue(undefined);
    fireEvent.press(s.getByText('Try again'));
    await settle();
    expect(mockRepo.setDuaNote).toHaveBeenLastCalledWith('musa', 'a job');
    expect(s.queryByText('Not saved yet')).toBeNull();
  });
});

describe('answered', () => {
  it('changes only the label, and can be undone', async () => {
    const s = await open([row()]);
    fireEvent.press(s.getByText('Mark as answered'));
    await settle();
    fireEvent.press(s.getByText('Answered, alhamdulillah'));
    await settle();
    s.getByText('Mark as answered');
    expect(mockRepo.setDuaAnswered.mock.calls).toEqual([
      ['musa', true],
      ['musa', false],
    ]);
  });

  it('goes back when it cannot be saved', async () => {
    mockRepo.setDuaAnswered.mockImplementation(busy);
    const s = await open([row()]);
    fireEvent.press(s.getByText('Mark as answered'));
    await settle();
    s.getByText('Mark as answered');
    s.getByText(NOT_SAVED);
  });
});

describe('removing', () => {
  const choose = (label: string) => {
    const buttons = ask.mock.calls[0][2] as { text: string; onPress?: () => void }[];
    act(() => void buttons.find((b) => b.text === label)!.onPress?.());
  };

  it('removes a dua with no note straight away', async () => {
    const s = await open([row()]);
    fireEvent.press(s.getByText('Kept in My duas'));
    await settle();
    s.getByText('Keep this dua');
    expect(ask).not.toHaveBeenCalled();
    expect(mockRepo.removeKeptDua.mock.calls).toEqual([['musa']]);
  });

  it('asks first when there is a note, and Keep it changes nothing', async () => {
    const s = await open([row({ note: 'for the interview' })]);
    fireEvent.press(s.getByText('Kept in My duas'));
    expect(ask.mock.calls[0].slice(0, 2)).toEqual([
      'Remove this dua?',
      'Your private note will be deleted too.',
    ]);
    choose('Keep it');
    await settle();
    expect(mockRepo.removeKeptDua).not.toHaveBeenCalled();
    s.getByText('Kept in My duas');
  });

  it('asks for a note still being typed, and never saves it after Remove', async () => {
    const s = await open([row()]);
    fireEvent.changeText(s.getByLabelText(NOTE), 'a job');
    fireEvent.press(s.getByText('Kept in My duas'));
    choose('Remove');
    await wait(1000);
    s.unmount();
    expect(mockRepo.removeKeptDua).toHaveBeenCalledTimes(1);
    expect(mockRepo.setDuaNote).not.toHaveBeenCalled();
  });

  it('starts with an empty note when the dua is kept again', async () => {
    const s = await open([row({ note: 'old' })]);
    fireEvent.press(s.getByText('Kept in My duas'));
    choose('Remove');
    await settle();
    fireEvent.press(s.getByText('Keep this dua'));
    await settle();
    expect(s.getByLabelText(NOTE).props.value).toBe('');
  });

  it('keeps the dua and the typed note when removing fails', async () => {
    mockRepo.removeKeptDua.mockImplementation(busy);
    const s = await open([row()]);
    fireEvent.changeText(s.getByLabelText(NOTE), 'a job');
    fireEvent.press(s.getByText('Kept in My duas'));
    choose('Remove');
    await settle();
    s.getByText('Kept in My duas');
    s.getByText(NOT_SAVED);
    expect(s.getByLabelText(NOTE).props.value).toBe('a job');
    expect(mockRepo.setDuaNote).toHaveBeenLastCalledWith('musa', 'a job');
  });
});

describe('the star', () => {
  const star = (s: Awaited<ReturnType<typeof open>>) =>
    StyleSheet.flatten(s.getByTestId('kept-star', { includeHiddenElements: true }).props.style);

  it('settles in 400 ms when a dua is kept', async () => {
    const s = await open();
    fireEvent.press(s.getByText('Keep this dua'));
    await settle();
    expect(star(s).opacity).not.toBe(1);
    await wait(500);
    expect(star(s).opacity).toBe(1);
  });

  it('is already there for a dua kept before', async () => {
    expect(star(await open([row()])).opacity).toBe(1);
  });

  it('does not move under Reduce Motion', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const s = await open();
    fireEvent.press(s.getByText('Keep this dua'));
    await settle();
    expect(star(s).opacity).toBe(1);
  });
});

describe('a last save that fails after leaving', () => {
  const leave = async () => {
    const s = await open([row()]);
    fireEvent.changeText(s.getByLabelText(NOTE), 'for my mother');
    mockRepo.setDuaNote.mockImplementation(busy);
    s.unmount();
    await settle();
  };

  it('says so, and can save the same words', async () => {
    await leave();
    expect(ask).toHaveBeenCalledTimes(1);
    const [title, , buttons] = ask.mock.calls[0];
    expect(title).toBe('Your note was not saved');
    expect(JSON.stringify(ask.mock.calls[0])).not.toContain('for my mother');
    mockRepo.setDuaNote.mockReset().mockResolvedValue(undefined);
    await act(async () => buttons.find((b: { text: string }) => b.text === 'Try again').onPress());
    expect(mockRepo.setDuaNote.mock.calls).toEqual([['musa', 'for my mother']]);
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('asks again if it fails again', async () => {
    await leave();
    const again = ask.mock.calls[0][2].find((b: { text: string }) => b.text === 'Try again');
    await act(async () => again.onPress());
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it('is quiet while the page is still open, where the note says so itself', async () => {
    const s = await open([row()]);
    mockRepo.setDuaNote.mockImplementation(busy);
    fireEvent.changeText(s.getByLabelText(NOTE), 'x');
    await wait(600);
    expect(ask).not.toHaveBeenCalled();
  });
});

describe('compact, after a mood check-in', () => {
  let focus: () => void = () => {};
  const navigation: any = {
    addListener: (event: string, fn: () => void) => {
      if (event === 'focus') focus = fn;
      return () => {};
    },
  };
  const show = async () => {
    const s = render(
      <NavigationContext.Provider value={navigation}>
        <KeptPanel compact duaId="musa" topicId="work" />
      </NavigationContext.Provider>,
    );
    await settle();
    return s;
  };

  it('has the button, and leaves the note to the page of the dua', async () => {
    mockRepo.getKeptDuas.mockResolvedValue([row({ note: 'mine' })]);
    const s = await show();
    s.getByText('Kept in My duas');
    expect(s.queryByText(NOTE)).toBeNull();
    expect(s.queryByText(/answered/i)).toBeNull();
  });

  it('still asks before removing a dua that has a note', async () => {
    mockRepo.getKeptDuas.mockResolvedValue([row({ note: 'mine' })]);
    fireEvent.press((await show()).getByText('Kept in My duas'));
    expect(ask).toHaveBeenCalledTimes(1);
    expect(mockRepo.removeKeptDua).not.toHaveBeenCalled();
  });

  it('shows what changed on the page of the dua, without a loading flash', async () => {
    mockRepo.getKeptDuas.mockResolvedValue([row()]);
    const s = await show();
    let answer: (rows: KeptDua[]) => void = () => {};
    mockRepo.getKeptDuas.mockReturnValue(new Promise((done) => { answer = done; }));
    act(() => focus());
    s.getByText('Kept in My duas');
    await act(async () => answer([]));
    s.getByText('Keep this dua');
  });

  it('stays kept when an older read finishes after the tap', async () => {
    mockRepo.getKeptDuas.mockResolvedValue([]);
    const s = await show();
    let answer: (rows: KeptDua[]) => void = () => {};
    mockRepo.getKeptDuas.mockReturnValue(new Promise((done) => { answer = done; }));
    act(() => focus());
    fireEvent.press(s.getByText('Keep this dua'));
    await settle();
    await act(async () => answer([]));
    s.getByText('Kept in My duas');
  });

  it('says a failure once, on iPhone too', async () => {
    const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
    say.mockClear();
    mockRepo.getKeptDuas.mockResolvedValue([]);
    const s = await show();
    mockRepo.keepDua.mockRejectedValueOnce(new Error('full'));
    fireEvent.press(s.getByText('Keep this dua'));
    await settle();
    expect(s.getByText(NOT_SAVED).props.accessibilityLiveRegion).toBeUndefined();
    s.unmount();
    mockRepo.getKeptDuas.mockRejectedValue(new Error('locked'));
    const t = await show();
    t.getByText('Your saved duas could not be opened.');
    expect(say.mock.calls).toEqual([[NOT_SAVED], ['Your saved duas could not be opened.']]);
  });
});
