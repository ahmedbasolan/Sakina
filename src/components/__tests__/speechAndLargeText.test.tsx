/**
 * What the accessibility review of the new Home and after-mood pages found.
 * Does not catch: what VoiceOver or TalkBack really say, or text cut off on a phone.
 */
import React from 'react';
import { AccessibilityInfo, Linking, StyleSheet, Text } from 'react-native';
import { act, fireEvent, render, renderHook } from '@testing-library/react-native';

jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: () => null, Ionicons: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../services/hapticsService', () => ({
  HapticsService: { impactAsync: jest.fn(), selectionAsync: jest.fn() },
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../SakinaLantern', () => ({ SakinaLantern: () => null }));
jest.mock('../AnimatedMandala', () => ({ AnimatedMandala: () => null }));
jest.mock('../TwinklingStar', () => ({ TwinklingStar: () => null }));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { CrisisResourceLine } from '../CrisisResourceLine';
import LayerPager from '../LayerPager';
import { LanternCard } from '../duas/LanternCard';
import { MoodCheckInModal } from '../home/MoodCheckInModal';
import { useReduceMotion } from '../../hooks/useReduceMotion';

const Dimensions = jest.requireActual('react-native/Libraries/Utilities/useWindowDimensions');
const flat = (node: any) => StyleSheet.flatten(node.props.style);
const textSize = (fontScale: number) =>
  jest.spyOn(Dimensions, 'default').mockReturnValue({ width: 360, height: 800, scale: 2, fontScale });
let say: jest.SpyInstance;

beforeEach(async () => {
  await AsyncStorage.clear();
  textSize(1);
  say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  say.mockClear();
});

describe('the daily help line', () => {
  const open = async () => {
    const s = render(<CrisisResourceLine mood="Sad" />);
    await act(async () => {});
    return s;
  };

  it('is never cut short, and is easy to tap', async () => {
    const s = await open();
    expect(s.getByText(/If today feels heavier/).props.numberOfLines).toBeUndefined();
    expect(flat(s.getByRole('link')).minHeight).toBeGreaterThanOrEqual(44);
    expect(flat(s.getByLabelText('Dismiss'))).toMatchObject({ minWidth: 44, minHeight: 44 });
  });

  it('shows and says the address when it cannot open', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no browser'));
    const s = await open();
    await act(async () => { fireEvent.press(s.getByRole('link')); });
    const line = s.getByText(/could not open.*findahelpline\.com/);
    expect(say.mock.calls).toEqual([[line.props.children]]);
  });
});

describe('the page dots', () => {
  const pager = () =>
    render(<LayerPager total={3} current={1} labels={['Verse', 'Context', 'Dua']} onLayerChange={jest.fn()} />);

  it('say which page is open', () => {
    const s = pager();
    const dot = (name: string) =>
      s.getAllByLabelText(name).find((n: any) => n.props.accessibilityState?.selected !== undefined);
    expect(dot('Go to Context')!.props.accessibilityState.selected).toBe(true);
    expect(dot('Go to Dua')!.props.accessibilityState.selected).toBe(false);
  });

  it('lets the page names wrap', () => {
    const s = pager();
    expect(s.getByText('Dua').props.numberOfLines).toBe(2);
    expect(s.getByText('Verse').props.numberOfLines).toBe(2);
  });
});

it('the lantern card puts its words below the lantern at large text', () => {
  const card = () => flat(render(<LanternCard title="Overwhelmed" line="x" onPress={jest.fn()} />).getByRole('button'));
  expect(card().flexDirection).toBe('row');
  textSize(1.4);
  expect(card().flexDirection).toBe('column');
});

describe('the check-in pop-up', () => {
  const open = () =>
    render(<MoodCheckInModal visible window="morning" onSelectMood={jest.fn()} onDismiss={jest.fn()} />);

  it('has headings', () => {
    expect(open().getAllByRole('header')).toHaveLength(3);
  });

  it('says the words on each card, without Arabic in the middle of English', () => {
    const s = open();
    const cards = s.getAllByRole('button').filter((b: any) => b.props.accessibilityLabel.includes(', '));
    expect(cards).toHaveLength(9);
    for (const card of cards) {
      const label: string = card.props.accessibilityLabel;
      expect(label).not.toMatch(/[\u0600-\u06FF]/);
      const seen = card.findAllByType(Text)
        .map((t: any) => t.props.children)
        .filter((t: any) => typeof t === 'string' && !/[\u0600-\u06FF]/.test(t));
      expect(label).toBe(seen.join(', '));
    }
    s.getByLabelText(/^Guilty · Seeking Forgiveness/);
  });

  it('puts the Arabic of the Guilty card below its words at large text', () => {
    textSize(2);
    const card = open().getByLabelText(/^Guilty/);
    expect(flat(card).flexDirection).toBe('column');
    // In a column, `flex` would give the words no height of their own, and they were cut off.
    const words = card.findAll((n: any) => flat(n)?.flexDirection === 'row' && n.findAllByType(Text).length === 2);
    expect(words.length).toBeGreaterThan(0);
    for (const row of words) expect(flat(row).flex).toBeUndefined();
  });
});

it('Reduce Motion is known from the first frame once the phone has answered', async () => {
  const ask = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  renderHook(() => useReduceMotion());
  await act(async () => {});
  const seen: boolean[] = [];
  renderHook(() => { seen.push(useReduceMotion()); });
  await act(async () => {});
  expect(seen[0]).toBe(true);
  ask.mockResolvedValue(false); // leave the next test as it was found
  renderHook(() => useReduceMotion());
  await act(async () => {});
});
