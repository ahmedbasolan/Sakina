import { useCallback, useState } from 'react';
import { Linking } from 'react-native';
import { HELPLINE_URL } from '../constants/support';

/** The helpline's address as someone would type it. */
export const HELPLINE_ADDRESS = HELPLINE_URL.replace(/^https?:\/\//, '');

/** Opens the helpline. `failed` means the address must be shown instead. */
export function useHelpline() {
  const [failed, setFailed] = useState(false);
  const open = useCallback(() => {
    setFailed(false);
    Linking.openURL(HELPLINE_URL).catch(() => setFailed(true));
  }, []);
  return { open, failed };
}
