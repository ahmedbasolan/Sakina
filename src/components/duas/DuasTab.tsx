import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  BackHandler,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CareKind, NEEDS, Topic, topicsForNeed } from '../../data/duaData';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import {
  BorderRadius,
  Colors,
  Layout,
  NeedArch,
  Spacing,
  Typography,
} from '../../theme/DesignSystem';
import type { ResolvedDua } from '../../utils/duaPage';
import { careFor, NO_MATCH_TOPIC_ID, searchDuas } from '../../utils/duaSearch';
import { PressScale } from '../PressScale';
import { SakinaLantern } from '../SakinaLantern';
import { CareCard } from './CareCard';
import { HelpRow } from './HelpRow';
import { NeedGrid } from './NeedGrid';
import { TopicCard } from './TopicCard';

const PAUSE_MS = 450;
const MAX_CHARS = 500;

interface DuasTabProps {
  /** Newest first, or null when they could not be read. */
  kept: ResolvedDua[] | null;
  onOpenTopic: (topicId: string, duaId?: string) => void;
  onOpenMyDuas: () => void;
  /** Library's own header, when large text makes it scroll with the page. */
  header?: React.ReactNode;
}

type Results = { care: CareKind | null; topics: Topic[] };

/**
 * What someone types here is never stored, logged, sent or put in a route. It
 * lives in this component's state, and goes when Library is left.
 */
export function DuasTab({ kept, onOpenTopic, onOpenMyDuas, header }: DuasTabProps) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Results | null>(null);
  const [needId, setNeedId] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [viewport, setViewport] = useState(0);
  const [boxY, setBoxY] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onScreen = useRef(true);
  /** Set just before a dua opens, so coming back finds the same results. */
  const keepWords = useRef(false);

  const stopTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stopTimer, []);

  useFocusEffect(
    useCallback(() => {
      keepWords.current = false;
      onScreen.current = true;
      return () => {
        onScreen.current = false;
        if (keepWords.current) return;
        stopTimer();
        setQuery('');
        setResults(null);
        setNeedId(null);
      };
    }, []),
  );

  const need = NEEDS.find((n) => n.id === needId);
  const hasWords = query.trim() !== '';
  const listOpen = !hasWords && !!need;

  useFocusEffect(
    useCallback(() => {
      if (!listOpen) return undefined;
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        setNeedId(null);
        return true;
      });
      return () => back.remove();
    }, [listOpen]),
  );

  const search = (typed: string) => {
    const text = typed.slice(0, MAX_CHARS);
    stopTimer();
    setQuery(text);
    setNeedId(null);
    if (text.trim() === '') {
      setResults(null);
      return;
    }
    // Help never waits. Everything else, taking a card away included, does.
    if (careFor(text)) {
      setResults(searchDuas(text));
      return;
    }
    timer.current = setTimeout(() => {
      const next = searchDuas(text);
      setResults(next);
      // A card says its own title. Never talk over a dua that has just opened.
      if (!next.care && onScreen.current) announceCount(next.topics.length);
    }, PAUSE_MS);
  };

  const openTopic = (topicId: string, duaId?: string) => {
    keepWords.current = true;
    if (duaId) onOpenTopic(topicId, duaId);
    else onOpenTopic(topicId);
  };

  const pickNeed = (id: string) => {
    const topics = topicsForNeed(id);
    if (topics.length === 1) openTopic(topics[0].id);
    else setNeedId(id);
  };

  const care = results?.care ?? null;
  const noMatch = !!results && !care && results.topics.length === 0;

  return (
    <ScrollView
      ref={scrollRef}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      onLayout={(e) => setViewport(e.nativeEvent.layout.height)}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom + Layout.tabBarClearance },
        // Leaves room to lift the box to the top, however little is below it.
        typing && { minHeight: boxY + viewport },
      ]}
    >
      {header}
      <View style={styles.heading}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <SakinaLantern size={56} animated={!care} />
        </View>
        <Text style={styles.question} accessibilityRole="header">
          What is on your heart?
        </Text>
      </View>

      <View testID="dua-search" onLayout={(e) => setBoxY(e.nativeEvent.layout.y)}>
        <TextInput
          style={styles.box}
          value={query}
          onChangeText={search}
          maxLength={MAX_CHARS}
          placeholder="Say it your way: a job, debt relief…"
          placeholderTextColor={Colors.text.muted}
          accessibilityLabel="Say what you need"
          autoComplete="off"
          importantForAutofill="no"
          returnKeyType="search"
          onFocus={() => {
            setTyping(true);
            scrollRef.current?.scrollTo({ y: boxY, animated: !reduceMotion });
          }}
          onBlur={() => setTyping(false)}
        />
      </View>

      {hasWords && care && <CareCard kind={care} />}
      {hasWords && care && (
        <Text style={styles.body}>And when you are ready, these words are here too.</Text>
      )}
      {hasWords && !care && <HelpRow />}
      {hasWords &&
        results?.topics.map((topic) => (
          <TopicCard key={topic.id} topic={topic} showNeed onPress={() => openTopic(topic.id)} />
        ))}
      {hasWords && noMatch && (
        <>
          <Text style={styles.body}>
            We don’t have duas matched to those words yet. You can still ask Allah in your own
            words, in any language.
          </Text>
          <PressScale
            onPress={() => openTopic(NO_MATCH_TOPIC_ID)}
            style={styles.anyNeed}
            accessibilityRole="button"
          >
            <Text style={styles.link}>Read a dua for any need</Text>
          </PressScale>
        </>
      )}

      {listOpen && need && (
        <>
          <PressScale
            onPress={() => setNeedId(null)}
            style={styles.back}
            accessibilityRole="button"
          >
            <Ionicons name="arrow-back" size={20} color={Colors.text.primary} />
            <Text style={styles.body}>All needs</Text>
          </PressScale>
          <Text style={styles.question} accessibilityRole="header">
            {need.label}
          </Text>
          {topicsForNeed(need.id).map((topic) => (
            <TopicCard key={topic.id} topic={topic} onPress={() => openTopic(topic.id)} />
          ))}
        </>
      )}

      {!hasWords && !need && (
        <>
          <KeptLine kept={kept} onOpen={openTopic} onOpenAll={onOpenMyDuas} />
          <NeedGrid onPick={pickNeed} />
        </>
      )}
    </ScrollView>
  );
}

function announceCount(count: number) {
  AccessibilityInfo.announceForAccessibility(
    count === 0 ? 'No duas matched yet' : `${count} ${count === 1 ? 'topic' : 'topics'} found`,
  );
}

interface KeptLineProps {
  kept: ResolvedDua[] | null;
  onOpen: (topicId: string, duaId: string) => void;
  onOpenAll: () => void;
}

function KeptLine({ kept, onOpen, onOpenAll }: KeptLineProps) {
  if (kept?.length === 0) return null;
  const last = kept?.[0];
  return (
    <View style={styles.kept}>
      {last && (
        <PressScale
          onPress={() => onOpen(last.topic.id, last.dua.id)}
          style={styles.last}
          accessibilityRole="button"
          accessibilityLabel={`Last kept: ${last.dua.title}`}
        >
          <Ionicons name="star" size={16} color={Colors.accent.light} />
          <Text style={styles.lastTitle}>{last.dua.title}</Text>
        </PressScale>
      )}
      <PressScale onPress={onOpenAll} style={styles.all} accessibilityRole="button">
        <Text style={styles.link}>{kept ? `My duas (${kept.length})` : 'My duas'}</Text>
      </PressScale>
    </View>
  );
}

const MIN_TOUCH = 44;

const styles = StyleSheet.create({
  content: { gap: Spacing.lg, paddingHorizontal: Spacing.xl, paddingTop: Spacing.lg },
  heading: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  question: {
    flexShrink: 1,
    fontFamily: Typography.fonts.serif,
    fontSize: Typography.sizes.h1,
    lineHeight: 32,
    color: Colors.text.primary,
  },
  box: {
    minHeight: 52,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: NeedArch.frame,
    backgroundColor: Colors.background.secondary,
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.body,
    color: Colors.text.primary,
  },
  body: {
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.body,
    lineHeight: 24,
    color: Colors.text.primary,
  },
  link: {
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.body,
    fontWeight: '600',
    color: Colors.accent.primary,
  },
  anyNeed: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.xxl,
    borderWidth: 1,
    borderColor: Colors.accent.primary,
  },
  back: {
    minHeight: MIN_TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.sm,
  },
  kept: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: Spacing.md,
  },
  last: {
    minHeight: MIN_TOUCH,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  lastTitle: {
    flexShrink: 1,
    fontFamily: Typography.fonts.serif,
    fontSize: Typography.sizes.body,
    color: Colors.text.primary,
  },
  all: { minHeight: MIN_TOUCH, justifyContent: 'center' },
});
