import React, { useState } from 'react';
import { AccessibilityInfo, Linking, StyleSheet, Text } from 'react-native';
import { HELPLINE_URL } from '../constants/support';
import { Colors, Typography } from '../theme/DesignSystem';
import { PressScale } from './PressScale';

const MIN_TOUCH = 44;
const FAILED = `This could not open. In any browser, go to ${HELPLINE_URL.replace('https://', '')}`;

/** One tap from a person. If it cannot open, the address is shown and read out. */
export function HelplineLink({ centred = false }: { centred?: boolean }) {
  const [failed, setFailed] = useState(false);
  const callForHelp = () => {
    setFailed(false);
    Linking.openURL(HELPLINE_URL).catch(() => {
      setFailed(true);
      AccessibilityInfo.announceForAccessibility(FAILED);
    });
  };

  return (
    <>
      <PressScale
        onPress={callForHelp}
        style={[styles.link, centred && styles.centred]}
        accessibilityRole="link"
        accessibilityLabel="Talk to someone now"
        accessibilityHint="Opens findahelpline.com, free and confidential"
      >
        <Text style={styles.linkText}>Talk to someone now</Text>
      </PressScale>
      {failed && (
        <Text style={styles.body} selectable>
          {FAILED}
        </Text>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  body: { fontSize: Typography.sizes.body, lineHeight: 24, color: Colors.text.secondary },
  link: { minHeight: MIN_TOUCH, justifyContent: 'center', alignSelf: 'flex-start' },
  centred: { alignSelf: 'center' },
  linkText: { fontSize: Typography.sizes.body, fontWeight: '600', color: Colors.accent.primary },
});
