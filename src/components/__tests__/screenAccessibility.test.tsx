/**
 * The first accessibility audit's findings in the reading and options screens.
 * Does not catch: what a real screen reader says, or a sheet clipped on a phone.
 */
import React from 'react';
import { AccessibilityInfo, Animated, Linking } from 'react-native';
import { act, fireEvent, render, renderHook } from '@testing-library/react-native';
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: () => null, Ionicons: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../services/hapticsService', () => ({ HapticsService: { impactAsync: jest.fn() } }));
jest.mock('../FrostedSurface', () => {
  const { View } = jest.requireActual('react-native');
  const Frost = ({ children }: any) => <View>{children}</View>;
  return { __esModule: true, default: Frost, FrostedSurface: Frost };
});

jest.mock('../AudioPlayerButton', () => ({ __esModule: true, default: () => null }));

import ArabicText from '../ArabicText';
import DisplayPreferencesModal from '../DisplayPreferencesModal';
import ReadingViewModal from '../ReadingViewModal';
import VerseLayer from '../VerseLayer';
import { useHelpline } from '../../hooks/useHelpline';

const accessibleAncestors = (node: any) => {
  const out: any[] = [];
  for (let n = node.parent; n; n = n.parent) if (typeof n.type === 'string' && n.props.accessible) out.push(n);
  return out;
};
const onClose = jest.fn();
const options = () =>
  render(
    <DisplayPreferencesModal
      isVisible onClose={onClose} isPremium={false} selectedThemeName={null}
      preferences={{ primaryLanguage: 'english', showTransliteration: true } as any}
      onUpdatePreference={jest.fn()} onOpenBackgroundPicker={jest.fn()}
    />,
  );
const readingView = () =>
  render(
    <ReadingViewModal
      isVisible onClose={onClose} viewMode="single" onChangeViewMode={jest.fn()}
      showTranslit onToggleTranslit={jest.fn()} showTranslation onToggleTranslation={jest.fn()}
    />,
  );

beforeEach(() => onClose.mockClear());

describe.each([['Reading Options', options], ['Reading View', readingView]])('%s', (_name, open) => {
  it('leaves every control within reach of a screen reader', () => {
    const s = open();
    const controls = [...s.getAllByRole('button'), ...s.getAllByRole('switch')];
    expect(controls.length).toBeGreaterThan(4);
    const trapped = controls.filter((control) => accessibleAncestors(control).length > 0);
    expect(trapped.map((control) => control.props.accessibilityLabel)).toEqual([]);
    s.getByLabelText('Transliteration');
  });

  it('still closes from outside, and by its buttons', () => {
    const s = open();
    fireEvent.press(s.getByTestId('sheet-backdrop', { includeHiddenElements: true }));
    fireEvent.press(s.getByLabelText('Done'));
    fireEvent.press(s.getByLabelText('Close'));
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});

describe('Save and Share on a verse', () => {
  let reader: jest.SpyInstance;
  beforeEach(() => {
    jest.useFakeTimers();
    reader = jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false);
  });
  afterEach(() => jest.useRealTimers());
  const open = async () => {
    const props: any = {
      arabic: 'نص', translation: 'A verse', reference: 'Test 1:1', accentColor: '#fff',
      isSaved: false, onSave: jest.fn(), onShare: jest.fn(),
    };
    const s = render(<VerseLayer {...props} />);
    await act(async () => {});
    return s;
  };
  const bar = (s: any) => {
    let n = s.getByLabelText('Share verse', { includeHiddenElements: true });
    while (n && !['none', 'box-none'].includes(n.props.pointerEvents)) n = n.parent;
    return n.props.pointerEvents;
  };

  it('stay until the person taps again', async () => {
    const s = await open();
    expect(bar(s)).toBe('none');
    const page = s.UNSAFE_getByType(Animated.ScrollView);
    act(() => page.props.onTouchEnd());
    act(() => { jest.advanceTimersByTime(60_000); });
    expect(bar(s)).toBe('box-none');
    act(() => page.props.onTouchEnd());
    act(() => { jest.advanceTimersByTime(1_000); });
    expect(bar(s)).toBe('none');
  });

  it('are always there with a screen reader', async () => {
    reader.mockResolvedValue(true);
    expect(bar(await open())).toBe('box-none');
  });
});

it('Arabic is marked as Arabic', () => {
  expect(render(<ArabicText text="نص" />).getByText('نص').props.accessibilityLanguage).toBe('ar');
});

it('a helpline that cannot open is said, not only shown', async () => {
  const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no browser'));
  const { result } = renderHook(() => useHelpline());
  await act(async () => { result.current.open(); });
  expect(result.current.failed).toBe(true);
  expect(say).toHaveBeenCalledWith(expect.stringMatching(/findahelpline\.com/));
});

it('no hint text is fainter than the muted text colour', () => {
  const root = join(__dirname, '..', '..');
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((f) =>
      f.isDirectory() ? (f.name === '__tests__' ? [] : files(join(dir, f.name))) : f.name.endsWith('.tsx') ? [join(dir, f.name)] : []);
  const hints = files(root).flatMap((f) =>
    [...readFileSync(f, 'utf8').matchAll(/placeholderTextColor=(.*)/g)].map((m) => m[1].trim()));
  expect(hints.length).toBeGreaterThan(8);
  expect(hints.filter((h) => h !== '{Colors.text.muted}')).toEqual([]);
});
