import React from 'react';
import { StyleProp, Text, TextStyle } from 'react-native';

/**
 * A surah's Arabic name on one line. Android can measure a two-word name as
 * one line, then wrap the second word onto a line nobody sees. Already large,
 * it stops growing early so it does not squeeze the name beside it.
 */
export function SurahArabic({ name, style }: { name: string; style?: StyleProp<TextStyle> }) {
  return (
    <Text style={style} accessibilityLanguage="ar" textBreakStrategy="simple" maxFontSizeMultiplier={1.5}>
      {name.replace(/ /g, '\u00a0')}
    </Text>
  );
}
