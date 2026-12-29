/**
 * useHomeData — all data-loading state for HomeScreen.
 *
 * Extracts the 17 useState + useEffect calls that were previously inlined in
 * HomeScreen, keeping the component responsible only for rendering, animations,
 * navigation, and the mood-tap handler (which needs rotationEngine from context
 * and navigation from props — view-layer concerns).
 *
 * Three concern groups:
 *   • Prayer  — timings, context, next prayer, location, Fajr time
 *   • Streak  — days, check-in state, last check-in, banner dismissed
 *   • Content — active path, daily verse, last-open date, pull-to-refresh
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { formatDateYMD, subtractDays } from '../utils/date';
import { getPathVisual } from '../constants/pathVisuals';
import { Mood } from '../types';
import PrayerTimesService, { PrayerTimings, PrayerTimesData } from '../services/prayerTimesService';
import { getUserLocation } from '../services/locationStorage';
import NotificationService from '../services/notificationService';
import { getDailyVerse, getDailyVerseSync, DailyVerse } from '../services/dailyVerseService';
import { logServiceError } from '../services/errorLoggingService';
import { FreemiumService } from '../services/freemiumService';
import { LiveActivityService } from '../services/liveActivity/liveActivityService';
import { useSession } from '../context/AppContext';
import { toWeeklyTimings } from '../utils/weeklyTimings';
import { WidgetService } from '../services/widget/widgetService';
import { loadSchedulingTimings } from '../services/schedulingTimings';
import { loadSeenStreakMilestones, saveSeenStreakMilestones } from '../services/streakMilestoneStore';
import { STREAK_MILESTONES } from '../constants';
import { moodHistoryService } from '../services/moodHistoryService';
import { PathsService } from '../services/pathsService';

// ── Types ─────────────────────────────────────────────────────────────────

export interface ActivePath {
  /** Lets the Home card open this journey directly instead of the list. */
  pathId: string;
  title: string;
  pathLabel: string;
  stepTitle: string;
  stepFocus?: string;
  currentDay: number;
  /** Finished days, which need not be the first ones. */
  doneDays: number;
  totalDays: number;
  // Both come from getPathVisual(pathId) — the same registry PathsScreen and
  // PathDetailScreen use — so this card matches the journey's identity
  // everywhere else it appears instead of showing a fixed brown/gold wheat
  // icon for every journey regardless of which one is actually active.
  color: string;
  icon: ReturnType<typeof getPathVisual>['icon'];
}

export interface LastCheckin {
  moodId: Mood;
  timestamp: number;
}

// ── Hook ──────────────────────────────────────────────────────────────────

interface UseHomeDataOptions {
  /** Publish streak count to SessionContext so MainNavigator can read it. */
  setStreakCount: (count: number) => void;
}

export function useHomeData({ setStreakCount }: UseHomeDataOptions) {
  const prayerService = PrayerTimesService.getInstance();
  const freemiumService = FreemiumService.getInstance();
  const { timeFormat } = useSession();
  const timeFormatRef = useRef(timeFormat);
  timeFormatRef.current = timeFormat;

  // ── Prayer state ─────────────────────────────────────────────────────────
  const [prayerTimings, setPrayerTimings] = useState<PrayerTimings | null>(null);
  const [nextPrayer, setNextPrayer] = useState<{
    name: string;
    time: string;
    minutesRemaining: number;
  } | null>(null);
  const [currentCity, setCurrentCity] = useState('Dubai');
  /** False until they choose a place: the times are then Dubai's, not theirs. */
  const [located, setLocated] = useState(false);
  /** The place the times on screen belong to, and the newest load. */
  const timesPlace = useRef<string | null>(null);
  const latestPrayerLoad = useRef(0);

  // ── Streak / mood state ───────────────────────────────────────────────────
  const [checkedInToday, setCheckedInToday] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [lastCheckin, setLastCheckin] = useState<LastCheckin | null>(null);
  const [localSelectedMood, setLocalSelectedMood] = useState<Mood | null>(null);
  // Newly-reached streak milestone (spec §8 streak_milestone peak) — null once
  // celebrated/dismissed. `offerSupportForMilestone` says whether the peaks-only
  // gate allowed a soft "support the mission" line alongside the celebration.
  const [streakMilestone, setStreakMilestone] = useState<number | null>(null);
  const [offerSupportForMilestone, setOfferSupportForMilestone] = useState(false);

  // ── Content state ─────────────────────────────────────────────────────────
  const [activePath, setActivePath] = useState<ActivePath | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  // Minute-resolution clock for labels derived from "now" (greeting,
  // "Xm ago"). Bumped every 60s and on every return to the foreground.
  const [now, setNow] = useState(() => Date.now());
  // Sync fallback renders immediately; async getDailyVerse() replaces it with
  // the history-deduplicated version once AsyncStorage is ready.
  const [dailyVerse, setDailyVerse] = useState<DailyVerse>(getDailyVerseSync());

  /** The day the verse and prayer times on screen were loaded for. */
  const openDay = useRef(formatDateYMD());

  // ── Prayer helpers ────────────────────────────────────────────────────────

  const updatePrayerStatus = useCallback(
    (timings: PrayerTimings) => {
      setNextPrayer(prayerService.getNextPrayerInfo(timings));
    },
    [prayerService],
  );

  const loadPrayerData = useCallback(async () => {
    const load = ++latestPrayerLoad.current;
    try {
      const savedLocation = await getUserLocation();
      if (load !== latestPrayerLoad.current) return;
      const city = savedLocation?.city || 'Dubai';
      // A GPS save with no country keeps it blank, as every screen does.
      const country =
        savedLocation?.latitude !== undefined ? savedLocation.country : savedLocation?.country || 'UAE';
      setCurrentCity(city);
      setLocated(!!savedLocation);

      // `!== undefined`, not truthiness — latitude/longitude of exactly 0
      // (equator / prime meridian) are valid coordinates.
      const lat = savedLocation?.latitude;
      const lon = savedLocation?.longitude;

      // Another place: the old times must go before its name appears, or a failed
      // fetch leaves one city's prayer time under another city's name.
      const place = JSON.stringify([city, country, lat, lon]);
      if (timesPlace.current !== place) {
        timesPlace.current = null;
        setNextPrayer(null);
        setPrayerTimings(null);
      }

      let data: PrayerTimesData;
      if (lat !== undefined && lon !== undefined) {
        data = await prayerService.getTimingsByCoordinates(lat, lon, country);
      } else {
        data = await prayerService.getTimingsByCity(city, country);
      }

      if (load !== latestPrayerLoad.current) return;
      timesPlace.current = place;
      setPrayerTimings(data.timings);
      updatePrayerStatus(data.timings);

      // Re-schedule notifications in the background — prayer UI must not wait
      // for OS scheduling calls, which can take 100-500ms on cold start. Each
      // call already cancels-then-reschedules its own category internally, so
      // a failure here should just be logged, not used to wipe the OTHER
      // category's notifications that may have just scheduled successfully
      // (the previous `.catch(() => cancelPrayerAndSpiritual())` did exactly
      // that, silencing a healthy category whenever its sibling call failed).
      // The notifications and the Pro Live Activity are scheduled from the same
      // week as the widgets (loadSchedulingTimings): GPS users' computed days,
      // and for city-lookup users each day's own times from the cached
      // calendar month — not today's copied across the week (2026-11-30).
      // Fire-and-forget, so the prayer UI never waits on the calendar fetch.
      // If that week cannot be loaded, schedule from the day fetched above.
      const fetchedDay: PrayerTimings = data.timings;
      void (async () => {
        let schedulingTimings: PrayerTimings[];
        try {
          schedulingTimings = await loadSchedulingTimings();
        } catch (error) {
          logServiceError('useHomeData', 'loadSchedulingTimings', error instanceof Error ? error : new Error(String(error)));
          schedulingTimings = toWeeklyTimings(
            lat !== undefined && lon !== undefined
              ? prayerService.getWeeklyLocalTimings(lat, lon, country)
              : fetchedDay,
          );
        }
        const notifications = NotificationService.getInstance();
        notifications.scheduleSpiritualReminders(schedulingTimings)
          .then(() => notifications.schedulePrayerNotifications(schedulingTimings))
          .then(() => notifications.scheduleMoodCheckinNotifications(schedulingTimings))
          .catch((error) => logServiceError(
            'useHomeData',
            'scheduleNotifications',
            error instanceof Error ? error : new Error(String(error)),
          ));

        // Pro Live Activity: the same week, fire-and-forget. The service never
        // throws and no-ops unless the switch is on and the user is Pro. The
        // clock format is read from a ref at call time so a late hydration of
        // it never changes loadPrayerData's identity (which would re-run the load).
        LiveActivityService.getInstance().sync(schedulingTimings, timeFormatRef.current);
      })();
      // The Home Screen widgets load their own prayer days (real calendar days
      // for city users; the prayer widget prints the time, so it never gets a
      // copied day or Dubai's times). Never throws.
      void WidgetService.getInstance().refreshTimings();
    } catch (error) {
      logServiceError('useHomeData', 'loadPrayerData', error instanceof Error ? error : new Error(String(error)));
    }
  }, [prayerService, updatePrayerStatus]);

  // ── Streak / mood helpers ─────────────────────────────────────────────────

  const loadStreakData = useCallback(async () => {
    try {
      const stats = await moodHistoryService.getStats();
      setStreakCount(stats.currentStreak);

      // Surface the smallest not-yet-acknowledged milestone the streak has
      // reached (spec §8 streak_milestone peak). Re-affirmed on every load,
      // not just the first, so the celebration is never silently lost to a
      // backgrounded app-kill before the user notices it — it's only marked
      // "seen" once dismissed (see dismissStreakMilestone). Skips the storage
      // read entirely when the streak hasn't reached the smallest milestone.
      if (stats.currentStreak >= STREAK_MILESTONES[0]) {
        const seen = await loadSeenStreakMilestones();
        const reached = STREAK_MILESTONES.find(
          (m) => stats.currentStreak >= m && !seen.includes(m),
        );
        if (reached) {
          const offerSupport = freemiumService.shouldOfferUpgrade('streak_milestone');
          if (offerSupport) await freemiumService.recordUpgradeAsk('streak_milestone');
          setOfferSupportForMilestone(offerSupport);
          setStreakMilestone(reached);
        }
      }
    } catch (error) {
      logServiceError('useHomeData', 'loadStreakData', error instanceof Error ? error : new Error(String(error)));
    }
  }, [setStreakCount, freemiumService]);

  // Only permanently retires the milestone (so it never re-surfaces) once the
  // user has actually acknowledged it — not at detection time.
  const dismissStreakMilestone = useCallback(async () => {
    if (streakMilestone !== null) {
      const seen = await loadSeenStreakMilestones();
      await saveSeenStreakMilestones([...seen, streakMilestone]);
    }
    setStreakMilestone(null);
  }, [streakMilestone]);

  const moodDay = useRef(formatDateYMD());
  const checkTodayMood = useCallback(async () => {
    try {

      // "Checked in today" must reflect whether TODAY actually has an entry —
      // not the streak. getStats keeps currentStreak > 0 through a one-day grace
      // period (yesterday still counts), so deriving this from the streak wrongly
      // marked a fresh morning as already-checked-in and suppressed the
      // check-in banner. Read today's detail directly instead.
      const todayStr = formatDateYMD();
      const detail = await moodHistoryService.getDayDetail(todayStr);
      const didCheckInToday = !!(detail && detail.entries.length > 0);
      setCheckedInToday(didCheckInToday);

      if (didCheckInToday) {
        const last = detail!.entries[0];
        setLastCheckin({ moodId: last.mood, timestamp: last.timestamp });
        setLocalSelectedMood(last.mood);
      } else {
        // A new day: yesterday's mood is no longer how they feel. On the same day
        // it may be a tap that is still being saved, so leave it.
        if (moodDay.current !== todayStr) setLocalSelectedMood(null);
        const yestStr = formatDateYMD(subtractDays(new Date(), 1));
        const yDetail = await moodHistoryService.getDayDetail(yestStr);
        if (yDetail && yDetail.entries.length > 0) {
          setLastCheckin({ moodId: yDetail.entries[0].mood, timestamp: yDetail.entries[0].timestamp });
        }
      }
      moodDay.current = todayStr;
    } catch {
      // Non-fatal: mood check-in state is cosmetic
    }
  }, []);

  // ── Content helpers ───────────────────────────────────────────────────────

  const loadActivePath = useCallback(async () => {
    try {
      const pathsService = PathsService.getInstance();
      const allProgress = await pathsService.getAllProgress();

      // getAllProgress has no defined row order (no ORDER BY, locally or on
      // Supabase), so `allProgress[0]` was whichever journey happened to be
      // started FIRST — including an already-finished one — and stayed
      // pinned there for the life of the app regardless of what the user
      // was actually working through.
      //
      // `startDate` descending replaced that, but "most recently STARTED" is
      // still not "the one I'm working through": a user partway through Rizq
      // who then began a newer journey saw the card pinned to the newer one,
      // and completing a Rizq day changed nothing on Home. PathsService now
      // records the last journey whose day was actually opened; that pointer
      // wins, and startDate ordering remains the fallback for a fresh install
      // or a pointer aimed at a finished/removed journey.
      const inProgress = allProgress
        .filter((p) => !p.isCompleted)
        .sort((a, b) => b.startDate - a.startDate);

      if (inProgress.length === 0) {
        setActivePath(null);
        return;
      }

      const lastOpenedId = await pathsService.getLastOpenedPath();
      const latest =
        inProgress.find((p) => p.pathId === lastOpenedId) ?? inProgress[0];
      const path = pathsService.getPathById(latest.pathId);
      if (!path) return;

      const currentStep =
        path.dailySteps.find((s: any) => s.day === latest.currentDay) || path.dailySteps[0];
      // getPathVisual is the "Single source of truth" (its own doc comment)
      // for a journey's color+icon, used by PathsScreen and PathDetailScreen.
      // This card used to hardcode Colors.accent.primary and a barley icon —
      // both happen to match Rizq Revolution's own visual, which is exactly
      // why every OTHER active journey silently rendered as gold wheat here.
      const visual = getPathVisual(path.id);
      setActivePath({
        pathId: path.id,
        title: path.title,
        pathLabel: `${path.duration}-DAY PATH`,
        stepTitle: currentStep?.title || path.title,
        stepFocus: currentStep?.focus || path.description,
        currentDay: latest.currentDay,
        doneDays: latest.completedDays.length,
        totalDays: path.duration,
        color: visual.color,
        icon: visual.icon,
      });
    } catch (error) {
      logServiceError('useHomeData', 'loadActivePath', error instanceof Error ? error : new Error(String(error)));
    }
  }, []);

  // ── Pull-to-refresh ───────────────────────────────────────────────────────

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      loadPrayerData(),
      loadStreakData(),
      loadActivePath(),
      getDailyVerse().then(setDailyVerse),
    ]);
    setRefreshing(false);
  }, [loadPrayerData, loadStreakData, loadActivePath]);

  // ── Initial load ──────────────────────────────────────────────────────────

  useEffect(() => {
    const bootstrap = async () => {
      // Key migration (@noor_last_open → @sakina_last_open) runs as a side
      // effect — it is cosmetic and must not block the data Promise.all below.
      AsyncStorage.getItem('@sakina_last_open').then(async () => {
        await AsyncStorage.setItem('@sakina_last_open', new Date().toISOString());
        await AsyncStorage.removeItem('@noor_last_open').catch(() => {});
      });

      await Promise.all([
        loadPrayerData(),
        loadStreakData(),
        loadActivePath(),
        checkTodayMood(),
        getDailyVerse().then(setDailyVerse),
      ]);
    };
    bootstrap();
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  // ^ Intentionally empty deps — runs once on mount.
  //   The loaders are stable useCallbacks; listing them here would cause
  //   a re-run on every render due to closure captures.

  // ── Prayer timer ──────────────────────────────────────────────────────────

  useEffect(() => {
    if (!prayerTimings) return;
    const interval = setInterval(() => updatePrayerStatus(prayerTimings), 60_000);
    return () => clearInterval(interval);
  }, [prayerTimings, updatePrayerStatus]);

  // ── Foreground re-sync + minute tick ─────────────────────────────────────
  // JS timers are suspended while the app is backgrounded, so everything
  // computed from "now" (greeting, spiritual window, countdowns, daily verse,
  // streak, stale pending notifications) is wrong by the time the user comes
  // back hours later. Reload it all whenever the app returns to the
  // foreground, and tick `now` each minute for time-derived labels.
  useEffect(() => {
    let mounted = true;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || !mounted) return;
      setNow(Date.now());
      openDay.current = formatDateYMD(); // everything is loaded right here
      loadPrayerData();
      loadStreakData();
      loadActivePath();
      checkTodayMood();
      getDailyVerse().then(setDailyVerse).catch(() => {});
      // Rebuild the widget's timeline from today (a new day, a lapsed check-in).
      void WidgetService.getInstance().refresh();
    });
    const tick = setInterval(() => { if (mounted) setNow(Date.now()); }, 60_000);
    return () => {
      mounted = false;
      subscription.remove();
      clearInterval(tick);
    };
  }, [loadPrayerData, loadStreakData, loadActivePath, checkTodayMood]);

  // Left open past midnight, nothing else would notice the new day.
  const today = formatDateYMD(new Date(now));
  useEffect(() => {
    if (moodDay.current !== today) void checkTodayMood();
    if (openDay.current === today) return;
    openDay.current = today;
    void loadPrayerData();
    getDailyVerse().then(setDailyVerse).catch(() => {});
  }, [today, checkTodayMood, loadPrayerData]);

  // ── Exposed interface ─────────────────────────────────────────────────────

  return {
    // Prayer
    prayerTimings,
    nextPrayer,
    currentCity,
    located,
    loadPrayerData,
    // Exposed so HomeScreen can refresh the Sacred Journey card on focus.
    // Without it the card reloaded only on mount, app-foreground and
    // pull-to-refresh, so returning from a journey day left it stale.
    loadActivePath,

    // Streak / mood
    checkedInToday,
    setCheckedInToday,
    bannerDismissed,
    setBannerDismissed,
    lastCheckin,
    localSelectedMood,
    setLocalSelectedMood,
    loadStreakData,
    checkTodayMood,
    streakMilestone,
    offerSupportForMilestone,
    dismissStreakMilestone,

    // Content
    activePath,
    dailyVerse,
    now,

    // Refresh
    refreshing,
    handleRefresh,
  } as const;
}
