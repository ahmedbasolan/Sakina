import React from 'react';
import { StyleProp, Text, TextStyle } from 'react-native';

/**
 * A surah's Arabic name on one line. Android can measure a two-word name as
 * one line, then wrap the second word onto a line nobody sees.
 */
export function SurahArabic({ name, style }: { name: string; style?: StyleProp<TextStyle> }) {
  return (
    <Text style={style} accessibilityLanguage="ar" textBreakStrategy="simple">
      {name.replace(/ /g, '\u00a0')}
    </Text>
  );
}
