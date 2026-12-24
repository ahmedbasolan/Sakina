import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PressScale } from '../PressScale';
import { BorderRadius, Colors, Spacing, Typography } from '../../theme/DesignSystem';

const TITLE = 'A reading for this time';
const COULD_NOT_OPEN = 'This reading could not open. Please try again.';
const REMINDER_FAILED = 'Your reading could not open. You can try it from here.';

interface Props {
  name: string;
  detail?: string;
  /** They came here from a reminder whose reading could not open. */
  reminderFailed?: boolean;
  /** Resolves false when the reading could not open. */
  onOpen: () => Promise<boolean>;
}

/** Prayer Times' way into the reading for this time of day. */
export function ReadingRow({ name, detail, reminderFailed = false, onOpen }: Props) {
  const [opening, setOpening] = useState(false);
  const [message, setMessage] = useState(reminderFailed ? REMINDER_FAILED : null);
  const busy = useRef(false);

  useEffect(() => {
    if (reminderFailed) AccessibilityInfo.announceForAccessibility(REMINDER_FAILED);
  }, [reminderFailed]);

  const open = async () => {
    if (busy.current) return;
    busy.current = true;
    setOpening(true);
    setMessage(null);
    AccessibilityInfo.announceForAccessibility('Opening your reading…');
    const opened = await onOpen();
    busy.current = false;
    setOpening(false);
    if (opened) return;
    setMessage(COULD_NOT_OPEN);
    AccessibilityInfo.announceForAccessibility(COULD_NOT_OPEN);
  };

  return (
    <View style={styles.wrap}>
      {message && <Text style={styles.message}>{message}</Text>}
      <PressScale
        onPress={open}
        style={styles.row}
        accessibilityRole="button"
        accessibilityLabel={[TITLE, name, detail].filter(Boolean).join('. ')}
        accessibilityState={{ busy: opening }}
      >
        <View style={styles.words}>
          <Text style={styles.title}>{TITLE}</Text>
          <Text style={styles.name}>{name}</Text>
          {detail && <Text style={styles.detail}>{detail}</Text>}
        </View>
        {opening ? (
          <ActivityIndicator color={Colors.accent.primary} />
        ) : (
          <Ionicons name="chevron-forward" size={20} color={Colors.accent.primary} />
        )}
      </PressScale>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginVertical: Spacing.lg },
  message: { marginBottom: Spacing.md, fontSize: Typography.sizes.body, color: Colors.text.secondary },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.glass.border,
    backgroundColor: Colors.glass.light,
  },
  words: { flex: 1, gap: Spacing.xs },
  title: { fontSize: 13, color: Colors.text.muted },
  name: { fontFamily: Typography.fonts.serif, fontSize: Typography.sizes.h2, color: Colors.text.primary },
  detail: { fontSize: 13, color: Colors.text.secondary },
});
