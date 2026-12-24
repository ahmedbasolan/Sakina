import React, { useState, useEffect, useCallback, useRef } from 'react';
import { formatDateYMD } from '../utils/date';
import {
  Colors,
  BorderRadius,
  Layout,
  Spacing,
  Typography,
  MoodColors,
} from '../theme/DesignSystem';
import { AnimatedMandala } from '../components/AnimatedMandala';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SubscriptionService } from '../services/subscriptionService';
import { Mood } from '../types';
import { moodLabel } from '../constants';
import {
  moodHistoryService,
  MoodDayEntry,
  MoodDayDetail,
  MoodStats,
  MoodForDua, MoodInsight,
} from '../services/moodHistoryService';
import { HapticsService } from '../services/hapticsService';
import { NoReflections } from '../components/EmptyStates';
import { logServiceError } from '../services/errorLoggingService';
import { useAuth } from '../context/AuthContext';
import { MainScreenHeader } from '../components/MainScreenHeader';
import { MONTH_NAMES, MoodSky } from '../components/mood/MoodSky';
import { MoodDuaCard } from '../components/mood/MoodDuaCard';
import { MoodTotals } from '../components/mood/MoodTotals';
import { DUAS_ENABLED } from '../constants/features';
import { StreakStrip } from '../components/mood/StreakStrip';
import { FreemiumService, PREMIUM_HISTORY_WINDOW_DAYS } from '../services/freemiumService';
import { HistoryWindowNotice } from '../components/HistoryWindowNotice';
import { isDayVisible, isMonthBrowsable } from '../utils/historyWindow';
import { moodHeadline } from '../utils/moodSummary';

// ── Mood visual config ──────────────────────────────────────────────
interface MoodVisual {
  bg: string;
  light: string;
  text: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
}

// Only the icon is calendar-specific; the colour is DERIVED from the canonical
// MoodColors accent rather than copied, so a mood reads as the same colour here
// as on the Home grid and everywhere else.
//
// It used to be a hardcoded copy carrying that same claim in a comment, and
// three of the nine had silently drifted off it: Sad #94A3B8 (canonical
// #7BA3D0), Tired #D6D3D1 (#C99A93) and Guilty #A3A3A3 (#C4708C). All three
// drifted the same way — toward neutral grey — so on the calendar they were
// indistinguishable from each other and nearly invisible on the dark card,
// while the six that matched stayed clearly separable. DesignSystem's own note
// on this palette says each mood owns a distinct hue "spread far enough apart
// to stay separable"; the copy is what broke that, so there is no copy now.
// (`light` is currently unused; left in place for the interface.)
const MOOD_ICONS: Record<Mood, MoodVisual['icon']> = {
  Overwhelmed: 'weather-windy',
  Sad: 'weather-pouring',
  Angry: 'fire',
  Tired: 'power-sleep',
  Lonely: 'heart-half-full',
  Grateful: 'hand-heart',
  Hopeful: 'white-balance-sunny',
  Calm: 'leaf',
  Guilty: 'refresh',
};

const MOOD_VISUALS: Record<Mood, MoodVisual> = Object.fromEntries(
  (Object.keys(MOOD_ICONS) as Mood[]).map((mood) => {
    const accent = MoodColors[mood].accent;
    return [mood, { bg: accent, light: accent, text: accent, icon: MOOD_ICONS[mood] }];
  }),
) as Record<Mood, MoodVisual>;

const MIN_TOUCH = 44;

const getMoodVisual = (mood: string): MoodVisual => MOOD_VISUALS[mood as Mood] || MOOD_VISUALS.Calm;

// ── Helpers ─────────────────────────────────────────────────────────
function formatTime(timestamp: number): string {
  const d = new Date(timestamp);
  const h = d.getHours();
  const m = d.getMinutes().toString().padStart(2, '0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 || 12}:${m} ${ampm}`;
}

function formatDayHeader(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return `${days[d.getDay()]}, ${MONTH_NAMES[d.getMonth()]} ${d.getDate()}`;
}

// ── Card surface ──────────────────────────────────────────────────
// Same neutral-base + low-alpha diagonal accent-tint recipe used across the
// app's other cards (the mood pop-up, journeys), applied here
// so Calendar/Day-Detail/Distribution share the same visual language.
function CardSurface({ children, style }: { children: React.ReactNode; style?: any }) {
  return (
    <View style={style}>
      <LinearGradient
        colors={[Colors.background.secondary, Colors.background.primary]}
        style={[StyleSheet.absoluteFill, { borderRadius: BorderRadius.xl }]}
      />
      <LinearGradient
        colors={[`${Colors.accent.primary}1F`, `${Colors.accent.primary}05`]}
        style={[StyleSheet.absoluteFill, { borderRadius: BorderRadius.xl }]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        pointerEvents="none"
      />
      {children}
    </View>
  );
}

// ── Component ───────────────────────────────────────────────────────
interface MoodHistoryCalendarScreenProps {
  onBack?: () => void;
}

export default function MoodHistoryCalendarScreen({ onBack }: MoodHistoryCalendarScreenProps) {
  const navigation = useNavigation<any>();
  const handleBack = onBack || (() => navigation.goBack());
  const insets = useSafeAreaInsets();
  const { isGuest } = useAuth();
  const topInset = insets?.top ?? 0;
  const bottomInset = insets?.bottom ?? 0;

  const [isPremium, setIsPremium] = useState(() => SubscriptionService.getInstance().isPremium());
  // How far back this tier may browse. Kept in state alongside isPremium so a
  // purchase widens the calendar on the next focus without an app restart.
  const [windowDays, setWindowDays] = useState(
    () => FreemiumService.getInstance().getCurrentLimits().historyWindowDays,
  );

  useFocusEffect(
    useCallback(() => {
      setIsPremium(SubscriptionService.getInstance().isPremium());
      setWindowDays(FreemiumService.getInstance().getCurrentLimits().historyWindowDays);
    }, []),
  );

  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [moodData, setMoodData] = useState<Record<string, MoodDayEntry>>({});
  const [stats, setStats] = useState<MoodStats | null>(null);
  const [insights, setInsights] = useState<MoodInsight[]>([]);
  const [duaMood, setDuaMood] = useState<MoodForDua | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [dayDetail, setDayDetail] = useState<MoodDayDetail | null>(null);
  // The first load only. Changing month keeps the page and empties the calendar.
  const [loading, setLoading] = useState(true);
  const [monthReady, setMonthReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  // Which entries (by index within the open day) have their translation
  // expanded past the 3-line preview. Keyed by index since a day can have
  // multiple entries; reset whenever a different day's detail loads.
  const [expandedTranslations, setExpandedTranslations] = useState<Set<number>>(new Set());

  // Answers can arrive out of order: only the latest request may be shown.
  const latestLoad = useRef(0);
  const latestDay = useRef<string | null>(null);

  const loadData = useCallback(async () => {
    const request = ++latestLoad.current;
    try {
      // getStatsAndInsights is ONE history read. This used to be three: stats
      // and insights side by side here, plus getInsights re-fetching stats
      // internally because nothing passed its precomputedStats argument.
      // Insights analyse the same span the tier can browse: a subscriber who
      // can open 90 days of calendar should not be told about 30. Read fresh
      // rather than from state so a purchase this session widens both at once.
      const insightWindow = FreemiumService.getInstance().getCurrentLimits().historyWindowDays;
      const [calendar, derived] = await Promise.all([
        moodHistoryService.getMoodCalendar(currentMonth.year, currentMonth.month),
        moodHistoryService.getStatsAndInsights(insightWindow),
      ]);
      if (request !== latestLoad.current) return;
      setMoodData(calendar);
      setMonthReady(true);
      setStats(derived.stats);
      setInsights(derived.insights);
      setDuaMood(derived.duaMood);
    } catch (error) {
      logServiceError(
        'MoodHistoryCalendarScreen',
        'loadData',
        error instanceof Error ? error : new Error(String(error)),
      );
    } finally {
      if (request === latestLoad.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [currentMonth.year, currentMonth.month]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // This screen lives inside the bottom tab navigator and never unmounts on a
  // tab switch — without this, checking in a mood on Home while this tab was
  // already mounted left the calendar, streak ring, and insights showing
  // pre-check-in data until the app was fully restarted (the same staleness
  // PathsScreen/PathDetailScreen already guard against for their own progress
  // data via useFocusEffect). No setLoading(true) here — refresh silently so
  // returning to an already-loaded tab doesn't flash the full-screen spinner
  // over content that's still valid most of the time.
  // hasFocusedRef skips the first focus (mount already loaded via the plain
  // useEffect above) — same guard LibraryScreen uses for the identical reason.
  const hasFocusedRef = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!hasFocusedRef.current) {
        hasFocusedRef.current = true;
        return;
      }
      loadData();
    }, [loadData]),
  );

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, [loadData]);

  // Where the arrows stop. Backwards: the tier window. Forwards: today —
  // paging into next year was possible and showed empty grids forever.
  const stepMonth = (delta: number) => {
    let month = currentMonth.month + delta;
    let year = currentMonth.year;
    if (month > 11) {
      month = 0;
      year++;
    }
    if (month < 0) {
      month = 11;
      year--;
    }
    return { year, month };
  };
  const prevTarget = stepMonth(-1);
  const nextTarget = stepMonth(1);
  const canGoBack = isMonthBrowsable(prevTarget.year, prevTarget.month, windowDays);
  const canGoForward = isMonthBrowsable(nextTarget.year, nextTarget.month, windowDays);

  const handleMonthChange = (delta: number) => {
    const target = delta < 0 ? prevTarget : nextTarget;
    if (!isMonthBrowsable(target.year, target.month, windowDays)) return;
    HapticsService.impactAsync('LIGHT');
    latestDay.current = null;
    setSelectedDay(null);
    setDayDetail(null);
    setMoodData({});
    setMonthReady(false);
    setCurrentMonth(target);
  };

  const handleDayPress = async (dateStr: string) => {
    if (!moodData[dateStr]) return;
    // Belt and braces: the cell is already disabled, but a day outside the
    // window must never reach getDayDetail and render its verse.
    if (!isDayVisible(dateStr, windowDays)) return;
    HapticsService.impactAsync('LIGHT');

    if (selectedDay === dateStr) {
      latestDay.current = null;
      setSelectedDay(null);
      setDayDetail(null);
      return;
    }

    latestDay.current = dateStr;
    setSelectedDay(dateStr);
    setLoadingDetail(true);
    setExpandedTranslations(new Set());
    try {
      const detail = await moodHistoryService.getDayDetail(dateStr);
      if (latestDay.current === dateStr) setDayDetail(detail);
    } catch (error) {
      logServiceError(
        'MoodHistoryCalendarScreen',
        'loadDayDetail',
        error instanceof Error ? error : new Error(String(error)),
      );
    } finally {
      if (latestDay.current === dateStr) setLoadingDetail(false);
    }
  };

  const todayStr = formatDateYMD();
  const todayEntry = moodData[todayStr];
  const daysThisMonth = Object.keys(moodData).filter((d) => isDayVisible(d, windowDays)).length;
  // Moods go to Supabase for a signed-in user, so "local only" was never true
  // for them; and nothing here is encrypted by the app. Say only what holds.
  const privacy = isGuest ? 'Stays on this phone.' : 'Private to your account.';
  const checkedIn = !monthReady
    ? ''
    : daysThisMonth > 0
      ? `${daysThisMonth} ${daysThisMonth === 1 ? 'day' : 'days'} checked in, one star each.`
      : 'No check-ins here yet.';
  const headline = stats ? moodHeadline(stats.moodCounts) : null;

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: topInset }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.accent.primary} />
          <Text style={styles.loadingText}>Loading mood history...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Background Gradient */}
      <LinearGradient
        colors={Colors.celestialWash}
        style={StyleSheet.absoluteFill}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
      />

      <View style={styles.mandalaWrap} pointerEvents="none">
        <AnimatedMandala size={280} color={Colors.accent.primary} opacity={0.07} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: topInset + Spacing.md,
            paddingBottom: bottomInset + Layout.tabBarClearance,
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={Colors.accent.primary}
          />
        }
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBack}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <MaterialCommunityIcons name="arrow-left" size={22} color={Colors.text.primary} />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>

        <MainScreenHeader
          eyebrow="YOUR EMOTIONAL LANDSCAPE"
          title={`Your heart in ${MONTH_NAMES[currentMonth.month]}`}
          note={`${checkedIn} ${privacy}`.trim()}
        />

        {stats && (
          <StreakStrip streak={stats.currentStreak} loggedThisWeek={stats.loggedThisWeek} />
        )}

        <View>
          <View style={styles.monthSelector}>
            <TouchableOpacity
              style={styles.monthArrow}
              onPress={() => handleMonthChange(-1)}
              activeOpacity={0.7}
              disabled={!canGoBack}
              accessibilityRole="button"
              accessibilityLabel={
                canGoBack
                  ? 'Previous month'
                  : `Earlier months need Sakina Pro — you can browse ${windowDays} days`
              }
              accessibilityState={{ disabled: !canGoBack }}
            >
              {/* Disabled nav icons dim the ICON and never change the container
                    shape — the nav rule in CLAUDE.md. */}
              {/* #6A90B0 was a hand-typed near-duplicate of Colors.text.steel
                    (#6B8EAE) — the token DesignSystem documents by name for
                    exactly this ("captions/chevrons on celestial surfaces"). */}
              <MaterialCommunityIcons
                name="chevron-left"
                size={24}
                color={canGoBack ? Colors.text.steel : Colors.text.muted}
                style={{ opacity: canGoBack ? 1 : 0.35 }}
              />
            </TouchableOpacity>

            <Text style={styles.monthTitle}>
              {MONTH_NAMES[currentMonth.month]} {currentMonth.year}
            </Text>

            <TouchableOpacity
              style={styles.monthArrow}
              onPress={() => handleMonthChange(1)}
              activeOpacity={0.7}
              disabled={!canGoForward}
              accessibilityRole="button"
              accessibilityLabel="Next month"
              accessibilityState={{ disabled: !canGoForward }}
            >
              <MaterialCommunityIcons
                name="chevron-right"
                size={24}
                color={canGoForward ? Colors.text.steel : Colors.text.muted}
                style={{ opacity: canGoForward ? 1 : 0.35 }}
              />
            </TouchableOpacity>
          </View>

          <MoodSky
            year={currentMonth.year}
            month={currentMonth.month}
            entries={moodData}
            today={todayStr}
            windowDays={windowDays}
            selected={selectedDay}
            onSelect={handleDayPress}
          />

          <HistoryWindowNotice
            windowDays={windowDays}
            isPremium={isPremium}
            premiumWindowDays={PREMIUM_HISTORY_WINDOW_DAYS}
            noun="check-ins"
            onUpgrade={() => {
              HapticsService.impactAsync('MEDIUM');
              navigation.navigate('Support');
            }}
          />
        </View>

        {/* Once today is open below, the row would only repeat it. */}
        {todayEntry && selectedDay !== todayStr && (
          <View style={styles.todayRow}>
            <MaterialCommunityIcons
              name="star-four-points"
              size={18}
              color={getMoodVisual(todayEntry.mood).bg}
            />
            <Text style={styles.todayText}>Today, {moodLabel(todayEntry.mood).toLowerCase()}</Text>
            <TouchableOpacity
              style={styles.textButton}
              onPress={() => handleDayPress(todayStr)}
              accessibilityRole="button"
              accessibilityLabel="Read today again"
            >
              <Text style={styles.textButtonLabel}>Read again</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Selected Day Detail */}
        {selectedDay && (
          <CardSurface style={styles.card}>
            <View style={styles.dayDetailHeader}>
              <Text style={styles.dayDetailTitle}>{formatDayHeader(selectedDay)}</Text>
              <TouchableOpacity
                onPress={() => {
                  setSelectedDay(null);
                  setDayDetail(null);
                }}
                activeOpacity={0.7}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Close day detail"
              >
                <MaterialCommunityIcons name="close" size={20} color={Colors.text.steel} />
              </TouchableOpacity>
            </View>

            {loadingDetail ? (
              <ActivityIndicator
                size="small"
                color={Colors.accent.primary}
                style={{ marginVertical: 20 }}
              />
            ) : dayDetail ? (
              <>
                {/* Mood Badge */}
                <View style={styles.moodBadgeRow}>
                  <View
                    style={[
                      styles.moodBadge,
                      {
                        backgroundColor: getMoodVisual(dayDetail.mood).bg + '33',
                        borderWidth: 1,
                        borderColor: getMoodVisual(dayDetail.mood).bg + '66',
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={getMoodVisual(dayDetail.mood).icon}
                      size={20}
                      color={getMoodVisual(dayDetail.mood).bg}
                    />
                  </View>
                  <View>
                    <Text style={styles.moodBadgeLabel}>{moodLabel(dayDetail.mood)}</Text>
                    <Text style={styles.moodBadgeSub}>
                      {dayDetail.entries.length} session
                      {dayDetail.entries.length !== 1 ? 's' : ''}
                    </Text>
                  </View>
                </View>

                {/* Entries */}
                {dayDetail.entries.map((entry, i) => (
                  <View key={i} style={styles.entryItem}>
                    <View style={styles.entryTimeRow}>
                      <Text style={styles.entryTime}>{formatTime(entry.timestamp)}</Text>
                      <View
                        style={[
                          styles.entryMoodDot,
                          { backgroundColor: getMoodVisual(entry.mood).bg },
                        ]}
                      />
                      <Text
                        style={[styles.entryMoodLabel, { color: getMoodVisual(entry.mood).text }]}
                      >
                        {moodLabel(entry.mood)}
                      </Text>
                    </View>

                    {entry.contentSource && (
                      <Text style={styles.entrySource}>{entry.contentSource}</Text>
                    )}

                    {entry.arabicText && (
                      <Text style={styles.entryArabic} accessibilityLanguage="ar">
                        {entry.arabicText}
                      </Text>
                    )}

                    {entry.englishTranslation && (
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => {
                          setExpandedTranslations((prev) => {
                            const next = new Set(prev);
                            if (next.has(i)) next.delete(i);
                            else next.add(i);
                            return next;
                          });
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={entry.englishTranslation}
                        accessibilityHint="Shows more or less of the translation"
                        accessibilityState={{ expanded: expandedTranslations.has(i) }}
                      >
                        <Text
                          style={styles.entryTranslation}
                          numberOfLines={expandedTranslations.has(i) ? undefined : 3}
                        >
                          {entry.englishTranslation}
                        </Text>
                      </TouchableOpacity>
                    )}

                    {entry.reflectionText && (
                      <View style={styles.reflectionBox}>
                        <MaterialCommunityIcons
                          name="format-quote-open"
                          size={14}
                          color={Colors.accent.primary}
                        />
                        <Text style={styles.reflectionText}>{entry.reflectionText}</Text>
                      </View>
                    )}

                    {i < dayDetail.entries.length - 1 && <View style={styles.entryDivider} />}
                  </View>
                ))}
              </>
            ) : (
              <Text style={styles.noDataText}>No detailed data available for this day.</Text>
            )}
          </CardSurface>
        )}

        {/* Empty state comes BEFORE the analytics block, not after it. A user
              with no check-ins used to meet an upsell for analysing data they
              did not have, and only then the invitation to start. */}
        {stats && stats.totalDaysTracked === 0 && (
          <NoReflections
            onStartReflecting={() => {
              HapticsService.impactAsync('LIGHT');
              // Begin reflecting by choosing today’s mood → guidance → reflection.
              navigation.navigate('MoodSelection');
            }}
          />
        )}

        {stats && headline && (
          <View style={styles.summary}>
            <Text style={styles.sectionTitle} accessibilityRole="header">
              {headline}
            </Text>
            <Text style={styles.sectionNote}>
              {stats.totalDaysTracked === 1
                ? 'From your first check-in'
                : `Across the ${stats.totalDaysTracked} days you have checked in`}
            </Text>
            {isPremium ? (
              <MoodTotals counts={stats.moodCounts} />
            ) : (
              // The stars need a key; the days behind each mood stay in Pro.
              <View style={styles.legend} accessibilityLabel="Mood colours">
                {(Object.keys(MOOD_VISUALS) as Mood[]).map((mood) => (
                  <View key={mood} style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: MOOD_VISUALS[mood].bg }]} />
                    <Text style={styles.legendText}>{moodLabel(mood)}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {DUAS_ENABLED && duaMood && (
          <View style={styles.duaCard}>
            <MoodDuaCard
              {...duaMood}
              onOpenTopic={(topicId) => navigation.navigate('Dua', { topicId })}
            />
          </View>
        )}

        {/* Premium Gated Analytics & Insights Teaser / Paid Access */}
        {stats &&
          stats.totalDaysTracked > 0 &&
          (!isPremium ? (
            <CardSurface style={styles.premiumTeaserCard}>
              <View style={styles.premiumTeaserHeader}>
                <View style={styles.premiumTeaserIconCircle}>
                  <MaterialCommunityIcons
                    name="crown-outline"
                    size={24}
                    color={Colors.accent.primary}
                  />
                </View>
                <View style={styles.premiumTeaserTitleWrap}>
                  <Text style={styles.premiumTeaserTitle}>Mood Analytics & Insights</Text>
                  <Text style={styles.premiumTeaserSubtitle}>Available with Sakina Pro</Text>
                </View>
              </View>

              {/* Only promise what computeInsights can actually deliver. It is
                  handed `{ mood, created_at }` rows and nothing else — your written
                  reflections never enter the pipeline, so this card must not sell
                  "guidance based on your journal reflections" (it did, and that was
                  a paid-feature claim the code does not implement). The two things
                  named below are real: the weekday heavy-mood pattern and the
                  recent-vs-prior 14-day trend. If insights ever do read reflections,
                  change computeInsights' signature first and this copy second. */}
              <Text style={styles.premiumTeaserDesc}>
                Deepen your self-awareness. Support Sakina to see the patterns in the moods you log
                — which days tend to weigh heaviest, and how these two weeks compare to the two
                before.
              </Text>

              <View style={styles.premiumTeaserFeatures}>
                <View style={styles.premiumTeaserFeatureRow}>
                  <MaterialCommunityIcons
                    name="chart-bar"
                    size={16}
                    color={Colors.accent.primary}
                  />
                  <Text style={styles.premiumTeaserFeatureText}>How often you feel each mood</Text>
                </View>
                <View style={styles.premiumTeaserFeatureRow}>
                  <MaterialCommunityIcons
                    name="lightbulb-on-outline"
                    size={16}
                    color={Colors.accent.primary}
                  />
                  {/* Was "Personalized spiritual insights & advice". computeInsights
                      finds weekday, time-of-day and after-heavy-day patterns; its
                      tips are general, not advice written for this user. */}
                  <Text style={styles.premiumTeaserFeatureText}>
                    Which days and times weigh heaviest
                  </Text>
                </View>
                <View style={styles.premiumTeaserFeatureRow}>
                  <MaterialCommunityIcons
                    name="trending-up"
                    size={16}
                    color={Colors.accent.primary}
                  />
                  <Text style={styles.premiumTeaserFeatureText}>
                    Track emotional trends over time
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.premiumTeaserBtn}
                onPress={() => {
                  HapticsService.impactAsync('MEDIUM');
                  navigation.navigate('Support');
                }}
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={[Colors.accent.primary, Colors.accent.light]}
                  style={[StyleSheet.absoluteFill, { borderRadius: BorderRadius.md }]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                />
                <MaterialCommunityIcons
                  name="lock-open-outline"
                  size={16}
                  color="#1A0F2E"
                  style={{ marginRight: 6 }}
                />
                <Text style={styles.premiumTeaserBtnText}>Upgrade to Sakina Pro</Text>
              </TouchableOpacity>
            </CardSurface>
          ) : (
            insights.length > 0 && (
              <View style={styles.summary}>
                <Text style={styles.sectionTitle} accessibilityRole="header">
                  Insights
                </Text>
                {insights.map((insight) => (
                  <View key={insight.title} accessible style={styles.insight}>
                    <Text style={styles.insightTitle}>{insight.title}</Text>
                    <Text style={styles.insightDesc}>{insight.description}</Text>
                  </View>
                ))}
              </View>
            )
          ))}
      </ScrollView>
    </View>
  );
}

// ── Styles ──────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  duaCard: { marginBottom: Spacing.xxl },
  insight: {
    gap: Spacing.xs,
  },
  todayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingLeft: Spacing.lg,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.glass.light,
  },
  sectionNote: {
    fontSize: Typography.sizes.small,
    color: Colors.text.secondary,
  },
  textButton: {
    minHeight: MIN_TOUCH,
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  textButtonLabel: {
    fontSize: Typography.sizes.small,
    color: Colors.accent.primary,
  },
  summary: {
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  todayText: {
    flex: 1,
    fontSize: Typography.sizes.body,
    color: Colors.text.primary,
  },
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: Colors.text.muted,
    fontWeight: '500',
  },

  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.xs,
    minHeight: MIN_TOUCH,
    paddingRight: Spacing.lg,
  },
  backText: {
    fontSize: 14,
    fontWeight: '500',
    color: Colors.text.primary,
  },

  // Scroll
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    gap: Spacing.xl,
  },

  // Card
  card: {
    backgroundColor: Colors.background.tertiary,
    borderRadius: BorderRadius.xl,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.glass.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 4,
  },

  // Month Selector
  monthSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  monthArrow: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: {
    fontSize: Typography.sizes.body,
    color: Colors.text.secondary,
  },

  // Legend
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: Spacing.lg,
    rowGap: Spacing.md,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  legendDot: {
    width: Spacing.sm,
    height: Spacing.sm,
    borderRadius: Spacing.xs,
  },
  legendText: {
    fontSize: Typography.sizes.small,
    color: Colors.text.secondary,
  },

  // Day Detail
  dayDetailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  dayDetailTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text.primary,
  },
  moodBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  moodBadge: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moodBadgeLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text.primary,
  },
  moodBadgeSub: {
    fontSize: 12,
    color: Colors.text.muted,
    fontWeight: '500',
  },

  // Entry
  entryItem: {
    marginBottom: 4,
  },
  entryTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  entryTime: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text.muted,
  },
  entryMoodDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  entryMoodLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  entrySource: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.accent.primary,
    marginBottom: 4,
  },
  entryArabic: {
    fontSize: 22,
    fontFamily: 'Amiri-Quran',
    color: Colors.text.primary,
    textAlign: 'right',
    lineHeight: 38,
    marginBottom: 6,
  },
  entryTranslation: {
    fontSize: 13,
    color: Colors.text.muted,
    lineHeight: 19,
    fontStyle: 'italic',
    marginBottom: 8,
  },
  reflectionBox: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: Colors.glass.light,
    borderRadius: BorderRadius.sm,
    padding: 12,
    marginTop: 4,
    borderWidth: 1,
    borderColor: 'rgba(201, 168, 76, 0.2)',
  },
  reflectionText: {
    flex: 1,
    fontSize: 13,
    color: Colors.text.secondary,
    lineHeight: 19,
    fontStyle: 'italic',
  },
  entryDivider: {
    height: 1,
    backgroundColor: Colors.glass.border,
    marginVertical: 12,
  },
  noDataText: {
    fontSize: 13,
    color: Colors.text.muted,
    textAlign: 'center',
    marginVertical: 16,
  },

  sectionTitle: {
    fontSize: Typography.sizes.h1,
    fontFamily: Typography.fonts.serif,
    color: Colors.text.primary,
  },
  insightTitle: {
    fontSize: Typography.sizes.body,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  insightDesc: {
    fontSize: Typography.sizes.small,
    lineHeight: 21,
    color: Colors.text.secondary,
  },
  mandalaWrap: {
    position: 'absolute',
    alignSelf: 'center',
    top: 16,
    zIndex: 0,
  },

  // Premium Teaser
  premiumTeaserCard: {
    backgroundColor: Colors.background.tertiary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.2)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
    gap: Spacing.lg,
  },
  premiumTeaserHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  premiumTeaserIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(212, 175, 55, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  premiumTeaserTitleWrap: {
    flex: 1,
  },
  premiumTeaserTitle: {
    fontFamily: Typography.fonts.serif,
    fontSize: Typography.sizes.body,
    fontWeight: '700',
    color: Colors.text.primary,
    letterSpacing: 0.3,
  },
  premiumTeaserSubtitle: {
    fontSize: Typography.sizes.detail - 1,
    color: Colors.accent.primary,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  premiumTeaserDesc: {
    fontSize: Typography.sizes.small - 1,
    color: Colors.text.secondary,
    lineHeight: 20,
  },
  premiumTeaserFeatures: {
    gap: Spacing.sm,
    backgroundColor: Colors.glass.light,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.glass.border,
  },
  premiumTeaserFeatureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  premiumTeaserFeatureText: {
    fontSize: Typography.sizes.small - 1,
    color: Colors.text.secondary,
  },
  premiumTeaserBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    position: 'relative',
    overflow: 'hidden',
    marginTop: Spacing.xs,
  },
  premiumTeaserBtnText: {
    fontSize: Typography.sizes.small - 1,
    color: '#1A0F2E',
    fontWeight: '700',
    letterSpacing: 1,
  },
});
