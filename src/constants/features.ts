/**
 * Duas stay hidden in store builds until both human reviews and every
 * transliteration are recorded (`DUAS_RELEASE=1 node scripts/verify-duas.mjs`).
 * Only the preview profile in eas.json sets the flag.
 */
export function duasEnabled(dev: boolean, flag: string | undefined): boolean {
  return dev || flag === 'preview';
}

// Written out in full: Expo only inlines the literal `process.env.EXPO_PUBLIC_…`.
export const DUAS_ENABLED = duasEnabled(__DEV__, process.env.EXPO_PUBLIC_DUAS);
