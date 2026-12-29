import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  AccessibilityInfo,
  StyleSheet,
  View,
  Text,
  ActivityIndicator,
  StatusBar,
  Animated,
  ImageSourcePropType,
} from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { HapticsService } from '../services/hapticsService';
import ImmersiveBackground, { VERSE_SCREEN_PHOTO_OPACITY } from '../components/ImmersiveBackground';
import { GoldenMotes } from '../components/GoldenMotes';
import GuidanceHeader from '../components/GuidanceHeader';
import VerseLayer from '../components/VerseLayer';
import ContextLayer from '../components/ContextLayer';
import StoryLayer from '../components/StoryLayer';
import ShareSheet from '../components/ShareSheet';
import DisplayPreferencesModal from '../components/DisplayPreferencesModal';
import BackgroundThemePicker from '../components/BackgroundThemePicker';
import { backgroundThemeService } from '../services/backgroundThemeService';
import { portraitSource } from '../utils/portraitSource';
import LayerContainer from '../components/LayerContainer';
import LayerPager from '../components/LayerPager';
import RestingPoint from '../components/RestingPoint';
import { MoodDuaLayer } from '../components/duas/MoodDuaLayer';
import { CrisisResourceLine } from '../components/CrisisResourceLine';
import { useSwipeGesture } from '../hooks/useSwipeGesture';
import SwipeNextOverlay from '../components/SwipeNextOverlay';
import { useGuidanceLogic } from '../hooks/useGuidanceLogic';
import { Colors, Spacing, Typography, MoodColors } from '../theme/DesignSystem';
import { DUAS_ENABLED } from '../constants/features';
import { extractVerseKey } from '../utils';
import { logServiceError } from '../services/errorLoggingService';
import { maybeAskForReviewAfterReflection } from '../services/reviewPromptService';
import { REVIEW_ASK_DELAY_MS } from '../constants';

import { useRoute, useNavigation, useFocusEffect } from '@react-navigation/native';
import { useAppContext } from '../context/AppContext';
import { SubscriptionService } from '../services/subscriptionService';
import { FreemiumService } from '../services/freemiumService';
import { setCachedGuidance } from '../services/windowGuidanceCache';
import { fetchWindowGuidance } from '../services/guidanceWindowFetch';
import PrayerTimesService, { formatPrayerTime } from '../services/prayerTimesService';
import { getUserLocation } from '../services/locationStorage';
import { LiveActivityService } from '../services/liveActivity/liveActivityService';
import { WidgetService } from '../services/widget/widgetService';

type LayerType = 'verse' | 'context' | 'story' | 'dua';
const PAGE_NAMES: Record<LayerType, string> = {
  verse: 'Verse',
  context: 'Context',
  story: 'Story',
  dua: 'Dua',
};

const GuidanceScreen: React.FC = () => {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { rotationEngine, timeFormat } = useAppContext();
  const [isPremium, setIsPremium] = useState(() => SubscriptionService.getInstance().isPremium());
  useFocusEffect(useCallback(() => {
    setIsPremium(SubscriptionService.getInstance().isPremium());
  }, []));
  const freemium = FreemiumService.getInstance();

  const { experience, mood, islamicTerm, kahfQueue, startLayer, reading } = route.params;
  const hasKahfQueue = !!(kahfQueue && kahfQueue.length > 0);

  // Returns whether a new experience was actually delivered, so the caller
  // (useGuidanceLogic.requestNext) only spends a refresh on success — a
  // failed fetch used to consume the allowance and silently do nothing.
  const onNext = async (): Promise<boolean> => {
    try {
      const nextExp = await rotationEngine.getGuidance(mood, { record: !reading, remember: !!reading });
      if (nextExp) {
        navigation.setParams({ experience: nextExp });
        // Keep the window cache pointing at the latest delivered verse so a
        // Home re-tap re-enters here, not the window's first verse.
        const windowKey = freemium.getSessionInfo()?.windowKey;
        if (windowKey && !isPremium) {
          setCachedGuidance(windowKey, mood, nextExp, reading ? 'reading' : 'checkIn').catch(() => {});
        }
        return true;
      }
    } catch (error) {
      logServiceError(
        'GuidanceScreen',
        'handleNext',
        error instanceof Error ? error : new Error(String(error)),
      );
    }
    HapticsService.notificationAsync('WARNING');
    return false;
  };

  const onSaveReflection = async (reflection: string): Promise<boolean> => {
    try {
      await rotationEngine.saveReflection(
        experience.content.id,
        experience.angle.id,
        mood,
        reflection,
      );
      // A reflection the user chose to write and save is the mood flow's
      // earned moment, so it is where this flow asks for a rating. Deferred
      // and never awaited: the save has already succeeded, and neither the
      // history read nor the ask may hold up or fail it.
      setTimeout(() => {
        void import('../services/moodHistoryService')
          .then(({ moodHistoryService }) => moodHistoryService.getStats())
          .then((stats) => maybeAskForReviewAfterReflection(stats.totalDaysTracked))
          .catch(() => undefined);
      }, REVIEW_ASK_DELAY_MS);
      return true;
    } catch (error) {
      logServiceError(
        'GuidanceScreen',
        'handleSaveReflection',
        error instanceof Error ? error : new Error(String(error)),
      );
      return false;
    }
  };

  const onBack = () => navigation.goBack();

  const [isPrefsModalVisible, setIsPrefsModalVisible] = useState(false);
  const [isThemePickerVisible, setIsThemePickerVisible] = useState(false);
  const [selectedThemeId, setSelectedThemeId] = useState<string | null>(null);
  const [selectedThemeSource, setSelectedThemeSource] = useState<ImageSourcePropType | null>(null);
  const [selectedThemeName, setSelectedThemeName] = useState<string | null>(null);

  const refreshSelectedTheme = React.useCallback(async () => {
    if (!isPremium) return;
    const t = await backgroundThemeService.getSelectedTheme();
    setSelectedThemeId(t?.id ?? null);
    setSelectedThemeSource(t ? portraitSource(t) : null);
    setSelectedThemeName(t?.name ?? null);
  }, [isPremium]);

  useEffect(() => {
    refreshSelectedTheme();
  }, [refreshSelectedTheme]);

  // Hand the shown verse to the Live Activity card (a mood-picked verse
  // replaces the daily one until that day ends). Fire-and-forget: the service
  // never throws and itself ignores non-Quran content, non-Pro users and a
  // switched-off card. Keyed on the content id so a re-render with the same
  // verse (e.g. setParams after saving) does not write again.
  //
  // Mood check-ins only (the spec's "latest mood check-in"): nothing a reading
  // shows reaches the card, Friday's Surah Al-Kahf included.
  const isMoodCheckIn = !reading;
  const shownContent = experience?.content;
  useEffect(() => {
    if (isMoodCheckIn && shownContent) LiveActivityService.getInstance().onVerseShown(shownContent);
    // The Home Screen widget keeps the whole experience (on the device only),
    // so its evening question and a tap can bring back this same guidance.
    if (isMoodCheckIn && shownContent && experience) WidgetService.getInstance().onCheckIn(experience, mood);
  }, [shownContent?.id, isMoodCheckIn]);

  // Safety net: this screen is meant to always receive `experience` from its
  // caller (Home and MoodSelection both prefetch before navigating). If it
  // ever doesn't — a failed prefetch, or a future caller that forgets to —
  // fetch it here instead of leaving the loading spinner below spinning
  // forever with nothing to resolve it.
  useEffect(() => {
    if (experience) return;
    let cancelled = false;
    (async () => {
      try {
        const exp = await fetchWindowGuidance(rotationEngine, mood, { as: reading ? 'reading' : 'checkIn' });
        if (!cancelled && exp) {
          navigation.setParams({ experience: exp, islamicTerm: islamicTerm ?? mood });
        }
      } catch (error) {
        logServiceError(
          'GuidanceScreen',
          'fallbackFetch',
          error instanceof Error ? error : new Error(String(error)),
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [experience, mood, islamicTerm, reading, rotationEngine, navigation]);

  const scrollY = useRef(new Animated.Value(0)).current;
  const [currentLayer, setCurrentLayer] = useState(0);

  // Ref so the swipe gesture (created once) can read the latest layer index
  const currentLayerRef = useRef(currentLayer);
  useEffect(() => {
    currentLayerRef.current = currentLayer;
  }, [currentLayer]);

  // Ref to the hook's gated advance fn, kept fresh so the once-created
  // swipe gesture always calls the current closure (mirrors currentLayerRef).
  const requestNextRef = useRef<() => void>(() => {});

  // Tracks focus on the Context layer's reflection TextInput so the swipe-
  // to-next-verse gesture can be suppressed while the user is actively
  // editing — a word-selection drag inside the input is horizontal enough to
  // satisfy the swipe threshold below, which would otherwise silently
  // discard an unsaved reflection.
  //
  // A ref, not useState: toggling this used to be React state, which
  // re-rendered the whole screen (ImmersiveBackground, GoldenMotes, etc.) on
  // every focus/blur. On Android that re-render landed at the exact moment
  // the OS was showing the soft keyboard for the newly-focused TextInput and
  // reliably swallowed it — tapping the reflection input focused it (cursor
  // visible) but no keyboard ever appeared. useSwipeGesture's gesture reads
  // this ref directly instead, so flipping it costs zero renders.
  const isReflectionInputFocusedRef = useRef(false);

  // Swipe left → next verse.
  // Uses a horizontal-dominant threshold so it never conflicts with
  // LayerContainer's vertical-swipe gesture or the ScrollView inside VerseLayer.
  const { gesture: swipeGesture, swipeAnim: swipeOverlayAnim } = useSwipeGesture({
    onNext: () => {
      requestNextRef.current();
    },
    threshold: 50,
    disabledRef: isReflectionInputFocusedRef,
  });

  // Reset to verse layer whenever a new experience loads — except once, when a
  // Home Screen widget tap asked for the reflection (`startLayer: 'context'`).
  // The context layer, when there is one, always sits right after the verse.
  // The param is cleared so "next verse" starts on the verse again.
  useEffect(() => {
    const wantsContext =
      startLayer === 'context' && !!(experience?.content?.whyThis || experience?.angle?.angle);
    setCurrentLayer(wantsContext ? 1 : 0);
    scrollY.setValue(0);
    if (startLayer) navigation.setParams({ startLayer: undefined });
  }, [experience?.content?.id]);

  const hasContext = !!(experience?.content?.whyThis || experience?.angle?.angle);
  const hasStory = !!experience?.content?.story;
  const hasDua = DUAS_ENABLED && isMoodCheckIn && !kahfQueue;
  const LAYER_TYPES: LayerType[] = [
    'verse',
    ...(hasContext ? (['context'] as const) : []),
    ...(hasStory ? (['story'] as const) : []),
    ...(hasDua ? (['dua'] as const) : []),
  ];

  // Layers are addressed by computed index, never a literal. Story is appended
  // rather than inserted so an absent context cannot shift it, and so adding a
  // fourth layer later cannot silently retarget the reflection-focus guard
  // below — whose failure mode, per its own comment, is swipe-to-next-verse
  // dying with no visible cause.
  //
  // This block sits ABOVE that effect deliberately: contextIndex appears in
  // its dependency array, which is evaluated during render, so declaring it
  // afterwards would be a temporal-dead-zone ReferenceError rather than a
  // stale-closure bug.
  const contextIndex = LAYER_TYPES.indexOf('context');
  const storyIndex = LAYER_TYPES.indexOf('story');
  const onDuaPage = LAYER_TYPES[currentLayer] === 'dua';
  const pageNames = LAYER_TYPES.map((type) => PAGE_NAMES[type]);

  const totalLayers = LAYER_TYPES.length;

  /** Someone moved between pages. Opening the screen and "next verse" do not come through here. */
  const goToLayer = (index: number) => {
    scrollY.setValue(0);
    setCurrentLayer(index);
    if (index !== currentLayer && pageNames[index]) {
      // The button under VoiceOver's focus changes its label now too; queued, both are heard.
      AccessibilityInfo.announceForAccessibilityWithOptions(pageNames[index], { queue: true });
    }
  };

  // Belt-and-suspenders reset: React Native doesn't reliably fire a focused
  // TextInput's onBlur when it unmounts (e.g. advancing past the Context
  // layer while the reflection input is still focused), so relying on
  // ContextLayer's onBlur alone can leave the focus ref stuck true and
  // silently kill swipe-to-next-verse. Clearing it whenever the context
  // layer isn't active covers every exit path, not just a clean blur.
  useEffect(() => {
    if (currentLayer !== contextIndex) isReflectionInputFocusedRef.current = false;
  }, [currentLayer, contextIndex]);

  const {
    savedStates,
    reflectionText,
    setReflectionText,
    reflectionStatus,
    saveReflection,
    isShareSheetVisible,
    setIsShareSheetVisible,
    shareContent,
    handleSave,
    handleShare,
    preferences,
    updatePreference,
    requestNext,
    isResting,
    isWindowExhausted,
    dismissResting,
    remainingRefreshes,
  } = useGuidanceLogic(experience, mood, onNext, onSaveReflection, totalLayers);

  // Hide "→ next verse" only after the resting point has been seen and dismissed.
  // Before that point, even a spent window should show the button so pressing it
  // triggers the resting point modal rather than silently doing nothing.
  // Friday's Kahf queue always gets to advance — it isn't part of the
  // mood-refresh economy, so it ignores the freemium window state entirely.
  const canAdvance = hasKahfQueue || isPremium || !isWindowExhausted;

  // Single advance entry point for every "next verse" trigger (swipe-right,
  // VerseLayer's button, LayerPager, and swiping past the Context layer).
  // While Friday's Kahf queue still has verses, this hands out the next one
  // directly — free, no refresh spent — instead of going through the gated
  // requestNext. Once the queue is empty it behaves exactly as before.
  //
  // isAdvancingRef guards the Kahf branch specifically: unlike requestNext
  // (which has its own isAdvancing lock inside useGuidanceLogic), popping the
  // queue here is a raw navigation.setParams with no built-in de-dupe. Without
  // this guard, a double-tap or a swipe-right + button-press landing in the
  // same tick both close over the same stale `kahfQueue`, both compute the
  // same [next, ...rest], and the second call overwrites rather than
  // compounds the first — silently skipping a verse instead of advancing two.
  const isAdvancingRef = useRef(false);
  const advanceGuidance = useCallback(async () => {
    if (isAdvancingRef.current) return;
    isAdvancingRef.current = true;
    try {
      scrollY.setValue(0);
      if (hasKahfQueue) {
        const [nextExp, ...rest] = kahfQueue;
        navigation.setParams({ experience: nextExp, kahfQueue: rest });
        setCurrentLayer(0);
        return;
      }
      await requestNext();
      setCurrentLayer(0);
    } finally {
      isAdvancingRef.current = false;
    }
  }, [hasKahfQueue, kahfQueue, requestNext, navigation, scrollY]);

  // Keep the swipe gesture's ref pointed at the latest gated advance fn.
  useEffect(() => {
    requestNextRef.current = advanceGuidance;
  }, [advanceGuidance]);

  // Concrete return moment for the resting card ("Maghrib · 7:02 PM"). Timings
  // come from the day's cache, so this resolves instantly offline; any failure
  // just leaves the generic "your next prayer" copy.
  const [returnAfter, setReturnAfter] = useState<string | null>(null);
  useEffect(() => {
    if (!isResting) return;
    let cancelled = false;
    (async () => {
      try {
        const location = await getUserLocation();
        if (!location) return;
        const prayerService = PrayerTimesService.getInstance();
        // Prefer coordinates: adhan.js computes these on-device with no
        // network at all, so the resting card resolves even offline and on a
        // cold day-rollover when the city cache is empty. This was the last
        // call site still going straight to the city endpoint while GPS was
        // sitting on the same `location` object — the source of the recurring
        // "NetworkService: Network Error … timingsByCity" report.
        // `!== undefined`, not truthiness — a coordinate of exactly 0 is valid.
        const data =
          location.latitude !== undefined && location.longitude !== undefined
            ? await prayerService.getTimingsByCoordinates(
              location.latitude,
              location.longitude,
              location.country,
            )
            : await prayerService.getTimingsByCity(location.city, location.country);
        const next = prayerService.getNextPrayerInfo(data.timings);
        if (!cancelled) {
          setReturnAfter(`${next.name} · ${formatPrayerTime(next.time, timeFormat)}`);
        }
      } catch {
        // generic copy fallback
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isResting, timeFormat]);

  if (!experience) {
    return (
      <View style={[styles.container, styles.centered]}>
        <StatusBar barStyle="light-content" backgroundColor={Colors.background.primary} />
        <ActivityIndicator size="large" color={Colors.accent.primary} />
        <Text style={styles.loadingText}>Fetching divine guidance...</Text>
      </View>
    );
  }

  const handleShareVerse = () => {
    handleShare(
      experience.content.englishTranslation || '',
      experience.content.source || '',
      experience.content.arabicText,
      experience.content.transliteration,
    );
  };

  const reflectionPrompt =
    experience.angle?.reflection || 'What does this ayah mean for you right now?';

  return (
    <ImmersiveBackground
      mood={mood}
      isPremium={isPremium}
      imageSource={selectedThemeSource ?? undefined}
      selfManageTheme={false}
      overlayOpacity={VERSE_SCREEN_PHOTO_OPACITY}
    >
      <GoldenMotes color={(MoodColors[mood] || MoodColors.Calm).accent} />
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* Header in the flex flow (same pattern as PathTopBar in PathStepScreen).
          On the verse layer GuidanceHeader renders without the CONTEXT/PRACTICE
          label so it stays compact. On non-verse layers the label shows and the
          content below it starts with proper clearance — no more content buried
          under the floating overlay. */}
      <GuidanceHeader
        mood={mood}
        islamicTerm={islamicTerm}
        label={pageNames[currentLayer] ?? ''}
        onBack={onBack}
        onOptionsPress={() => setIsPrefsModalVisible(true)}
        activeIndex={currentLayer}
        totalCards={totalLayers}
        scrollY={scrollY}
      />

      {/* Layer content — wrapped in swipe-left detector for "next verse" gesture */}
      <GestureDetector gesture={swipeGesture}>
        <View style={styles.gestureWrap}>
          <SwipeNextOverlay
            animValue={swipeOverlayAnim}
            accentColor={(MoodColors[mood] || MoodColors.Calm).accent}
            label="NEXT AYAH"
          />
          <LayerContainer
            currentLayer={currentLayer}
            totalLayers={totalLayers}
            onLayerChange={(layerIndex) => {
              goToLayer(layerIndex);
              if (layerIndex >= totalLayers) {
                advanceGuidance();
              }
            }}
          >
            {currentLayer === 0 && (
              <VerseLayer
                arabic={experience.content.arabicText || ''}
                translation={experience.content.englishTranslation}
                reference={experience.content.source || ''}
                transliteration={experience.content.transliteration}
                showTransliteration={preferences.showTransliteration}
                autoPlayAudio={preferences.autoPlayAudio}
                primaryLanguage={preferences.primaryLanguage}
                scrollY={scrollY}
                accentColor={(MoodColors[mood] || MoodColors.Calm).accent}
                hasContext={hasContext}
                onNextVerse={canAdvance ? advanceGuidance : undefined}
                onShare={handleShareVerse}
                onSave={() => handleSave(0)}
                isSaved={!!savedStates[0]}
                audioKey={extractVerseKey(experience.content.source)}
              />
            )}

            {currentLayer === contextIndex && hasContext && (
              <ContextLayer
                attribution={experience.angle?.angleSource || 'Scholarly Context'}
                text={experience.content.whyThis || ''}
                source={experience.content.source || ''}
                angle={experience.angle?.angle}
                angleSource={experience.angle?.angleSource}
                scrollY={scrollY}
                topInset={Spacing.lg}
                accentColor={(MoodColors[mood] || MoodColors.Calm).accent}
                reflectionPrompt={reflectionPrompt}
                reflectionValue={reflectionText}
                onReflectionChange={setReflectionText}
                reflectionStatus={reflectionStatus}
                onSaveReflectionPress={saveReflection}
                onReflectionFocusChange={(focused) => {
                  isReflectionInputFocusedRef.current = focused;
                }}
              />
            )}

            {currentLayer === storyIndex && experience?.content?.story && (
              <StoryLayer
                story={experience.content.story}
                accentColor={(MoodColors[mood] || MoodColors.Calm).accent}
                topInset={Spacing.lg}
              />
            )}

            {onDuaPage && (
              <MoodDuaLayer
                mood={mood}
                topInset={Spacing.lg}
                onOpenTopic={(topicId) => navigation.navigate('Dua', { topicId })}
              />
            )}
          </LayerContainer>
        </View>
      </GestureDetector>

      {/* Window budget — three quiet dots that dim as refreshes are spent, so
          the resting point arrives expected rather than as a wall. Hidden for
          premium (its allowance is Infinity). */}
      {Number.isFinite(remainingRefreshes) && (
        <View
          style={styles.budgetRow}
          pointerEvents="none"
          accessible
          accessibilityLabel={`${remainingRefreshes} more ${remainingRefreshes === 1 ? 'reflection' : 'reflections'} this prayer window`}
        >
          {Array.from({ length: 3 }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.budgetDot,
                i < remainingRefreshes && {
                  backgroundColor: (MoodColors[mood] || MoodColors.Calm).accent,
                  opacity: 0.85,
                },
              ]}
            />
          ))}
        </View>
      )}

      <CrisisResourceLine mood={mood} hidden={onDuaPage} />

      {/* Tappable layer nav — prev/next buttons + dot track. Replaces the old
          purely-decorative swipe hint so users can navigate without swiping. */}
      <LayerPager
        total={totalLayers}
        current={currentLayer}
        labels={pageNames}
        accentColor={(MoodColors[mood] || MoodColors.Calm).accent}
        onLayerChange={goToLayer}
        onNextVerse={canAdvance ? advanceGuidance : undefined}
      />

      <ShareSheet
        isVisible={isShareSheetVisible}
        onClose={() => setIsShareSheetVisible(false)}
        isPremium={isPremium}
        onUpgrade={() => {
          freemium.recordUpgradeAsk('theme_pick');
          navigation.navigate('Support');
        }}
        content={{
          text: shareContent.text,
          source: shareContent.source,
          arabicText: shareContent.arabicText,
          transliteration: shareContent.transliteration,
        }}
      />

      <DisplayPreferencesModal
        isVisible={isPrefsModalVisible}
        onClose={() => setIsPrefsModalVisible(false)}
        preferences={preferences}
        onUpdatePreference={updatePreference}
        isPremium={isPremium}
        selectedThemeName={selectedThemeName}
        onOpenBackgroundPicker={() => {
          setIsPrefsModalVisible(false);
          setIsThemePickerVisible(true);
        }}
      />

      <BackgroundThemePicker
        isVisible={isThemePickerVisible}
        onClose={() => {
          setIsThemePickerVisible(false);
          refreshSelectedTheme();
        }}
        isPremium={isPremium}
        selectedThemeId={selectedThemeId}
        onSelectTheme={async (themeId) => {
          await backgroundThemeService.setSelectedTheme(themeId);
          await refreshSelectedTheme();
        }}
        onUpgrade={() => {
          setIsThemePickerVisible(false);
          // Tapping "Upgrade Now" on a locked theme is a peak (spec §8): record
          // it so the theme-driven Support visit counts toward the anti-nag
          // cooldown and won't be immediately followed by another peak ask.
          freemium.recordUpgradeAsk('theme_pick');
          navigation.navigate('Support');
        }}
      />

      {/* Gentle resting point once the window's free refreshes are spent.
          Premium never reaches here (the hook gate grants it unlimited).
          The Support Sakina line is always present (owner decision): a new or
          returning user should find the upgrade path without hunting for it. */}
      {isResting && (
        <RestingPoint
          onDismiss={dismissResting}
          returnAfter={returnAfter}
          accentColor={(MoodColors[mood] || MoodColors.Calm).accent}
          onSupport={() => {
            dismissResting();
            navigation.navigate('Support');
          }}
        />
      )}
    </ImmersiveBackground>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: Spacing.lg,
    color: Colors.text.secondary,
    fontSize: Typography.sizes.body,
    fontWeight: '500',
    letterSpacing: 0.5,
  },
  gestureWrap: {
    flex: 1,
  },
  budgetRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
  budgetDot: {
    width: Spacing.xs,
    height: Spacing.xs,
    borderRadius: Spacing.xs / 2,
    backgroundColor: `${Colors.text.primary}2E`, // matches LayerPager's idle dots
  },
});

export default GuidanceScreen;
