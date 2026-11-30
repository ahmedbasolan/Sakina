/**
 * The widget is only as current as the app's calls into WidgetService. Each
 * row below is a place that changes something the widget shows; the test
 * reads the source file and checks the call is there.
 *
 * What this does NOT catch: that the call is reached at run time, that it
 * passes the right arguments, or that it sits in the right branch. It only
 * stops a call site from being deleted or never added. The behaviour behind
 * each call is covered by widgetService.test.ts, and sign-out/deletion by
 * authService.liveActivity.test.ts.
 */
import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.resolve(__dirname, '../../../..');
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');

describe('the app keeps the widget current', () => {
  it.each([
    ['src/screens/GuidanceScreen.tsx', 'WidgetService.getInstance().onCheckIn('],
    ['src/screens/PathStepScreen.tsx', 'WidgetService.getInstance().onJourneyDayCompleted('],
    ['src/screens/PathDetailScreen.tsx', 'WidgetService.getInstance().refresh()'],
    ['src/screens/SettingsScreen.tsx', 'WidgetService.getInstance().refresh()'],
    ['src/services/liveActivity/liveActivitySwitch.ts', 'WidgetService.getInstance().refresh()'],
    // Both writers load the widget's own days (real calendar days for city
    // users), never the copied week the notifications use.
    ['src/hooks/useHomeData.ts', 'WidgetService.getInstance().refreshTimings()'],
    ['src/hooks/useHomeData.ts', 'WidgetService.getInstance().refresh()'],
    ['src/services/notificationTopUpTask.ts', 'WidgetService.getInstance().refreshTimings()'],
    // The prayer widget prints the time: these settings change it at once.
    ['src/screens/SettingsScreen.tsx', 'WidgetService.getInstance().refreshTimings()'],
    ['src/components/LocationCompass.tsx', 'WidgetService.getInstance().refreshTimings()'],
    ['src/context/AppContext.tsx', 'WidgetService.getInstance().refresh()'],
    ['src/services/authService.ts', 'WidgetService.getInstance().forget()'],
    // A new session (sign-in after the local-data claim, or a guest start) lifts the latch.
    ['src/context/AuthContext.tsx', 'WidgetService.getInstance().resume()'],
    ['src/services/widget/widgetService.ts', '.onPremiumChange('],
  ])('%s calls %s', (file, call) => {
    expect(read(file)).toContain(call);
  });

  // 2026-11-30: the prayer card and notifications use the same real week as
  // the widgets. Home must not build its own copied week for them.
  it('Home schedules from loadSchedulingTimings', () => {
    const home = read('src/hooks/useHomeData.ts');
    expect(home).toContain('await loadSchedulingTimings()');
    expect(home).not.toMatch(/getWeeklyLocalTimings\(lat, lon, country\)\s*\r?\n?\s*:\s*data\.timings;/);
  });

  it('Home falls back to the day it fetched', () => {
    const home = read('src/hooks/useHomeData.ts').replace(/\r\n/g, '\n');
    expect(home).toMatch(/const fetchedDay: PrayerTimings = data\.timings;/);
    expect(home).toMatch(/await loadSchedulingTimings\(\)[\s\S]{0,400}catch[\s\S]{0,500}fetchedDay/);
  });

  it('no writer hands the widget a copied week any more', () => {
    for (const file of ['src/hooks/useHomeData.ts', 'src/services/notificationTopUpTask.ts']) {
      expect([file, read(file).includes('WidgetService.getInstance().setTimings(')]).toEqual([file, false]);
    }
  });

  // Order matters: refreshing before the new value is saved would redraw the old one.
  it.each([
    ['src/screens/SettingsScreen.tsx', /await PreferencesService\.getInstance\(\)\.setAsrMadhab\([^)]*\);\s*\n(\s*\/\/[^\n]*\n)*\s*void WidgetService\.getInstance\(\)\.refreshTimings\(\)/],
    ['src/components/LocationCompass.tsx', /await saveUserLocation\(location\);\s*\n\s*void WidgetService\.getInstance\(\)\.refreshTimings\(\)/],
    ['src/context/AppContext.tsx', /AsyncStorage\.setItem\(TIME_FORMAT_KEY, format\)\s*\n?\s*\.then\(\(\) => WidgetService\.getInstance\(\)\.refresh\(\)\)/],
  ])('%s refreshes only after the change is saved', (file, pattern) => {
    expect(read(file).replace(/\r\n/g, '\n')).toMatch(pattern);
  });

  it('the subscription service does not import the widget (no cycle)', () => {
    expect(read('src/services/subscriptionService.ts')).not.toMatch(/widget/i);
  });
});
