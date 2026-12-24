import React from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useHeaderPinned } from '../../hooks/useHeaderPinned';
import { BorderRadius, Colors, Spacing, Typography } from '../../theme/DesignSystem';
import { JOURNAL_STARTS, JournalStart } from '../../utils/journalPrompt';
import { ArchFrame } from '../duas/ArchFrame';
import { PressScale } from '../PressScale';

const NARROW = 340;

const ICONS: Record<
  JournalStart['key'],
  React.ComponentProps<typeof MaterialCommunityIcons>['name']
> = {
  grateful: 'heart-outline',
  asking: 'hands-pray',
  blank: 'feather',
};

interface JournalPageProps {
  question: string;
  onStart: () => void;
  onBegin: (start: JournalStart) => void;
}

/** The Journal's lit page: one question, and three other ways to begin. */
export function JournalPage({ question, onStart, onBegin }: JournalPageProps) {
  const { width } = useWindowDimensions();
  const normalText = useHeaderPinned();
  const asRows = !normalText || width < NARROW;

  return (
    <>
      {/* The page is a second, silent way in: screen readers use the button. */}
      <PressScale accessible={false} importantForAccessibility="no" focusable={false} onPress={onStart}>
        <ArchFrame page style={styles.page}>
          <Text style={styles.question}>{question}</Text>
          <PressScale onPress={onStart} style={styles.button} accessibilityRole="button">
            <Text style={styles.buttonText}>Start writing</Text>
          </PressScale>
        </ArchFrame>
      </PressScale>

      <View style={styles.begin}>
        <Text style={styles.beginLabel}>Or begin with</Text>
        <View style={!asRows && styles.arches}>
          {JOURNAL_STARTS.map((start) => {
            const words = (
              <>
                <MaterialCommunityIcons
                  name={ICONS[start.key]}
                  size={24}
                  color={Colors.accent.light}
                />
                <Text style={asRows ? styles.rowText : styles.archText}>{start.label}</Text>
              </>
            );
            return (
              <PressScale
                key={start.key}
                onPress={() => onBegin(start)}
                style={asRows ? styles.row : styles.column}
                accessibilityRole="button"
                accessibilityLabel={start.label}
              >
                {asRows ? words : <ArchFrame style={styles.arch}>{words}</ArchFrame>}
              </PressScale>
            );
          })}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  page: { gap: Spacing.xxl, paddingHorizontal: Spacing.xl, paddingBottom: Spacing.xxxl },
  question: {
    marginTop: Spacing.lg,
    fontSize: Typography.sizes.h1,
    lineHeight: 36,
    fontFamily: Typography.fonts.serif,
    color: Colors.text.primary,
    textAlign: 'center',
  },
  button: {
    minHeight: 48,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.accent.primary,
  },
  buttonText: {
    textAlign: 'center',
    fontSize: Typography.sizes.body,
    fontWeight: '700',
    color: Colors.background.primary,
  },

  begin: { gap: Spacing.sm },
  beginLabel: { fontSize: Typography.sizes.small, color: Colors.text.secondary },
  arches: { flexDirection: 'row', gap: Spacing.md },
  column: { flex: 1 },
  arch: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingBottom: Spacing.lg,
  },
  archText: {
    fontSize: Typography.sizes.small,
    lineHeight: 20,
    color: Colors.text.primary,
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 44,
    paddingVertical: Spacing.lg,
  },
  rowText: { flex: 1, fontSize: Typography.sizes.body, color: Colors.text.primary },
});
