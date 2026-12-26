/**
 * PathsScreen — Sacred Journeys
 *
 * Tabs (Active | Explore | Done) partition the catalogue by state. The journey
 * under way is drawn as a corridor of arches; the rest are a quiet list.
 * Available paths (real content, in AVAILABLE_PATH_IDS): Rizq
 * Revolution, Salah Transformation, Study Journaling, Trusting the Results,
 * Prayer Leadership, Hope After Crisis, Marriage Seeker, Tawbah Intensive,
 * Death Awareness, Screen Detox, Ramadan Reset, Career Choice. All other
 * paths are stubs with no `dailySteps` yet and show a "Coming soon" locked
 * state.
 *
 * Availability, release dates and who may start each journey live in
 * src/constants/journeyAvailability.ts. A path can be *available but staged
 * behind Sakina Pro* — access: 'pro_exclusive' (Ramadan Reset, Career
 * Choice), which makes no free-tier promise. Everything else available
 * ships free. This reverses pathsService.ts's "Free-core model (spec §5)"
 * comment for the pro-exclusive paths only.
 */
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import * as Haptics from 'expo-haptics';
import { BorderRadius, Colors, Layout, Spacing, Typography } from '../theme/DesignSystem';
import { View, Text, StyleSheet, FlatList, TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SpiritualPath, UserPathProgress } from '../types';
import { PathsService } from '../services/pathsService';
import { SubscriptionService } from '../services/subscriptionService';
import { AnimatedMandala } from '../components/AnimatedMandala';
import { HeaderStars } from '../components/HeaderStars';
import { useHeaderPinned } from '../hooks/useHeaderPinned';
import { MainScreenHeader } from '../components/MainScreenHeader';
import { PressScale } from '../components/PressScale';
import { UnderlineTabs } from '../components/UnderlineTabs';
import { FeaturedJourney } from '../components/journeys/FeaturedJourney';
import { HopeJourneyCard } from '../components/journeys/HopeJourneyCard';
import { JourneyRow } from '../components/journeys/JourneyRow';
import { AVAILABLE_PATH_IDS } from '../constants/journeyAvailability';
import { compareExploreOrder, getJourneyAccess } from '../utils/journeyAccess';
import { HOPE_PATH_ID, matchesJourney, splitShelf } from '../utils/journeyShelf';
import { formatDateYMD } from '../utils/date';

type FilterTab = 'all' | 'active' | 'completed';

const ROWS_BEFORE_MORE = 3;
const MANDALA_SIZE = 280;
const MIN_TOUCH = 44;

const isUnderWay = (p: UserPathProgress) => !p.isCompleted && AVAILABLE_PATH_IDS.has(p.pathId);

/** A line under each row, but only space under the Hope card, which has its own edge. */
const RowSeparator = ({ leadingItem }: { leadingItem?: { id: string } }) => (
  <View style={leadingItem?.id === HOPE_PATH_ID ? styles.afterHope : styles.separator} />
);

// ── PathsScreen ─────────────────────────────────────────────────
export default function PathsScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const [PATHS, setPaths] = useState<SpiritualPath[]>([]);
  const [userProgressList, setUserProgressList] = useState<UserPathProgress[]>([]);
  const [isPremium, setIsPremium] = useState(() => SubscriptionService.getInstance().isPremium());
  const [lastOpenedId, setLastOpenedId] = useState<string | null>(null);
  // null until the first progress load decides the opening tab. After that only
  // the user moves it.
  const [activeFilter, setActiveFilter] = useState<FilterTab | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [searchActive, setSearchActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const headerPinned = useHeaderPinned();

  const closeSearch = () => {
    setSearchActive(false);
    setSearchQuery('');
  };

  useEffect(() => {
    setPaths(PathsService.getInstance().getAllPaths());
  }, []);

  // Progress changes whenever the user starts or completes a day on
  // PathDetail/PathStep, but this screen lives inside the tab navigator and
  // never unmounts — so it must reload on every focus, not just on mount,
  // or the Active/Completed tabs go stale until the app fully reloads.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      const svc = PathsService.getInstance();
      Promise.all([svc.getAllProgress(), svc.getLastOpenedPath()])
        .catch((): [UserPathProgress[], null] => [[], null])
        .then(([progress, lastOpened]) => {
          if (!active) return;
          setUserProgressList(progress);
          setLastOpenedId(lastOpened);
          setActiveFilter((tab) => tab ?? (progress.some(isUnderWay) ? 'active' : 'all'));
        });
      return () => {
        active = false;
      };
    }, []),
  );

  // Subscription state can change while this screen is backgrounded (e.g. the
  // user purchases Pro on the Support screen and comes back) — re-read on
  // every focus, same pattern as MoodHistoryCalendarScreen.
  useFocusEffect(
    useCallback(() => {
      setIsPremium(SubscriptionService.getInstance().isPremium());
    }, []),
  );

  // Lock state, label and paywall routing all come from one pure rule,
  // src/utils/journeyAccess.ts, so the tap handler and the card's visual
  // state cannot disagree. It keeps the grandfather clause: anyone with
  // progress on a journey keeps it, whatever their tier now — a journey can
  // be open to everyone before it is gated (path_trusting_the_results was, in
  // July), and a started or finished journey must never be re-hidden behind
  // a paywall. `today` is read per call: a screen left open across midnight
  // picks up the new day on its next focus/progress reload.
  const accessFor = useCallback(
    (pathId: string) =>
      getJourneyAccess(pathId, {
        isPremium,
        hasProgress: userProgressList.some((p) => p.pathId === pathId),
        today: formatDateYMD(),
      }),
    [isPremium, userProgressList],
  );

  const onPathSelected = (pathId: string) => {
    const access = accessFor(pathId);
    if (!access.locked) {
      navigation.navigate('PathDetail', { pathId });
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // A contentless stub has no upgrade to offer; only a Pro gate routes on.
    if (access.routeToPaywall) navigation.navigate('Support');
  };

  // ── Filter logic ────────────────────────────────────────────
  // The three tabs PARTITION the catalogue rather than overlapping: a journey
  // lives in exactly one of them and moves between them as its state changes.
  // "Explore" is therefore the not-yet-started shelf (new arrivals plus anything
  // never begun, including locked previews) — starting a journey moves it to
  // Active, finishing it moves it to Done. Before this, every journey appeared
  // under All regardless of state, so the tab a user browsed for something new
  // was mostly things they were already doing.
  const tabFilteredPaths = useMemo(() => {
    if (activeFilter === null) return [];
    if (activeFilter === 'all') {
      const unstarted = PATHS.filter(
        (path) => !userProgressList.some((p) => p.pathId === path.id),
      );
      // Newest first; contentless stubs after (compareExploreOrder). Ordering
      // on release dates rather than declaration order because staticPaths.ts
      // is not chronological — path_hope_after_crisis sits tenth in the file
      // but shipped later than most, and path_trusting_the_results sits last
      // but shipped in July. Locked journeys keep their date position: a new
      // early-access journey must surface at the top for free users too.
      const order = new Map(PATHS.map((p, i) => [p.id, i]));
      return unstarted.sort((a, b) =>
        compareExploreOrder(a.id, b.id, (id) => order.get(id) ?? 0),
      );
    }
    if (activeFilter === 'active') {
      // Newest started first, so folding hides the oldest, not an arbitrary few.
      const startedAt = (id: string) => userProgressList.find((p) => p.pathId === id)?.startDate ?? 0;
      return PATHS.filter((path) => {
        if (!AVAILABLE_PATH_IDS.has(path.id)) return false;
        const prog = userProgressList.find((p) => p.pathId === path.id);
        return prog && !prog.isCompleted;
      }).sort((a, b) => startedAt(b.id) - startedAt(a.id));
    }
    return PATHS.filter((path) => {
      if (!AVAILABLE_PATH_IDS.has(path.id)) return false;
      const prog = userProgressList.find((p) => p.pathId === path.id);
      return prog?.isCompleted;
    });
  }, [PATHS, userProgressList, activeFilter]);

  // Search covers every journey, whichever tab is open: the screen opens on
  // Active for anyone with a journey under way, and most searches are for
  // something not started. Journeys with progress come first.
  const filteredPaths = useMemo(() => {
    if (!searchQuery.trim()) return tabFilteredPaths;
    const order = new Map(PATHS.map((p, i) => [p.id, i]));
    const rank = (id: string) => (userProgressList.some((p) => p.pathId === id) ? 0 : 1);
    return PATHS.filter((path) => matchesJourney(path, searchQuery)).sort(
      (a, b) =>
        rank(a.id) - rank(b.id) || compareExploreOrder(a.id, b.id, (id) => order.get(id) ?? 0),
    );
  }, [PATHS, userProgressList, tabFilteredPaths, searchQuery]);

  const filterCounts = useMemo(() => ({
    // Counts must match what each tab actually renders — with the tabs now
    // partitioning the catalogue, "All" is the unstarted shelf, not the total.
    all: PATHS.filter((path) => !userProgressList.some((p) => p.pathId === path.id)).length,
    active: PATHS.filter((path) => {
      if (!AVAILABLE_PATH_IDS.has(path.id)) return false;
      const prog = userProgressList.find((p) => p.pathId === path.id);
      return prog && !prog.isCompleted;
    }).length,
    completed: PATHS.filter((path) => {
      if (!AVAILABLE_PATH_IDS.has(path.id)) return false;
      const prog = userProgressList.find((p) => p.pathId === path.id);
      return prog?.isCompleted;
    }).length,
  }), [PATHS, userProgressList]);

  const searching = searchQuery.trim().length > 0;
  const { featured, rows, hope } = useMemo(
    () =>
      splitShelf(filteredPaths, userProgressList, {
        feature: activeFilter === 'active' && !searching,
        lastOpenedId,
      }),
    [filteredPaths, userProgressList, activeFilter, searching, lastOpenedId],
  );
  const progressFor = (id: string) => userProgressList.find((p) => p.pathId === id);
  const featuredProgress = featured ? progressFor(featured.id) : undefined;

  // Only Active folds: it opens on one journey, and the rest are a glance away.
  const folded = activeFilter === 'active' && !searching && !showAll && rows.length > ROWS_BEFORE_MORE;
  // Elsewhere the card sits under the list. Browsing or searching, that would
  // bury it below journeys that do not exist yet.
  const hopeInList = !!hope && (searching || activeFilter === 'all');
  let visibleRows = folded ? rows.slice(0, ROWS_BEFORE_MORE) : rows;
  if (hope && hopeInList) {
    const firstStub = rows.findIndex((p) => !AVAILABLE_PATH_IDS.has(p.id));
    const at = searching ? 0 : firstStub === -1 ? rows.length : firstStub;
    visibleRows = [...rows.slice(0, at), hope, ...rows.slice(at)];
  }

  const header = (
    <View
      style={[
        styles.header,
        { paddingTop: insets.top + Spacing.lg },
        !headerPinned && styles.headerInList,
      ]}
    >
      <MainScreenHeader
        eyebrow="GUIDED PROGRAMS"
        title="Sacred Journeys"
        right={
          searchActive ? null : (
            <PressScale
              onPress={() => setSearchActive(true)}
              style={styles.iconButton}
              accessibilityRole="button"
              accessibilityLabel="Search journeys"
            >
              <MaterialCommunityIcons name="magnify" size={24} color={Colors.text.secondary} />
            </PressScale>
          )
        }
      />
      {/* Search covers every tab, so the tabs step aside for it. */}
      {searchActive ? (
        <View style={styles.searchRow}>
          <MaterialCommunityIcons name="magnify" size={18} color={Colors.text.secondary} />
          <TextInput
            autoFocus
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search journeys"
            placeholderTextColor={Colors.text.muted}
            style={styles.searchInput}
            returnKeyType="search"
          />
          <PressScale
            onPress={closeSearch}
            style={styles.iconButton}
            accessibilityRole="button"
            accessibilityLabel="Close search"
          >
            <MaterialCommunityIcons name="close" size={20} color={Colors.text.secondary} />
          </PressScale>
        </View>
      ) : (
        <UnderlineTabs
          tabs={[
            { key: 'active', label: 'Active', count: filterCounts.active },
            { key: 'all', label: 'Explore', count: filterCounts.all },
            { key: 'completed', label: 'Done', count: filterCounts.completed },
          ]}
          active={activeFilter as FilterTab}
          onChange={setActiveFilter}
        />
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <LinearGradient colors={Colors.celestialWash} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
      <HeaderStars />
      <View style={styles.mandalaWrap} pointerEvents="none">
        <AnimatedMandala size={MANDALA_SIZE} color={Colors.accent.primary} opacity={0.12} />
      </View>

      {headerPinned && header}

      <FlatList
        style={styles.list}
        data={visibleRows}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={5}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Layout.tabBarClearance }]}
        ItemSeparatorComponent={RowSeparator}
        ListHeaderComponent={
          <>
            {!headerPinned && header}
            {featured && featuredProgress && (
              <View style={styles.featured}>
                <FeaturedJourney
                  path={featured}
                  progress={featuredProgress}
                  onOpen={() => onPathSelected(featured.id)}
                />
              </View>
            )}
          </>
        }
        ListFooterComponent={
          <>
            {folded && (
              <PressScale onPress={() => setShowAll(true)} style={styles.more} accessibilityRole="button">
                <Text style={styles.moreText}>Show {rows.length - ROWS_BEFORE_MORE} more</Text>
              </PressScale>
            )}
            {hope && !hopeInList && <HopeJourneyCard title={hope.title} onOpen={() => onPathSelected(hope.id)} />}
          </>
        }
        ListEmptyComponent={
          activeFilter === null || featured || hope ? null : (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons
                name={activeFilter === 'completed' ? 'check-circle-outline' : 'compass-outline'}
                size={44}
                color={`${Colors.accent.primary}40`}
              />
              <Text style={styles.emptyTitle}>
                {searchQuery.trim()
                  ? 'No matches'
                  : activeFilter === 'active'
                    ? 'No active journeys'
                    : activeFilter === 'completed'
                      ? 'None finished yet'
                      : "You've started them all"}
              </Text>
              <Text style={styles.emptySub}>
                {searchQuery.trim()
                  ? 'Try a different search term.'
                  : activeFilter === 'active'
                    ? 'Begin a journey to see it here.'
                    : activeFilter === 'completed'
                      ? 'Finish a journey to see it here.'
                      : 'Every journey is under Active or Done. New ones will appear here.'}
              </Text>
            </View>
          )
        }
        renderItem={({ item }) => {
          if (item === hope) {
            return <HopeJourneyCard title={item.title} onOpen={() => onPathSelected(item.id)} />;
          }
          const access = accessFor(item.id);
          return (
            <JourneyRow
              path={item}
              isLocked={access.locked}
              statusLabel={access.label}
              proLocked={access.routeToPaywall}
              userProgress={progressFor(item.id)}
              onPress={() => onPathSelected(item.id)}
            />
          );
        }}
      />
    </View>
  );
}

// ── Styles ──────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background.primary },
  mandalaWrap: { position: 'absolute', top: -Spacing.xl, alignSelf: 'center' },
  header: { paddingHorizontal: Spacing.xl, gap: Spacing.sm },
  iconButton: {
    minWidth: MIN_TOUCH,
    minHeight: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingLeft: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.glass.medium,
  },
  searchInput: {
    flex: 1,
    minHeight: MIN_TOUCH,
    fontSize: Typography.sizes.body,
    color: Colors.text.primary,
  },
  // The list already has the side padding.
  headerInList: { paddingHorizontal: 0, paddingBottom: Spacing.lg },
  list: { flex: 1 },
  content: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.lg },
  featured: { marginBottom: Spacing.lg },
  afterHope: { height: Spacing.xl },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: Colors.glass.heavy },
  more: { minHeight: MIN_TOUCH, justifyContent: 'center', alignSelf: 'flex-start' },
  moreText: { fontSize: Typography.sizes.body, color: Colors.accent.primary },
  emptyState: { alignItems: 'center', paddingTop: Spacing.xxxl, gap: Spacing.md },
  emptyTitle: {
    fontSize: Typography.sizes.h2,
    fontFamily: Typography.fonts.serif,
    color: Colors.text.primary,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: Typography.sizes.small,
    lineHeight: 22,
    color: Colors.text.secondary,
    textAlign: 'center',
  },
});
