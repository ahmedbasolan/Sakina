import React from 'react';
import { act, render } from '@testing-library/react-native';

let mockParams: any;
const mockSetParams = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useRoute: () => ({ params: mockParams }),
  useNavigation: () => ({ setParams: (p: any) => mockSetParams(p), goBack: jest.fn(), navigate: jest.fn() }),
  useFocusEffect: jest.fn(),
}));
jest.mock('react-native-gesture-handler', () => ({ GestureDetector: ({ children }: any) => children }));
jest.mock('../../components/ImmersiveBackground', () => ({
  __esModule: true, default: ({ children }: any) => children, VERSE_SCREEN_PHOTO_OPACITY: 0.5,
}));
jest.mock('../../components/GoldenMotes', () => ({ GoldenMotes: () => null }));
jest.mock('../../components/GuidanceHeader', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/VerseLayer', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/ContextLayer', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/StoryLayer', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/ShareSheet', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/DisplayPreferencesModal', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/BackgroundThemePicker', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/LayerContainer', () => ({ __esModule: true, default: () => null }));
let mockPager: any;
jest.mock('../../components/LayerPager', () => ({ __esModule: true, default: (p: any) => { mockPager = p; return null; } }));
jest.mock('../../components/RestingPoint', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/CrisisResourceLine', () => ({ CrisisResourceLine: () => null }));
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
  [mockSetParams, mockCache, mockFetch, mockShown, mockCheckIn, mockGet].forEach((m) => m.mockReset());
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
