import React, { useCallback, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { PressScale } from '../components/PressScale';
import { useFadeOnChange } from '../hooks/useFadeOnChange';
import { getKeptDuas } from '../services/keptDuasRepository';
import { BorderRadius, Colors, NeedArch, Spacing, Typography } from '../theme/DesignSystem';
import { ResolvedDua, resolveKept, SKY_HEIGHT, starSpots } from '../utils/duaPage';

const STAR_MS = 400;
const STAR_BOX = 44;
const GLOW = 80;

const LOAD_FAILED = 'Your duas could not be opened. Please try again.';

/**
 * When My duas was last open in this run of the app. Only duas kept since then
 * fade in. It starts at launch, so nothing fades after a restart.
 */
let lastOpen = Date.now();

/** Every kept dua: a sky of the newest ten, then the full list. */
export default function MyDuasScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [kept, setKept] = useState<ResolvedDua[]>([]);
  const [since, setSince] = useState(lastOpen);
  const [status, setStatus] = useState<'loading' | 'failed' | 'ready'>('loading');

  const load = useCallback(async () => {
    try {
      const rows = await getKeptDuas();
      setSince(lastOpen);
      lastOpen = Date.now();
      setKept(resolveKept(rows));
      setStatus('ready');
    } catch {
      setStatus('failed');
      AccessibilityInfo.announceForAccessibility(LOAD_FAILED);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const openDua = ({ topic, dua }: ResolvedDua) =>
    navigation.navigate('Dua', { topicId: topic.id, duaId: dua.id });

  const shown = status === 'failed' ? [] : kept;
  const spots = starSpots(shown.length, width - Spacing.xl * 2);

  return (
    <View style={styles.screen}>
      <LinearGradient colors={Colors.celestialWash} style={StyleSheet.absoluteFill} />
      <FlatList
        data={shown}
        keyExtractor={(item) => item.dua.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.sm, paddingBottom: insets.bottom + Spacing.xxl },
        ]}
        ListHeaderComponent={
          <View style={styles.header}>
            <PressScale
              onPress={navigation.goBack}
              style={styles.back}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Ionicons name="arrow-back" size={24} color={Colors.text.primary} />
            </PressScale>
            {/* The list below says all of this, so the screen reader skips the sky. */}
            {spots.length > 0 && (
              <View
                style={styles.sky}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                {spots.map((spot, i) => (
                  <SkyStar
                    key={shown[i].dua.id}
                    {...spot}
                    isNew={shown[i].kept.keptAt > since}
                    onPress={() => openDua(shown[i])}
                  />
                ))}
              </View>
            )}
            <Text style={styles.h1} accessibilityRole="header">
              My duas
            </Text>
            <Text style={styles.intro}>
              {shown.length > 0
                ? 'Tap a star to open its dua. Every star shines the same. Private, on this phone only.'
                : 'Private, on this phone only.'}
            </Text>
          </View>
        }
        ListEmptyComponent={
          status === 'failed' ? (
            <View style={styles.header}>
              <Text style={styles.intro}>
                {LOAD_FAILED}
              </Text>
              <PressScale onPress={load} style={styles.retry} accessibilityRole="button">
                <Text style={styles.retryText}>Try again</Text>
              </PressScale>
            </View>
          ) : status === 'ready' ? (
            <Text style={styles.intro}>Your sky is waiting. Open a dua and tap Keep this dua.</Text>
          ) : null
        }
        renderItem={({ item }) => <KeptRow item={item} onPress={() => openDua(item)} />}
      />
    </View>
  );
}

interface SkyStarProps {
  x: number;
  y: number;
  isNew: boolean;
  onPress: () => void;
}

function SkyStar({ x, y, isNew, onPress }: SkyStarProps) {
  const opacity = useFadeOnChange('here', STAR_MS, isNew ? 'new' : 'here');
  return (
    <Pressable
      testID="sky-star"
      onPress={onPress}
      style={[styles.star, { left: x - STAR_BOX / 2, top: y - STAR_BOX / 2 }]}
    >
      <Animated.View testID="sky-star-light" pointerEvents="none" style={{ opacity }}>
        <Svg width={GLOW} height={GLOW} viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id="starGlow" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={Colors.accent.light} stopOpacity="0.45" />
              <Stop offset="1" stopColor={Colors.accent.light} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={50} r={50} fill="url(#starGlow)" />
          <Path d="M50 28L53 47L72 50L53 53L50 72L47 53L28 50L47 47Z" fill={Colors.text.primary} />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}

function KeptRow({ item, onPress }: { item: ResolvedDua; onPress: () => void }) {
  const { dua, topic, kept } = item;
  return (
    <PressScale onPress={onPress} style={styles.row} accessibilityRole="button">
      <Text style={styles.title}>{dua.title}</Text>
      {kept.note.trim() !== '' && <Text style={styles.note}>{kept.note}</Text>}
      <Text style={styles.from}>
        {`Kept from ${topic.title}${kept.answered ? ' · Answered' : ''}`}
      </Text>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background.primary },
  content: { gap: Spacing.lg, paddingHorizontal: Spacing.xl },
  header: { gap: Spacing.md },
  back: { width: STAR_BOX, height: STAR_BOX, justifyContent: 'center' },
  sky: { height: SKY_HEIGHT },
  star: {
    position: 'absolute',
    width: STAR_BOX,
    height: STAR_BOX,
    alignItems: 'center',
    justifyContent: 'center',
  },
  h1: {
    fontFamily: Typography.fonts.serif,
    fontSize: Typography.sizes.hero,
    textAlign: 'center',
    color: Colors.text.primary,
  },
  intro: {
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.body,
    lineHeight: 24,
    textAlign: 'center',
    color: Colors.text.secondary,
  },
  retry: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    borderRadius: BorderRadius.xxl,
    borderWidth: 1,
    borderColor: NeedArch.frame,
  },
  retryText: {
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.body,
    fontWeight: '600',
    color: Colors.accent.light,
  },
  row: {
    gap: Spacing.sm,
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.glass.border,
    backgroundColor: Colors.background.tertiary,
  },
  title: {
    fontFamily: Typography.fonts.serif,
    fontSize: Typography.sizes.h2,
    color: Colors.text.primary,
  },
  note: {
    fontFamily: Typography.fonts.serif,
    fontSize: Typography.sizes.body,
    lineHeight: 24,
    fontStyle: 'italic',
    color: Colors.text.secondary,
  },
  from: {
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.small,
    fontWeight: '600',
    color: Colors.accent.primary,
  },
});
