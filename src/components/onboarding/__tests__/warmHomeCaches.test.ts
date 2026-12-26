jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../InteractiveStarfield', () => ({ InteractiveStarfield: () => null }));
jest.mock('../../LocationCompass', () => ({ LocationCompass: () => null }));
jest.mock('../../../services/errorLoggingService', () => ({ logServiceError: jest.fn() }));
jest.mock('../../../services/prayerTimesService', () => ({
  __esModule: true,
  default: { getInstance: () => ({ getTimingsByCity: async () => ({}), getTimingsByCoordinates: async () => ({}) }) },
}));
jest.mock('../../../services/rotationEngine', () => ({ RotationEngine: { getInstance: () => ({}) } }));
const mockFetch = jest.fn();
jest.mock('../../../services/guidanceWindowFetch', () => ({
  fetchWindowGuidance: (_engine: unknown, mood: string, options: { as: string }) => mockFetch(mood, options.as),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { warmHomeCaches } from '../LocationScreen';

beforeEach(async () => {
  mockFetch.mockReset().mockResolvedValue({});
  await AsyncStorage.clear();
});

it('saves only the mood they picked, and warms the other eight', async () => {
  await AsyncStorage.setItem('@onboarding_mood', 'Sad');
  await warmHomeCaches({ city: 'Dubai', country: 'UAE' });
  expect(mockFetch).toHaveBeenCalledTimes(9);
  expect(mockFetch.mock.calls[0]).toEqual(['Sad', 'checkIn']);
  expect(mockFetch.mock.calls.slice(1).map(([, as]) => as)).toEqual(Array(8).fill('warmUp'));
});

it('saves nothing when no mood was picked', async () => {
  await warmHomeCaches({ city: 'Dubai', country: 'UAE' });
  expect(mockFetch.mock.calls.map(([, as]) => as)).toEqual(Array(9).fill('warmUp'));
});
