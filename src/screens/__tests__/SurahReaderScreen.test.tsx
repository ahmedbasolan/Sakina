/**
 * The reader leaves room under its text for the controls lying over it.
 * Does not catch: how the text and controls look together on a phone.
 */
import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { Spacing } from '../../theme/DesignSystem';

let mockSetHeight: (height: number) => void = () => {};
jest.mock('../../components/reader/ReaderControls', () => ({
  ReaderControls: ({ onHeight }: { onHeight: (height: number) => void }) => {
    mockSetHeight = onHeight;
    return null;
  },
}));
jest.mock('../../components/ShareSheet', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/ReadingViewModal', () => ({ __esModule: true, default: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: () => {},
  useIsFocused: () => true,
}));
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: () => null, Ionicons: () => null }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../../config/supabaseClient', () => ({ supabase: {} }));
jest.mock('../../services/hapticsService', () => ({ HapticsService: { impactAsync: jest.fn() } }));
jest.mock('../../services/errorLoggingService', () => ({ logServiceError: jest.fn() }));
jest.mock('../../services/subscriptionService', () => ({
  SubscriptionService: { getInstance: () => ({ isPremium: () => false }) },
}));
jest.mock('../../services/freemiumService', () => ({
  FreemiumService: { getInstance: () => ({ isPremium: () => false, shouldOfferUpgrade: () => false }) },
}));
jest.mock('../../services/readerRepository', () => ({
  loadReadingProgress: async () => null,
  saveProgress: async () => undefined,
  loadBookmarksForSurah: async () => new Set(),
  addBookmark: async () => undefined,
  removeBookmark: async () => undefined,
}));
jest.mock('../../components/AudioPlayerButton', () => ({
  __esModule: true,
  default: () => null,
  AudioPlayerButton: () => null,
}));
jest.mock('../../services/quranService', () => ({
  getCachedSurah: async () => [
    { numberInSurah: 1, arabic: 'x', translation: 'y', transliteration: '' },
  ],
  fetchAndCacheSurah: async () => [],
}));

import SurahReaderScreen from '../SurahReaderScreen';

it('grows the space under the text with the controls', async () => {
  const props = {
    route: { params: { surahNumber: 1, surahName: 'Al-Fatihah', surahArabic: '', verseCount: 1 } },
    navigation: { goBack: jest.fn(), navigate: jest.fn(), addListener: () => () => {}, setOptions: jest.fn() },
  } as unknown as React.ComponentProps<typeof SurahReaderScreen>;
  const view = render(<SurahReaderScreen {...props} />);
  await act(async () => {});
  await act(async () => mockSetHeight(321));
  const room = view
    .UNSAFE_getAllByType(ScrollView)
    .map((s) => StyleSheet.flatten(s.props.contentContainerStyle)?.paddingBottom);
  expect(room).toContain(321 + Spacing.xl);
});
