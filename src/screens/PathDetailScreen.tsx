import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRoute, useNavigation, useFocusEffect } from '@react-navigation/native';
import { BorderRadius, Colors, Typography, Spacing } from '../theme/DesignSystem';

import { UserPathProgress, PathStep } from '../types';
import { PathsService } from '../services/pathsService';
import { WidgetService } from '../services/widget/widgetService';
import { LeaderChoiceSheet } from '../components/LeaderChoiceSheet';
import { LeaderChoice } from '../utils/leaderChoice';
import { logServiceError } from '../services/errorLoggingService';
import { useAppContext } from '../context/AppContext';

import { MaterialCommunityIcons } from '@expo/vector-icons';
import { getPathVisual } from '../constants/pathVisuals';
import { DayPath } from '../components/journeys/DayPath';
import { HelplineLink } from '../components/HelplineLink';
import { JourneyCorridor } from '../components/JourneyCorridor';
import { PressScale } from '../components/PressScale';
import { HOPE_PATH_ID, journeyProgressLine } from '../utils/journeyShelf';
import { journeyTones } from '../utils/journeyTones';

export const PathDetailScreen: React.FC = () => {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const pathsService = PathsService.getInstance();
  const { rotationEngine } = useAppContext();

  const { pathId } = route.params;
  const path = pathsService.getPathById(pathId);
  const [userProgress, setUserProgress] = useState<UserPathProgress | undefined>();
  const [leaderChoice, setLeaderChoiceState] = useState<LeaderChoice | null>(null);
  const [pendingStep, setPendingStep] = useState<PathStep | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  // Reload on every focus (not just mount) so the corridor and Continue label
  // refresh when the user returns from completing a lesson in PathStepScreen.
  // (Previously this only ran on mount, so completing the immersive flow left the
  // progress here stale — the bug where only inline "mark complete" updated it.)
  useFocusEffect(
    useCallback(() => {
      let active = true;
      pathsService.loadProgress(pathId).then((progress) => {
        if (active) {
          setUserProgress(progress || undefined);
          setLeaderChoiceState(pathsService.getLeaderChoice(pathId));
        }
      });
      return () => {
        active = false;
      };
    }, [pathId]),
  );

  // A Home Screen widget tap (`openToday`) opens today's day once the progress
  // has loaded, through the same openDay a tap on the day uses — so the
  // leader-choice sheet and the error alert behave exactly as they do here.
  // The param is cleared so returning to this screen does not open it again.
  const openTodayRequested = route.params?.openToday === true;
  const openedTodayRef = useRef(false);
  const openDayRef = useRef<((step: PathStep) => Promise<void>) | null>(null);
  useEffect(() => {
    // The Hope journey stops here, where talking to a person comes first.
    if (pathId === HOPE_PATH_ID) return;
    if (!openTodayRequested || openedTodayRef.current || !path || !userProgress || !openDayRef.current) return;
    const today = path.dailySteps.find((s) => s.day === Math.min(userProgress.currentDay, path.duration));
    if (!today) return;
    openedTodayRef.current = true;
    navigation.setParams({ openToday: undefined });
    void openDayRef.current(today);
  }, [openTodayRequested, userProgress]);

  if (!path) return null;

  const visual = getPathVisual(path.id);
  const tones = journeyTones(visual.color);
  const totalDays = path.duration;
  const completedDays = userProgress?.completedDays ?? [];
  const currentDay = userProgress?.currentDay ?? 1;
  const finished = userProgress?.isCompleted === true;
  // Someone in this journey is never counted, ranked or hurried.
  const isHope = path.id === HOPE_PATH_ID;

  const nextStep = path.dailySteps.find((s) => s.day === Math.min(currentDay, totalDays));
  const action = completedDays.length === 0 ? 'Begin' : completedDays.length >= totalDays && !isHope ? 'Finish' : 'Continue';

  const tellUnavailable = (step: PathStep) =>
    Alert.alert(
      'A Moment of Patience',
      "This day's guidance couldn't be loaded. Please check your connection and try again, in shaa Allah.",
      [
        { text: 'Not Now', style: 'cancel' },
        { text: 'Try Again', onPress: () => openDay(step) },
      ],
    );

  /**
   * Open a specific day's immersive lesson. Seeds fresh progress on first start
   * so tapping "Begin · Day 1" works before a journey has any saved progress.
   * Completion itself is owned by PathStepScreen; we just refresh on return via
   * the focus effect above.
   */
  const openDay = async (step: (typeof path.dailySteps)[0]) => {
    if (path.leaderChoice && !pathsService.getLeaderChoice(path.id)) {
      setPendingStep(step);
      setSheetOpen(true);
      return;
    }
    let progress = userProgress ?? null;
    if (!progress) {
      // Tapped before the page finished loading, or after it failed to: look
      // again, because starting afresh would overwrite the days already done.
      try {
        progress = await pathsService.readProgress(path.id);
      } catch {
        tellUnavailable(step);
        return;
      }
      if (progress) {
        const { currentDay: savedDay } = progress;
        setUserProgress(progress);
        step = path.dailySteps.find((s) => s.day === Math.min(savedDay, totalDays)) ?? step;
      }
    }
    if (!progress) {
      progress = {
        pathId: path.id,
        currentDay: 1,
        startDate: Date.now(),
        completedDays: [],
        isCompleted: false,
      };
      await pathsService.saveProgress(progress);
      setUserProgress(progress);
    }

    // Mark this as the journey the user is actually working through, so Home's
    // Sacred Journey card follows their activity instead of whichever journey
    // happened to be started most recently. Awaited before navigating so the
    // card is already correct if they immediately back out to Home.
    await pathsService.setLastOpenedPath(path.id);
    // The Home Screen widget follows the Journey the user is working through.
    void WidgetService.getInstance().refresh();

    const [experience, hadithContent] = await Promise.all([
      rotationEngine.getGuidanceForStep(step.contentId, step.angleId),
      step.hadithContentId
        ? rotationEngine.getHadithContent(step.hadithContentId)
        : Promise.resolve(null),
    ]);
    if (!experience) {
      // Near-unreachable now that all path angles ship in the local seed,
      // but keep a warm, recoverable message for the network-only edge.
      tellUnavailable(step);
      return;
    }

    // Guard against the user having backed out or switched tabs while the
    // guidance/hadith fetch above was in flight — without this, a slow fetch
    // force-navigates into PathStep on top of whatever screen they're on now.
    if (!navigation.isFocused()) return;

    navigation.navigate('PathStep', {
      path: pathsService.getPathById(path.id) ?? path,
      step,
      userProgress: progress,
      guidanceExperience: experience,
      accentColor: visual.color,
      hadithContent: hadithContent ?? undefined,
    });
  };
  openDayRef.current = openDay;

  const chooseLeader = async (choice: LeaderChoice) => {
    try {
      await pathsService.setLeaderChoice(path.id, choice);
    } catch (error) {
      // Write failed: keep the sheet open and the old state so a retry is a plain tap.
      // Never log an angle id (the choice itself stays on-device).
      logServiceError('PathDetailScreen', 'setLeaderChoice', error instanceof Error ? error : new Error(String(error)));
      return;
    }
    setLeaderChoiceState(choice);
    setSheetOpen(false);
    const resolved = pendingStep
      ? pathsService.getPathById(path.id)?.dailySteps.find((s) => s.day === pendingStep.day)
      : undefined;
    setPendingStep(null);
    if (resolved) openDay(resolved);
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={Colors.celestialWash}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />

      <View style={[styles.header, { paddingTop: insets.top + Spacing.sm }]}>
        <PressScale
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={24} color={Colors.text.primary} />
        </PressScale>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.xxxl }}
      >
        {!isHope && (
          // Fades itself: a painted strip would show its edge against the sky's own gradient.
          <JourneyCorridor total={totalDays} done={completedDays.length} color={visual.color} fade />
        )}

        <View style={styles.intro}>
          <View style={styles.titleRow}>
            <MaterialCommunityIcons name={visual.icon} size={28} color={tones.accent} />
            <Text style={styles.title} accessibilityRole="header">{path.title}</Text>
          </View>
          <Text style={styles.subtitle}>{path.target || path.theme}</Text>
          {isHope ? (
            <Text style={styles.gentle}>For when life feels too heavy. Go at any pace.</Text>
          ) : (
            <Text style={[styles.progress, { color: tones.accent }]}>
              {journeyProgressLine(completedDays.length, totalDays, finished)}
            </Text>
          )}
          {path.leaderChoice && leaderChoice && (
            <PressScale
              onPress={() => setSheetOpen(true)}
              style={styles.leader}
              accessibilityRole="button"
              accessibilityLabel="Change who is leading"
            >
              <Text style={styles.leaderLine}>
                Leading: {leaderChoice === 'woman' ? 'A woman' : 'A man'} · Change
              </Text>
            </PressScale>
          )}
          {isHope && <HelplineLink centred />}
        </View>

        {finished ? (
          <View style={styles.finished}>
            <Text style={styles.finishedText}>
              {isHope
                ? 'All of it stays open to you. Come back whenever you need.'
                : 'Every arch is open to you now. Come back to any day you need.'}
            </Text>
            {!isHope && (
              <PressScale
                onPress={() => navigation.navigate('Main', { screen: 'Journeys' })}
                style={[styles.button, { backgroundColor: tones.accent }]}
                accessibilityRole="button"
              >
                <Text style={[styles.buttonText, { color: tones.ink }]}>Find another journey</Text>
              </PressScale>
            )}
          </View>
        ) : nextStep ? (
          <View style={[styles.next, { borderColor: `${Colors.accent.light}6B` }]}>
            <LinearGradient
              colors={[`${Colors.accent.light}22`, tones.box]}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            {!isHope && <Text style={styles.nextDay}>Day {nextStep.day}</Text>}
            <Text style={styles.nextTitle}>{nextStep.title}</Text>
            {nextStep.focus ? <Text style={styles.nextFocus}>{nextStep.focus}</Text> : null}
            <PressScale
              onPress={() => openDay(nextStep)}
              style={[styles.button, { backgroundColor: tones.accent }]}
              accessibilityRole="button"
              accessibilityLabel={isHope ? `${action}, ${nextStep.title}` : `${action} day ${nextStep.day}, ${nextStep.title}`}
            >
              <Text style={[styles.buttonText, { color: tones.ink }]}>{action}</Text>
            </PressScale>
          </View>
        ) : null}

        <View style={styles.days}>
          <DayPath
            steps={path.dailySteps}
            completedDays={completedDays}
            currentDay={currentDay}
            finished={finished}
            showProgress={!isHope}
            color={visual.color}
            phases={path.phases}
            onOpen={openDay}
          />
        </View>
      </ScrollView>
      <LeaderChoiceSheet
        visible={sheetOpen}
        current={leaderChoice}
        onChoose={chooseLeader}
        onClose={() => { setSheetOpen(false); setPendingStep(null); }}
      />
    </View>
  );
};

const MIN_TOUCH = 44;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background.primary },
  header: { paddingHorizontal: Spacing.lg },
  backButton: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  intro: { alignItems: 'center', paddingHorizontal: Spacing.xl, gap: Spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  title: {
    flexShrink: 1,
    fontSize: Typography.sizes.hero,
    fontFamily: Typography.fonts.serif,
    color: Colors.text.primary,
  },
  subtitle: { fontSize: Typography.sizes.body, color: Colors.text.secondary, textAlign: 'center' },
  gentle: { fontSize: Typography.sizes.body, lineHeight: 24, color: Colors.text.primary, textAlign: 'center' },
  progress: { fontSize: Typography.sizes.body },
  leader: { minHeight: MIN_TOUCH, justifyContent: 'center' },
  leaderLine: { fontSize: Typography.sizes.small, color: Colors.text.secondary, textAlign: 'center' },

  finished: { alignItems: 'center', margin: Spacing.xl, gap: Spacing.xl },
  finishedText: {
    fontSize: Typography.sizes.h2,
    lineHeight: 30,
    fontFamily: Typography.fonts.serif,
    color: Colors.text.primary,
    textAlign: 'center',
  },
  next: {
    margin: Spacing.xl,
    padding: Spacing.xl,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    overflow: 'hidden',
    gap: Spacing.sm,
  },
  nextDay: { fontSize: Typography.sizes.small, color: Colors.accent.light },
  nextTitle: {
    fontSize: Typography.sizes.h2,
    lineHeight: 28,
    fontFamily: Typography.fonts.serif,
    color: Colors.text.primary,
  },
  nextFocus: { fontSize: Typography.sizes.body, lineHeight: 24, color: Colors.text.secondary },
  button: {
    minHeight: 48,
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { textAlign: 'center', fontSize: Typography.sizes.body, fontWeight: '700' },
  days: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.sm },
});
