import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArchFrame } from '../components/duas/ArchFrame';
import { DuaText } from '../components/duas/DuaText';
import { KeptPanel } from '../components/duas/KeptPanel';
import { DuaWindows } from '../components/duas/DuaWindows';
import { PressScale } from '../components/PressScale';
import { SakinaLantern } from '../components/SakinaLantern';
import { Dua, getDua, getTopic, NEEDS, Topic } from '../data/duaData';
import { useFadeOnChange } from '../hooks/useFadeOnChange';
import { BorderRadius, Colors, Spacing, Typography } from '../theme/DesignSystem';

const TEXT_FADE_MS = 200;

/** One topic's three duas, one open at a time. */
export default function DuaScreen({ navigation, route }: any) {
  const { topicId, duaId } = route.params as { topicId: string; duaId?: string };
  const topic = getTopic(topicId);

  useEffect(() => {
    if (!topic) navigation.goBack();
  }, [topic, navigation]);

  return topic ? (
    <DuaPage key={`${topicId}/${duaId}`} topic={topic} duaId={duaId} onBack={navigation.goBack} />
  ) : (
    <View style={styles.screen} />
  );
}

interface DuaPageProps {
  topic: Topic;
  duaId?: string;
  onBack: () => void;
}

function DuaPage({ topic, duaId, onBack }: DuaPageProps) {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const [open, setOpen] = useState(() =>
    Math.max(
      0,
      topic.set.findIndex((entry) => entry.id === duaId),
    ),
  );
  const duas = topic.set.map((entry) => getDua(entry.id)!);
  const dua = duas[open];
  const next = (open + 1) % duas.length;
  const opacity = useFadeOnChange(dua.id, TEXT_FADE_MS);
  const need = NEEDS.find((n) => n.id === topic.need);

  const openWindow = (index: number) => {
    setOpen(index);
    scrollRef.current?.scrollTo({ y: 0, animated: false }); // the fade is the motion
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.screen}
    >
      <LinearGradient colors={Colors.celestialWash} style={StyleSheet.absoluteFill} />
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.sm, paddingBottom: insets.bottom + Spacing.xxl },
        ]}
      >
        <PressScale
          onPress={onBack}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={24} color={Colors.text.primary} />
        </PressScale>

        <View style={styles.heading}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <SakinaLantern size={76} animated={false} />
          </View>
          <View style={styles.headingText}>
            {need && <Text style={styles.need}>{need.label.toUpperCase()}</Text>}
            <Text style={styles.h1} accessibilityRole="header">
              {topic.title}
            </Text>
          </View>
        </View>

        <DuaWindows duas={duas} open={open} onOpen={openWindow} />

        {/* A key per dua: a fade stopped halfway must not leave the next text faint. */}
        <Animated.View
          key={`words-${dua.id}`}
          testID="dua-words"
          style={[styles.words, { opacity }]}
        >
          <Text style={styles.fits}>{topic.set[open].why}</Text>
          {dua.steps && <Steps steps={dua.steps} />}
          <ArchFrame style={styles.arch}>
            <DuaText dua={dua} />
          </ArchFrame>
        </Animated.View>

        <KeptPanel key={`kept-${dua.id}`} duaId={dua.id} topicId={topic.id} />

        <PressScale
          onPress={() => openWindow(next)}
          style={styles.another}
          accessibilityRole="button"
        >
          <Text style={styles.anotherText}>{`Read another: ${duas[next].lab}`}</Text>
        </PressScale>

        <Text style={styles.h1} accessibilityRole="header">
          The story behind it
        </Text>
        <Animated.View key={`story-${dua.id}`} style={[styles.words, { opacity }]}>
          <Story dua={dua} />
        </Animated.View>
        <Text style={styles.footnote}>
          Sakina grouped these three by meaning. It is not a set or an order from the Sunnah.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Steps({ steps }: { steps: string[] }) {
  return (
    <View style={styles.steps}>
      <Text style={styles.label} accessibilityRole="header">
        How to pray it
      </Text>
      {steps.map((step, i) => (
        <View key={step} style={styles.step}>
          <Text style={styles.body}>{`${i + 1}.`}</Text>
          <Text style={[styles.body, styles.stepText]}>{step}</Text>
        </View>
      ))}
    </View>
  );
}

function Story({ dua }: { dua: Dua }) {
  const parts: [string, string][] = [
    ['Who said it', dua.who],
    ['When', dua.when],
    ['Why', dua.why],
    ['What followed', dua.after],
    ['Good to know', dua.note],
    ['Grade', dua.grade],
  ];
  return (
    <>
      {parts
        .filter(([, text]) => text !== '')
        .map(([label, text]) => (
          <View key={label} style={styles.part}>
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.body}>{text}</Text>
          </View>
        ))}
    </>
  );
}

const MIN_TOUCH = 44;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background.primary },
  content: { gap: Spacing.lg, paddingHorizontal: Spacing.xl },
  back: { width: MIN_TOUCH, height: MIN_TOUCH, justifyContent: 'center' },
  heading: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg },
  headingText: { flex: 1, gap: Spacing.xs },
  need: {
    fontFamily: Typography.fonts.serif,
    fontSize: Typography.sizes.detail,
    letterSpacing: 2,
    color: Colors.accent.primary,
  },
  h1: {
    fontFamily: Typography.fonts.serif,
    fontSize: Typography.sizes.h1,
    lineHeight: 32,
    color: Colors.text.primary,
  },
  words: { gap: Spacing.lg },
  fits: {
    fontFamily: Typography.fonts.serif,
    fontSize: Typography.sizes.body,
    lineHeight: 24,
    fontStyle: 'italic',
    textAlign: 'center',
    color: Colors.accent.light,
  },
  arch: { paddingHorizontal: Spacing.xl, paddingBottom: Spacing.xl },
  steps: {
    gap: Spacing.sm,
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.background.tertiary,
  },
  step: { flexDirection: 'row', gap: Spacing.sm },
  stepText: { flex: 1 },
  label: {
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.small,
    fontWeight: '700',
    color: Colors.accent.primary,
  },
  body: {
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.body,
    lineHeight: 24,
    color: Colors.text.primary,
  },
  another: { minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  anotherText: {
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.body,
    fontWeight: '600',
    textAlign: 'center',
    color: Colors.accent.light,
  },
  part: { gap: Spacing.xs },
  footnote: {
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.small,
    lineHeight: 21,
    color: Colors.text.secondary,
  },
});
