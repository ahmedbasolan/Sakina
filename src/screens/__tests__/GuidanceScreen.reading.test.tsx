import React from 'react';
import { AccessibilityInfo } from 'react-native';
import { act, render } from '@testing-library/react-native';

let mockParams: any;
const mockSetParams = jest.fn();
const mockNavigate = jest.fn();
let mockDuas = true;
jest.mock('../../constants/features', () => ({ get DUAS_ENABLED() { return mockDuas; } }));
jest.mock('@react-navigation/native', () => ({
  useRoute: () => ({ params: mockParams }),
  useNavigation: () => ({ setParams: (p: any) => mockSetParams(p), goBack: jest.fn(), navigate: (...a: any[]) => mockNavigate(...a) }),
  useFocusEffect: jest.fn(),
}));
jest.mock('react-native-gesture-handler', () => ({ GestureDetector: ({ children }: any) => children }));
jest.mock('../../components/ImmersiveBackground', () => ({
  __esModule: true, default: ({ children }: any) => children, VERSE_SCREEN_PHOTO_OPACITY: 0.5,
}));
jest.mock('../../components/GoldenMotes', () => ({ GoldenMotes: () => null }));
let mockHeader: any;
jest.mock('../../components/GuidanceHeader', () => ({ __esModule: true, default: (p: any) => { mockHeader = p; return null; } }));
let mockDuaPage: any;
jest.mock('../../components/duas/MoodDuaLayer', () => ({ MoodDuaLayer: (p: any) => { mockDuaPage = p; return null; } }));
jest.mock('../../components/VerseLayer', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/ContextLayer', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/StoryLayer', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/ShareSheet', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/DisplayPreferencesModal', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/BackgroundThemePicker', () => ({ __esModule: true, default: () => null }));
let mockPages: any;
jest.mock('../../components/LayerContainer', () => ({
  __esModule: true, default: (p: any) => { mockPages = p; return p.children; },
}));
let mockPager: any;
jest.mock('../../components/LayerPager', () => ({ __esModule: true, default: (p: any) => { mockPager = p; return null; } }));
jest.mock('../../components/RestingPoint', () => ({ __esModule: true, default: () => null }));
let mockHelp: any;
jest.mock('../../components/CrisisResourceLine', () => ({
  CrisisResourceLine: (p: any) => { mockHelp = p; return null; },
}));
jest.mock('../../components/SwipeNextOverlay', () => ({ __esModule: true, default: () => null }));
jest.mock('../../hooks/useSwipeGesture', () => ({ useSwipeGesture: () => ({}) }));
let mockNext: () => Promise<boolean>;
jest.mock('../../hooks/useGuidanceLogic', () => ({
  useGuidanceLogic: (_e: any, _m: any, onNext: any) => {
    mockNext = onNext;
    return { savedStates: {}, preferences: {}, shareContent: {}, requestNext: onNext };
  },
}));
jest.mock('../../services/backgroundThemeService', () => ({ backgroundThemeService: {} }));
jest.mock('../../services/hapticsService', () => ({ HapticsService: { notificationAsync: jest.fn() } }));
jest.mock('../../services/errorLoggingService', () => ({ logServiceError: jest.fn() }));
jest.mock('../../services/subscriptionService', () => ({
  SubscriptionService: { getInstance: () => ({ isPremium: () => false }) },
}));
jest.mock('../../services/freemiumService', () => ({
  FreemiumService: { getInstance: () => ({ getSessionInfo: () => ({ windowKey: 'w' }) }) },
}));
jest.mock('../../services/prayerTimesService', () => ({ __esModule: true, default: {}, formatPrayerTime: jest.fn() }));
jest.mock('../../services/locationStorage', () => ({ getUserLocation: jest.fn() }));
const mockCache = jest.fn();
jest.mock('../../services/windowGuidanceCache', () => ({
  setCachedGuidance: (...a: any[]) => { mockCache(...a); return Promise.resolve(); },
}));
const mockFetch = jest.fn();
jest.mock('../../services/guidanceWindowFetch', () => ({ fetchWindowGuidance: (...a: any[]) => mockFetch(...a) }));
const mockShown = jest.fn();
const mockCheckIn = jest.fn();
jest.mock('../../services/liveActivity/liveActivityService', () => ({
  LiveActivityService: { getInstance: () => ({ onVerseShown: mockShown }) },
}));
jest.mock('../../services/widget/widgetService', () => ({
  WidgetService: { getInstance: () => ({ onCheckIn: mockCheckIn }) },
}));
const mockGet = jest.fn();
jest.mock('../../context/AppContext', () => ({
  useAppContext: () => ({ rotationEngine: { getGuidance: (...a: any[]) => mockGet(...a) }, timeFormat: '12h' }),
}));

import GuidanceScreen from '../GuidanceScreen';

const verse = (id: string) => ({ content: { id, source: 'Qaf 50:16', englishTranslation: '' }, angle: { id: 'a', angle: '' } });
async function open(params: any) {
  mockParams = params;
  render(<GuidanceScreen />);
  await act(async () => {});
}

beforeEach(() => {
  mockDuas = true;
  mockDuaPage = undefined;
  [mockSetParams, mockNavigate, mockCache, mockFetch, mockShown, mockCheckIn, mockGet].forEach((m) => m.mockReset());
  mockFetch.mockResolvedValue(verse('fallback'));
  mockGet.mockResolvedValue(verse('next'));
});

describe('a reading', () => {
  it('is not handed to the widget or the lock-screen card', async () => {
    await open({ experience: verse('v'), mood: 'Calm', reading: true });
    expect(mockShown).not.toHaveBeenCalled();
    expect(mockCheckIn).not.toHaveBeenCalled();
  });

  it('its next verse saves no mood', async () => {
    await open({ experience: verse('v'), mood: 'Calm', reading: true });
    await act(async () => { await mockNext(); });
    expect(mockGet).toHaveBeenCalledWith('Calm', { record: false, remember: true });
    expect(mockCache).toHaveBeenCalledWith('w', 'Calm', verse('next'), 'reading');
  });

  it('its fallback fetch saves no mood', async () => {
    await open({ mood: 'Calm', reading: true });
    expect(mockFetch).toHaveBeenCalledWith(expect.anything(), 'Calm', { as: 'reading' });
  });

  it("saves no mood once Al-Kahf's verses run out", async () => {
    await open({ experience: verse('v'), mood: 'Calm', reading: true, kahfQueue: [] });
    await act(async () => { await mockPager.onNextVerse?.(); await mockNext(); });
    expect(mockGet.mock.calls.every(([, o]) => o.record === false)).toBe(true);
  });
});

describe('a mood check-in', () => {
  it('still reaches the widget and the card, and its next verse is saved', async () => {
    await open({ experience: verse('v'), mood: 'Sad' });
    expect(mockShown).toHaveBeenCalledTimes(1);
    expect(mockCheckIn).toHaveBeenCalledWith(verse('v'), 'Sad');
    await act(async () => { await mockNext(); });
    expect(mockGet).toHaveBeenCalledWith('Sad', { record: true, remember: false });
    expect(mockCache).toHaveBeenCalledWith('w', 'Sad', verse('next'), 'checkIn');
  });

  it('its fallback fetch is a check-in', async () => {
    await open({ mood: 'Sad' });
    expect(mockFetch).toHaveBeenCalledWith(expect.anything(), 'Sad', { as: 'checkIn' });
  });
});

describe('the pages', () => {
  const full = (id: string) => {
    const v: any = verse(id);
    return { ...v, content: { ...v.content, whyThis: 'Why', story: { title: 'S', body: 'B', source: 'X' } } };
  };
  const names = () => mockPager.labels;
  const goTo = (index: number) => act(async () => mockPager.onLayerChange(index));

  it('end with a dua after a mood check-in, and only then', async () => {
    await open({ experience: full('v'), mood: 'Lonely' });
    expect(names()).toEqual(['Verse', 'Context', 'Story', 'Dua']);
    await open({ experience: verse('v'), mood: 'Lonely' });
    expect(names()).toEqual(['Verse', 'Dua']);
    await open({ experience: full('v'), mood: 'Calm', reading: true });
    expect(names()).toEqual(['Verse', 'Context', 'Story']);
    await open({ experience: full('v'), mood: 'Calm', kahfQueue: [] });
    expect(names()).toEqual(['Verse', 'Context', 'Story']);
    mockDuas = false;
    await open({ experience: full('v'), mood: 'Lonely' });
    expect(names()).toEqual(['Verse', 'Context', 'Story']);
  });

  it('have the same name at the top as at the bottom', async () => {
    await open({ experience: full('v'), mood: 'Lonely' });
    for (const [index, name] of ['Verse', 'Context', 'Story', 'Dua'].entries()) {
      await goTo(index);
      expect(mockHeader.label).toBe(name);
    }
  });

  it('say their name once when they change, by button or swipe, and not otherwise', async () => {
    const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {});
    // Queued: the button under VoiceOver's focus changes its label at the same moment.
    const queued = (name: string) => [name, { queue: true }];
    say.mockClear();
    await open({ experience: full('v'), mood: 'Lonely' });
    expect(say).not.toHaveBeenCalled();
    await goTo(3);
    expect(say.mock.calls).toEqual([queued('Dua')]);
    await act(async () => mockPages.onLayerChange(2));
    expect(say.mock.calls).toEqual([queued('Dua'), queued('Story')]);
    await act(async () => { await mockNext(); });
    expect(say).toHaveBeenCalledTimes(2);
    say.mockRestore();
  });

  it('open the whole topic from the dua', async () => {
    await open({ experience: full('v'), mood: 'Lonely' });
    expect(mockDuaPage).toBeUndefined();
    await goTo(3);
    expect(mockDuaPage.mood).toBe('Lonely');
    mockDuaPage.onOpenTopic('lonely');
    expect(mockNavigate).toHaveBeenCalledWith('Dua', { topicId: 'lonely' });
  });

  it('show help once: the daily line gives way on the dua page', async () => {
    await open({ experience: full('v'), mood: 'Sad' });
    expect(mockHelp.hidden).toBe(false);
    await goTo(3);
    expect(mockHelp.hidden).toBe(true);
    await goTo(1);
    expect(mockHelp.hidden).toBe(false);
  });

  it('still open on Context for the widget', async () => {
    await open({ experience: full('v'), mood: 'Lonely', startLayer: 'context' });
    expect(mockHeader.label).toBe('Context');
  });
});
