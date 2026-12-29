import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Dua } from '../../data/duaData';
import { Colors, Spacing, Typography } from '../../theme/DesignSystem';
import { splitRemarks } from '../../utils/duaPage';

/** The words before a dua, or a narrator's aside, stay but step back. */
function Words({
  pre,
  text,
  lang,
  asides,
}: {
  pre: string;
  text: string;
  lang: 'ar' | 'en';
  asides: boolean;
}) {
  if (!pre && !asides) return <>{text}</>;
  return (
    <>
      {pre !== '' && <Text style={styles.dim}>{pre} </Text>}
      {asides
        ? splitRemarks(text, lang).map((part, i) => (
            <Text key={i} style={part.dim && styles.dim}>
              {part.text}
            </Text>
          ))
        : text}
    </>
  );
}

/** One dua in full. Never add a line limit here. */
export function DuaText({ dua }: { dua: Dua }) {
  const toRead = !!dua.steps; // read while praying, so larger
  return (
    <View style={styles.wrap}>
      <Text style={styles.title} accessibilityRole="header">
        {dua.title}
      </Text>
      <Text testID="dua-arabic" style={styles.arabic} accessibilityLanguage="ar">
        <Words pre={dua.arPre} text={dua.ar} lang="ar" asides={toRead} />
      </Text>
      {dua.transliteration && (
        <Text testID="dua-transliteration" style={styles.transliteration}>
          {dua.transliteration.text}
        </Text>
      )}
      <Text testID="dua-english" style={[styles.english, toRead && styles.englishToRead]}>
        <Words pre={dua.enPre} text={dua.en} lang="en" asides={toRead} />
      </Text>
      <Text style={styles.source}>{dua.source}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.lg },
  title: {
    fontFamily: Typography.fonts.serif,
    fontSize: Typography.sizes.h2,
    lineHeight: 28,
    fontWeight: '600',
    textAlign: 'center',
    color: Colors.text.primary,
  },
  arabic: {
    fontFamily: Typography.fonts.arabic,
    fontSize: Typography.sizes.h1,
    lineHeight: 52,
    textAlign: 'center',
    writingDirection: 'rtl',
    color: Colors.text.primary,
  },
  transliteration: {
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.small,
    lineHeight: 22,
    fontStyle: 'italic',
    textAlign: 'center',
    color: Colors.text.secondary,
  },
  english: {
    fontFamily: Typography.fonts.serif,
    fontSize: Typography.sizes.body,
    lineHeight: 26,
    textAlign: 'center',
    color: Colors.text.primary,
  },
  englishToRead: { fontSize: 18, lineHeight: 29 },
  dim: { color: Colors.text.muted },
  source: {
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.small,
    fontWeight: '600',
    textAlign: 'center',
    color: Colors.accent.primary,
  },
});
