import { useWindowDimensions } from 'react-native';

const LARGE_TEXT = 1.3;

/**
 * Whether a main screen's header may stay pinned above its list. At large text
 * sizes it would take most of a small phone, so it scrolls with the list.
 */
export function useHeaderPinned(): boolean {
  return useWindowDimensions().fontScale <= LARGE_TEXT;
}
