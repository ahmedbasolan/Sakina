const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  createNavigationContainerRef: () => ({ isReady: () => true, navigate: (...a: any[]) => mockNavigate(...a) }),
}));
let mockTap: (response: any) => void = () => {};
jest.mock('expo-notifications', () => ({
  addNotificationResponseReceivedListener: (fn: any) => { mockTap = fn; return { remove: jest.fn() }; },
  getLastNotificationResponseAsync: async () => null,
}));

import { setupNotificationRouter } from '../notificationRouter';

const tap = (data: Record<string, unknown>) =>
  mockTap({ notification: { request: { content: { data } } } });

beforeEach(() => {
  mockNavigate.mockClear();
  setupNotificationRouter();
});

it('a plain spiritual reminder opens the timed reading', () => {
  tap({ action: 'spiritual_window', window: 'morning' });
  expect(mockNavigate).toHaveBeenCalledWith('Reading', { verseRef: undefined });
});

it('a lock-screen verse opens that verse', () => {
  tap({ action: 'spiritual_window', verseRef: 'Qaf 50:16' });
  expect(mockNavigate).toHaveBeenCalledWith('Reading', { verseRef: 'Qaf 50:16' });
});

it('ignores a verseRef that is not text', () => {
  tap({ action: 'spiritual_window', verseRef: 7 });
  expect(mockNavigate).toHaveBeenCalledWith('Reading', { verseRef: undefined });
});

it('leaves the other reminders alone', () => {
  tap({ action: 'prayer_times' });
  tap({ action: 'mood_checkin' });
  expect(mockNavigate).toHaveBeenNthCalledWith(1, 'PrayerTimes');
  expect(mockNavigate).toHaveBeenNthCalledWith(2, 'Main', {
    screen: 'Home', params: { openCheckIn: true, window: 'morning' },
  });
});

it('opens one page for one tap that is reported twice', () => {
  const response = (date: number) => ({
    notification: { date, request: { identifier: 'spiritual-asr', content: { data: { action: 'spiritual_window' } } } },
  });
  mockTap(response(1));
  mockTap(response(1));
  expect(mockNavigate).toHaveBeenCalledTimes(1);
  mockTap(response(2)); // the next day's reminder has the same identifier
  expect(mockNavigate).toHaveBeenCalledTimes(2);
});
