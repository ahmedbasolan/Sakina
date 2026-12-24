/**
 * The Duas tab: search, helpline first, and the nine needs.
 * Does not catch: the real keyboard covering a card, or how the arches look.
 */
import React from 'react';
import { AccessibilityInfo, BackHandler, Dimensions, ScrollView, Text } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import phrases from '../../../../docs/superpowers/specs/2026-12-22-duas-and-main-screens/search-phrases.json';
import { TOPICS } from '../../../data/duaData';
import { resolveKept } from '../../../utils/duaPage';
import { CARE_MESSAGES, NO_MATCH_TOPIC_ID } from '../../../utils/duaSearch';

type Focus = { cb: () => void | (() => void); cleanup: void | (() => void) };
const mockFocus = new Set<Focus>();
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb: Focus['cb']) => {
    jest.requireActual('react').useEffect(() => {
      const entry: Focus = { cb, cleanup: cb() };
      mockFocus.add(entry);
      return () => {
        entry.cleanup?.();
        mockFocus.delete(entry);
      };
    }, [cb]);
  },
}));
const mockLantern = jest.fn((_props: { animated?: boolean }) => null);
jest.mock('../../SakinaLantern', () => ({
  SakinaLantern: (props: { animated?: boolean }) => mockLantern(props),
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

import { DuasTab } from '../DuasTab';

const BOX = 'Say it your way: a job, debt relief…';
const HELP = 'Carrying something heavy? Talk to someone, free and in confidence.';
const NO_MATCH =
  'We don’t have duas matched to those words yet. You can still ask Allah in your own words, in any language.';
const AFTER_CARE = 'And when you are ready, these words are here too.';

const blur = () =>
  act(() =>
    mockFocus.forEach((f) => {
      f.cleanup?.();
      f.cleanup = undefined;
    }),
  );
const focus = () =>
  act(() =>
    mockFocus.forEach((f) => {
      f.cleanup = f.cb();
    }),
  );
const wait = (ms: number) => act(() => void jest.advanceTimersByTime(ms));
const setWindow = (fontScale: number, width = 390) =>
  act(() => Dimensions.set({ window: { width, height: 844, scale: 3, fontScale } }));

let back: (() => boolean | null | undefined)[] = [];
const onOpenTopic = jest.fn();
const onOpenMyDuas = jest.fn();

function open(props: Partial<React.ComponentProps<typeof DuasTab>> = {}) {
  const s = render(
    <DuasTab kept={[]} onOpenTopic={onOpenTopic} onOpenMyDuas={onOpenMyDuas} {...props} />,
  );
  const type = (text: string) => fireEvent.changeText(s.getByPlaceholderText(BOX), text);
  const card = (topic: string) => s.queryByLabelText(new RegExp(`^${topic}\\.`));
  return { ...s, type, card };
}

beforeEach(() => {
  jest.useFakeTimers();
  mockFocus.clear();
  mockLantern.mockClear();
  onOpenTopic.mockClear();
  onOpenMyDuas.mockClear();
  back = [];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
    back.push(handler);
    return {
      remove: () => {
        back = back.filter((h) => h !== handler);
      },
    };
  });
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  setWindow(1);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('search', () => {
  it('waits 450 ms after the last key, with the help row there from the start', () => {
    const s = open();
    s.type('jo');
    wait(449);
    s.type('job');
    s.getByLabelText(HELP);
    wait(449);
    expect(s.card('Work')).toBeNull();
    wait(1);
    expect(s.card('Work')).not.toBeNull();
    const order = JSON.stringify(s.toJSON());
    expect(order.indexOf(HELP)).toBeLessThan(order.indexOf('Open its three duas'));
  });

  it('shows the helpline for every known crisis and unsafe phrase with no wait', () => {
    const s = open();
    const urgent = phrases.filter((p) => p.care === 'crisis' || p.care === 'unsafe');
    expect(urgent.length).toBeGreaterThan(700);
    const missed = urgent.filter((p) => {
      s.type('');
      s.type(p.phrase);
      return !s.queryByText(CARE_MESSAGES[p.care as 'crisis' | 'unsafe'].title);
    });
    expect(missed).toEqual([]);
  });

  it('replaces harmless results at once, and keeps the card until the next results', () => {
    const s = open();
    s.type('job');
    wait(450);
    s.type('i want to die');
    expect(s.card('Work')).toBeNull();
    s.getByText(CARE_MESSAGES.crisis.title);
    expect(s.queryByLabelText(HELP)).toBeNull();
    expect(s.card('Worry')).not.toBeNull();
    const order = JSON.stringify(s.toJSON());
    expect(order.indexOf(CARE_MESSAGES.crisis.title)).toBeLessThan(order.indexOf(AFTER_CARE));
    expect(order.indexOf(AFTER_CARE)).toBeLessThan(order.indexOf('Open its three duas'));

    s.type('job');
    wait(449);
    s.getByText(CARE_MESSAGES.crisis.title);
    wait(1);
    expect(s.queryByText(CARE_MESSAGES.crisis.title)).toBeNull();
    expect(s.card('Work')).not.toBeNull();
  });

  it('holds the lantern still while a card shows', () => {
    const s = open();
    expect(mockLantern.mock.lastCall?.[0].animated).toBe(true);
    s.type('i want to die');
    expect(mockLantern.mock.lastCall?.[0].animated).toBe(false);
  });

  it('offers a gentle card after the pause when troubled words match nothing', () => {
    const s = open();
    s.type('nobody invites me');
    wait(449);
    expect(s.queryByText(CARE_MESSAGES.heavy.title)).toBeNull();
    wait(1);
    s.getByText(CARE_MESSAGES.heavy.title);
  });

  it.each(['job', 'i want to die'])('clears everything at once when "%s" is emptied', (text) => {
    const s = open();
    s.type(text);
    wait(450);
    s.type('');
    expect(s.queryByText('Open its three duas')).toBeNull();
    expect(s.queryByText(CARE_MESSAGES.crisis.title)).toBeNull();
    expect(s.queryByLabelText(HELP)).toBeNull();
    s.getByLabelText('Provision, Work, debt, money');
  });

  it('says so when nothing matches, and still offers a dua', () => {
    const s = open();
    s.type('zzqx');
    wait(450);
    s.getByText(NO_MATCH);
    s.getByLabelText(HELP);
    fireEvent.press(s.getByText('Read a dua for any need'));
    expect(onOpenTopic).toHaveBeenCalledWith(NO_MATCH_TOPIC_ID);
  });

  it('cuts very long text to 500 characters', () => {
    const s = open();
    s.type('a'.repeat(900));
    expect(s.getByPlaceholderText(BOX).props.value).toHaveLength(500);
  });

  it('lets a first tap through the keyboard, and scrolls to the box on focus', () => {
    const s = open();
    const scroll = s.UNSAFE_getByType(ScrollView);
    expect(scroll.props.keyboardShouldPersistTaps).toBe('handled');
    fireEvent(s.getByTestId('dua-search'), 'layout', { nativeEvent: { layout: { y: 120 } } });
    const scrollTo = jest.spyOn(scroll.instance, 'scrollTo');
    fireEvent(s.getByPlaceholderText(BOX), 'focus');
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ y: 120 }));
  });
});

describe('privacy', () => {
  it('clears the words when Library is left, and drops a waiting search', () => {
    const s = open();
    s.type('job');
    blur();
    wait(1000);
    focus();
    expect(s.getByPlaceholderText(BOX).props.value).toBe('');
    expect(s.card('Work')).toBeNull();
  });

  it('keeps them after opening a dua and coming back, then clears on the next exit', () => {
    const s = open();
    s.type('job');
    wait(450);
    fireEvent.press(s.card('Work')!);
    expect(onOpenTopic.mock.calls).toEqual([['work']]);
    blur();
    focus();
    expect(s.getByPlaceholderText(BOX).props.value).toBe('job');
    blur();
    focus();
    expect(s.getByPlaceholderText(BOX).props.value).toBe('');
  });

  it('keeps the words out of autofill', () => {
    const box = open().getByPlaceholderText(BOX);
    expect(box.props.autoComplete).toBe('off');
    expect(box.props.importantForAutofill).toBe('no');
  });
});

describe('needs', () => {
  it('opens a need with one topic straight away', () => {
    const s = open();
    fireEvent.press(s.getByLabelText('Forgiveness, Guilt, return'));
    expect(onOpenTopic.mock.calls).toEqual([['forgive']]);
  });

  it('lists several topics first, and goes back by button or Android back', () => {
    const s = open();
    const family = () => fireEvent.press(s.getByLabelText('Family, Children, parents'));
    expect(back).toHaveLength(0);
    family();
    expect(s.card('Children')).not.toBeNull();
    expect(s.card('Parents')).not.toBeNull();
    fireEvent.press(s.getByText('All needs'));
    expect(s.card('Children')).toBeNull();

    family();
    expect(back).toHaveLength(1);
    act(() => {
      expect(back[0]()).toBe(true);
    });
    expect(s.card('Children')).toBeNull();
    expect(back).toHaveLength(0);
  });

  it('leaves Android back alone while another page is in front', () => {
    const s = open();
    fireEvent.press(s.getByLabelText('Family, Children, parents'));
    fireEvent.press(s.card('Children')!);
    blur();
    expect(back).toHaveLength(0);
    focus();
    expect(back).toHaveLength(1);
    expect(s.card('Children')).not.toBeNull();
  });

  it.each([
    [1, 390, 3],
    [1.3, 390, 2],
    [1.8, 390, 1],
    [1.15, 360, 2],
  ])('at text scale %s on a %s wide phone, sets %s arches in a row', (scale, width, columns) => {
    setWindow(scale, width);
    const s = open();
    expect(s.getAllByTestId('need-row')).toHaveLength(Math.ceil(9 / columns));
  });
});

describe('kept duas', () => {
  const kept = resolveKept(
    [0, 1].map((i) => ({
      duaId: TOPICS[0].set[i].id,
      topicId: TOPICS[0].id,
      note: '',
      answered: false,
      keptAt: 2 - i,
    })),
  );

  it('shows the last one kept and how many there are', () => {
    const s = open({ kept });
    fireEvent.press(s.getByText(kept[0].dua.title));
    expect(onOpenTopic).toHaveBeenCalledWith(TOPICS[0].id, kept[0].dua.id);
    fireEvent.press(s.getByText('My duas (2)'));
    expect(onOpenMyDuas).toHaveBeenCalled();
  });

  it('shows nothing when none are kept, and a plain link when they cannot be read', () => {
    expect(open().queryByText(/My duas/)).toBeNull();
    open({ kept: null }).getByText('My duas');
  });
});

it('scrolls a header that is passed in', () => {
  open({ header: <Text>Sacred Words</Text> }).getByText('Sacred Words');
});

it('does not announce results over a page that has opened', () => {
  const s = open();
  s.type('job');
  wait(450);
  s.type('job for');
  fireEvent.press(s.card('Work')!);
  blur();
  (AccessibilityInfo.announceForAccessibility as jest.Mock).mockClear();
  wait(1000);
  expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
});
