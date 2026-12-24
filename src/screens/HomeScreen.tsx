import React, { useRef, useEffect, useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { AccessibilityInfo, Animated, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  AskAllahCard,
  CheckInBanner,
  HeartSection,
  HeroHeader,
  HomeJourneyCard,
  MOOD_FAILED,
  MoodCheckInModal,
  PrayerLine,
  StreakMilestoneBanner,
  VerseArch,
} from '../components/home';
import { PressScale } from '../components/PressScale';
import { moodLabel } from '../constants';
import { DUAS_ENABLED } from '../constants/features';
import { useAppContext } from '../context/AppContext';
import { useHomeData } from '../hooks/useHomeData';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { logServiceError } from '../services/errorLoggingService';
import { fetchWindowGuidance as fetchWindowGuidanceShared } from '../services/guidanceWindowFetch';
import { HapticsService } from '../services/hapticsService';
import MoodCheckinPromptService, { CheckInWindow, getCurrentCheckInWindow } from '../services/moodCheckinPromptService';
import { warmFridayKahf } from '../services/timedReading';
import { Animations, BorderRadius, Colors, Layout, Spacing, Typography } from '../theme/DesignSystem';
import { Mood } from '../types';

function getTimeGreeting(): string {
  const h = new Date().getHours();
  if (h < 5)  return 'Peace be with you';
  if (h < 12) return 'Good Morning';
  if (h < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export default function HomeScreen({ navigation, route }: { navigation: any; route?: any }) {
  const { setSelectedMood, rotationEngine, setStreakCount, timeFormat } = useAppContext();
  const insets = useSafeAreaInsets();

  // ── All data loading delegated to useHomeData ─────────────────
  const {
    prayerTimings,
    nextPrayer,
    loadPrayerData,
    loadActivePath,
    currentCity,
    located,
    checkedInToday, setCheckedInToday,
    bannerDismissed, setBannerDismissed,
    lastCheckin,
    localSelectedMood, setLocalSelectedMood,
    loadStreakData,
    checkTodayMood,
    streakMilestone,
    offerSupportForMilestone,
    dismissStreakMilestone,
    activePath,
    dailyVerse,
    refreshing,
    handleRefresh,
    now,
  } = useHomeData({ setStreakCount });

  // ── Twice-Daily Mood Check-In Prompt State ────────────────────
  const [checkInWindow, setCheckInWindow] = useState<CheckInWindow | null>(null);

  const checkMoodPrompt = useCallback(async () => {
    try {
      const promptService = MoodCheckinPromptService.getInstance();
      const enabled = await promptService.isEnabled();
      if (!enabled) return;
      const window = await promptService.shouldShowPrompt(prayerTimings);
      if (window) {
        setCheckInWindow(window);
      }
    } catch {
      // Non-fatal
    }
  }, [prayerTimings]);

  // Check prompt on mount & when prayerTimings become available
  useEffect(() => {
    checkMoodPrompt();
  }, [checkMoodPrompt]);

  // Handle openCheckIn parameter from notification tap
  useEffect(() => {
    if (route?.params?.openCheckIn) {
      const window: CheckInWindow =
        route.params.window === 'night' ? 'night' : getCurrentCheckInWindow(prayerTimings);
      setCheckInWindow(window);
      navigation.setParams({ openCheckIn: undefined, window: undefined });
    }
  }, [route?.params?.openCheckIn, route?.params?.window, prayerTimings, navigation]);

  // ── View-layer animations (stay here — not data concerns) ─────
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  const reduceMotion = useReduceMotion();
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    if (reduceMotion) {
      setSettled(true);
      return;
    }
    const entrance = Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: Animations.timing.slow, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, friction: 8, tension: 40, useNativeDriver: true }),
    ]);
    entrance.start(({ finished }) => finished && setSettled(true));
    return () => entrance.stop();
  }, [reduceMotion, fadeAnim, slideAnim]);

  // Once settled, plain numbers: no animation can leave the page half visible.
  const still = settled || reduceMotion;
  const opacity = still ? 1 : fadeAnim;
  const slide = still ? 0 : slideAnim;

  // Reload streak when returning from any sub-screen (Guidance, Settings, etc.).
  // hasMountedRef skips the first focus emission React Navigation fires on mount
  // so we don't double-invoke what bootstrap already loaded.
  const hasMountedRef = useRef(false);
  useEffect(() => {
    const unsub = navigation.addListener('focus', () => {
      if (!hasMountedRef.current) { hasMountedRef.current = true; return; }
      loadStreakData();
      checkTodayMood();
      checkMoodPrompt();
    });
    return unsub;
  }, [navigation, loadStreakData, checkTodayMood, checkMoodPrompt]);

  // Reload prayer data when returning from PrayerTimesScreen (location may have changed).
  // hasPrayerFocusedRef skips the first focus (mount) — useHomeData already loads on bootstrap.
  const hasPrayerFocusedRef = useRef(false);
  useFocusEffect(useCallback(() => {
    if (!hasPrayerFocusedRef.current) { hasPrayerFocusedRef.current = true; return; }
    loadPrayerData();
    // Also refresh the Sacred Journey card. Completing a day and backing out
    // to Home is the single most likely way to reach this screen with stale
    // journey state, and it was the one thing focus did not reload — the card
    // kept its old path/day until the app was backgrounded or pulled to refresh.
    loadActivePath();
  }, [loadPrayerData, loadActivePath]));

  const scrollContentStyle = useMemo(
    () => ({ paddingBottom: insets.bottom + Layout.tabBarClearance }),
    [insets.bottom],
  );

  // ── Double-tap guard (view concern — prevents two nav pushes) ─
  const isHandlingTap = useRef(false);
  // Which mood card is currently loading guidance (shows spinner while fetch runs)
  const [loadingMood, setLoadingMood] = useState<Mood | null>(null);
  const [moodFailed, setMoodFailed] = useState(false);
  // Ref so handleMoodTap can read the current mood without taking a dep on it
  // (avoids invalidating pressHandlers → HeartSection's memo on every tap)
  const localSelectedMoodRef = useRef<Mood | null>(localSelectedMood);
  useEffect(() => { localSelectedMoodRef.current = localSelectedMood; }, [localSelectedMood]);

  // Window-aware guidance fetch shared by the mood section and the mood pop-up.
  // Free users get ONE fresh verse per mood per prayer window from Home;
  // re-taps inside the same window return that delivered verse (it's "saved
  // for you", as the resting point promises). Fresh verses beyond the first
  // flow only through GuidanceScreen's gated refresh budget — without this,
  // re-tapping a mood minted unlimited verses and bypassed the resting point.
  const fetchWindowGuidance = useCallback(
    (moodId: Mood) => fetchWindowGuidanceShared(rotationEngine, moodId),
    [rotationEngine],
  );

  // ── Mood tap ───────────────────────────────────────────────────
  const handleMoodTap = useCallback(async (moodId: Mood) => {
    if (isHandlingTap.current) return;
    isHandlingTap.current = true;
    const previousMood = localSelectedMoodRef.current;
    setLocalSelectedMood(moodId);
    setLoadingMood(moodId);
    setMoodFailed(false);
    const sayFailed = () => {
      setLocalSelectedMood(previousMood);
      setMoodFailed(true);
      AccessibilityInfo.announceForAccessibility(MOOD_FAILED);
    };
    HapticsService.impactAsync('LIGHT');
    try {
      const experience = await fetchWindowGuidance(moodId);
      if (experience) {
        setSelectedMood(moodId);
        setCheckedInToday(true);
        // The fetch above can resolve after the user has already switched
        // tabs (Home stays mounted inside the tab navigator) — without this
        // check, a slow fetch force-navigates them into Guidance on top of
        // whatever screen they're now looking at.
        if (navigation.isFocused()) {
          navigation.navigate('Guidance', {
            experience,
            mood: moodId,
            islamicTerm: moodLabel(moodId),
          });
        }
      } else {
        sayFailed();
        logServiceError('HomeScreen', 'handleMoodTap', new Error('getGuidance returned null'));
      }
    } catch (error) {
      sayFailed();
      logServiceError('HomeScreen', 'handleMoodTap', error instanceof Error ? error : new Error(String(error)));
    } finally {
      setLoadingMood(null);
      isHandlingTap.current = false;
    }
  }, [navigation, fetchWindowGuidance, setSelectedMood, setLocalSelectedMood, setCheckedInToday]);

  const handleCheckInSelectMood = useCallback(
    async (moodId: Mood) => {
      setCheckInWindow(null);
      await handleMoodTap(moodId);
    },
    [handleMoodTap],
  );

  const handleCheckInDismiss = useCallback(() => {
    setCheckInWindow(null);
  }, []);

  // Friday overrides the time-of-day window entirely with Surah Al-Kahf —
  // "whoever reads it on Friday will have light shining for him between the
  // two Fridays" (al-Hakim). `now` already ticks every minute / on foreground
  // resume, so this flips over at midnight without needing its own timer.
  const isFriday = useMemo(() => new Date(now).getDay() === 5, [now]);

  // Fetch Al-Kahf ahead of its Friday reminder, which may be opened offline.
  useEffect(() => {
    if (isFriday) void warmFridayKahf();
  }, [isFriday]);

  // ── Derived display values ─────────────────────────────────────

  const showBanner = !checkedInToday && !bannerDismissed;
  // `now` ticks each minute and on foreground resume, so these stay current
  // (previously they were computed once per mount and went stale overnight).
  const greeting = useMemo(() => getTimeGreeting(), [now]);

  /* ─── Render ─────────────────────────────────────────────────── */

  return (
    <View style={styles.container}>
      <LinearGradient colors={Colors.celestialWash} style={styles.gradient}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={scrollContentStyle}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={Colors.accent.primary}
              colors={[Colors.accent.primary]}
            />
          }
        >
          <HeroHeader
            fadeAnim={opacity}
            slideAnim={slide}
            onSettingsPress={() => navigation.navigate('Settings')}
            greeting={greeting}
            prayerLine={
              <PrayerLine
                next={located ? nextPrayer : null}
                city={currentCity}
                timeFormat={timeFormat}
                onPress={() => navigation.navigate('PrayerTimes')}
              />
            }
          />

          <Animated.View
            testID="home-content"
            style={{ opacity, transform: [{ translateY: slide }] }}
          >
            <View style={styles.section}>
              <VerseArch verse={dailyVerse} />
            </View>

            {streakMilestone !== null && (
              <StreakMilestoneBanner
                milestone={streakMilestone}
                onDismiss={dismissStreakMilestone}
                onSupport={
                  offerSupportForMilestone
                    ? () => { dismissStreakMilestone(); navigation.navigate('Support'); }
                    : undefined
                }
              />
            )}

            <View style={styles.section}>
              <HeartSection
                selected={localSelectedMood}
                loading={loadingMood}
                lastCheckin={lastCheckin}
                now={now}
                failed={moodFailed}
                onPick={handleMoodTap}
                banner={showBanner && <CheckInBanner onDismiss={() => setBannerDismissed(true)} />}
              />
            </View>

            {DUAS_ENABLED && (
              <View style={styles.section}>
                <AskAllahCard onPress={() => navigation.navigate('Library', { tab: 'duas' })} />
              </View>
            )}

            <View style={styles.section}>
              {activePath ? (
                <HomeJourneyCard
                  path={activePath}
                  onOpen={() => navigation.navigate('PathDetail', { pathId: activePath.pathId })}
                  onSeeAll={() => navigation.navigate('Journeys')}
                />
              ) : (
                <JourneyInvitation onPress={() => navigation.navigate('Journeys')} />
              )}
            </View>
          </Animated.View>
        </ScrollView>

        <MoodCheckInModal
          visible={checkInWindow !== null}
          window={checkInWindow || 'morning'}
          onSelectMood={handleCheckInSelectMood}
          onDismiss={handleCheckInDismiss}
        />
      </LinearGradient>
    </View>
  );
}

function JourneyInvitation({ onPress }: { onPress: () => void }) {
  return (
    <PressScale onPress={onPress} style={styles.invitation} accessibilityRole="button">
      <Ionicons name="compass-outline" size={28} color={Colors.accent.primary} />
      <View style={styles.invitationWords}>
        <Text style={styles.invitationTitle}>Start a Guided Journey</Text>
        <Text style={styles.invitationLine}>Build salah, dhikr & reflection habits, step by step</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={Colors.text.muted} />
    </PressScale>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  gradient: { flex: 1 },
  section: { paddingHorizontal: Spacing.xl, marginBottom: Spacing.xxl },
  invitation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    padding: Spacing.lg,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.glass.heavy,
    backgroundColor: Colors.background.tertiary,
  },
  invitationWords: { flex: 1, gap: Spacing.xs },
  invitationTitle: {
    fontFamily: Typography.fonts.serif,
    fontSize: Typography.sizes.h2,
    color: Colors.text.primary,
  },
  invitationLine: { fontSize: Typography.sizes.small, lineHeight: 21, color: Colors.text.secondary },
});
