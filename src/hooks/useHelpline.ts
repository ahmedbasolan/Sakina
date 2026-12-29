import { useCallback, useState } from 'react';
import { AccessibilityInfo, Linking } from 'react-native';
import { HELPLINE_FAILED, HELPLINE_URL } from '../constants/support';

/** Opens the helpline. `failed` means the address must be shown instead. */
export function useHelpline() {
  const [failed, setFailed] = useState(false);
  const open = useCallback(() => {
    setFailed(false);
    Linking.openURL(HELPLINE_URL).catch(() => {
      setFailed(true);
      AccessibilityInfo.announceForAccessibility(HELPLINE_FAILED);
    });
  }, []);
  return { open, failed };
}
