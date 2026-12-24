import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, Animated, AppState, StyleSheet, Text, TextInput, View } from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useFadeOnChange } from '../../hooks/useFadeOnChange';
import { HapticsService } from '../../services/hapticsService';
import {
  getKeptDuas,
  keepDua,
  removeKeptDua,
  setDuaAnswered,
  setDuaNote,
} from '../../services/keptDuasRepository';
import { BorderRadius, Colors, NeedArch, Spacing, Typography } from '../../theme/DesignSystem';
import { PressScale } from '../PressScale';

const NOTE_PAUSE_MS = 600;
const LOAD_FAILED = 'Your saved duas could not be opened.';
const SAVE_FAILED = 'This could not be saved. Please try again.';
const NOTE_FAILED = 'Not saved yet';
/** A live region would do nothing on iPhone, and both would speak twice on Android. */
const say = (words: string) => AccessibilityInfo.announceForAccessibility(words);
const STAR_MS = 400;

/** The page has gone, so its own "not saved" line cannot be seen. */
function offerRetry(duaId: string, text: string) {
  Alert.alert(
    'Your note was not saved',
    'The words you just wrote on this dua are not on your phone yet. Try again before you close the app.',
    [
      { text: 'Discard', style: 'destructive' },
      {
        text: 'Try again',
        onPress: () => setDuaNote(duaId, text).catch(() => offerRetry(duaId, text)),
      },
    ],
    { cancelable: false },
  );
}

interface KeptPanelProps {
  duaId: string;
  topicId: string;
  /** Only the button. The note and "answered" stay on the dua's own page. */
  compact?: boolean;
}

/**
 * Keep a dua, with a private note. Give it `key={duaId}`: it saves a waiting
 * note as it unmounts, so the note always lands on the dua it was written for.
 */
export function KeptPanel({ duaId, topicId, compact = false }: KeptPanelProps) {
  const [status, setStatus] = useState<'loading' | 'failed' | 'ready'>('loading');
  const [kept, setKept] = useState(false);
  const [justKept, setJustKept] = useState(false);
  const [answered, setAnswered] = useState(false);
  const [note, setNote] = useState('');
  const [noteFailed, setNoteFailed] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  /** The latest words, and whether they still need saving. */
  const draft = useRef({ text: '', waiting: false });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busy = useRef(false);
  /** Counts taps, so a read that began before one cannot undo what it shows. */
  const changes = useRef(0);
  const mounted = useRef(true);
  const navigation = useContext(NavigationContext);
  const light = useFadeOnChange(justKept ? 'kept' : '', STAR_MS);

  const stopTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const saveNote = useCallback(async () => {
    stopTimer();
    if (!draft.current.waiting) return;
    const { text } = draft.current;
    draft.current.waiting = false;
    try {
      await setDuaNote(duaId, text);
      if (mounted.current) setNoteFailed(false);
    } catch {
      if (draft.current.text !== text) return; // newer words have their own save
      draft.current.waiting = true;
      if (mounted.current) {
        setNoteFailed(true);
        say(NOTE_FAILED);
      } else offerRetry(duaId, text);
    }
  }, [duaId]);

  const load = useCallback(async (quietly = false) => {
    if (!quietly) setStatus('loading');
    const before = changes.current;
    try {
      const row = (await getKeptDuas()).find((r) => r.duaId === duaId);
      if (!mounted.current || changes.current !== before) return;
      draft.current = { text: row?.note ?? '', waiting: false };
      setKept(!!row);
      setNote(row?.note ?? '');
      setAnswered(row?.answered ?? false);
      setStatus('ready');
    } catch {
      if (mounted.current && !quietly) {
        setStatus('failed');
        say(LOAD_FAILED);
      }
    }
  }, [duaId]);

  useEffect(() => {
    mounted.current = true;
    load();
    const app = AppState.addEventListener('change', (state) => {
      if (state !== 'active') saveNote();
    });
    return () => {
      mounted.current = false;
      app.remove();
      saveNote();
    };
  }, [load, saveNote]);

  // Another page may have kept, removed or changed it. The full panel never
  // reloads: that would replace words still being typed.
  useEffect(() => {
    if (!compact) return;
    return navigation?.addListener('focus', () => {
      if (!busy.current) load(true);
    });
  }, [compact, navigation, load]);

  // The page stays mounted while it slides away, so by the time it unmounts
  // My duas has already read the old note. This runs before the page changes.
  useEffect(() => navigation?.addListener('beforeRemove', saveNote), [navigation, saveNote]);

  /** Shows a change at once, saves it, and puts it back if that fails. */
  const change = async (show: () => void, save: () => Promise<void>, undo: () => void) => {
    if (busy.current) return;
    busy.current = true;
    changes.current += 1;
    setSaveFailed(false);
    show();
    try {
      await save();
    } catch {
      if (mounted.current) {
        undo();
        setSaveFailed(true);
        say(SAVE_FAILED);
      }
    } finally {
      busy.current = false;
    }
  };

  const keep = () =>
    change(
      () => {
        setKept(true);
        setJustKept(true);
        setNoteFailed(false);
        HapticsService.impactAsync('LIGHT');
      },
      async () => {
        await keepDua(duaId, topicId);
        // Words typed while an earlier try was failing have no row to be in yet.
        draft.current.waiting = draft.current.text !== '';
        saveNote();
      },
      () => {
        setKept(false);
        setJustKept(false);
      },
    );

  const remove = () => {
    const before = { ...draft.current };
    const wasAnswered = answered;
    return change(
      () => {
        stopTimer();
        draft.current = { text: '', waiting: false };
        setKept(false);
        setJustKept(false);
        setNote('');
        setNoteFailed(false);
        setAnswered(false);
      },
      () => removeKeptDua(duaId),
      () => {
        draft.current = before;
        setKept(true);
        setNote(before.text);
        setAnswered(wasAnswered);
        saveNote();
      },
    );
  };

  const askToRemove = () => {
    if (draft.current.text.trim() === '') {
      remove();
      return;
    }
    Alert.alert('Remove this dua?', 'Your private note will be deleted too.', [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: remove },
    ]);
  };

  const toggleAnswered = () =>
    change(
      () => setAnswered(!answered),
      () => setDuaAnswered(duaId, !answered),
      () => setAnswered(answered),
    );

  const write = (text: string) => {
    setNote(text);
    draft.current = { text, waiting: true };
    stopTimer();
    timer.current = setTimeout(saveNote, NOTE_PAUSE_MS);
  };

  if (status === 'failed') {
    return (
      <View style={styles.wrap}>
        <Text style={styles.message}>
          {LOAD_FAILED}
        </Text>
        <QuietButton label="Try again" onPress={() => load()} />
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      {kept ? (
        <PressScale
          onPress={askToRemove}
          style={[styles.button, styles.quiet]}
          accessibilityRole="button"
          accessibilityState={{ selected: true }}
          accessibilityHint="Removes it from My duas"
        >
          <Animated.View
            testID="kept-star"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{
              opacity: light,
              transform: [
                {
                  scale:
                    typeof light === 'number'
                      ? 1
                      : light.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }),
                },
              ],
            }}
          >
            <Ionicons name="star" size={18} color={Colors.accent.light} />
          </Animated.View>
          <Text style={styles.quietText}>Kept in My duas</Text>
        </PressScale>
      ) : (
        <PressScale
          onPress={keep}
          disabled={status === 'loading'}
          style={[styles.button, styles.main]}
          accessibilityRole="button"
          accessibilityState={{ disabled: status === 'loading' }}
        >
          <Text style={styles.mainText}>Keep this dua</Text>
        </PressScale>
      )}

      {saveFailed && (
        <Text style={styles.message}>
          {SAVE_FAILED}
        </Text>
      )}

      {kept && !compact && (
        <>
          <Text style={styles.label}>In your own words (private)</Text>
          <TextInput
            style={styles.note}
            value={note}
            onChangeText={write}
            multiline
            textAlignVertical="top"
            placeholder="What are you asking for?"
            placeholderTextColor={Colors.text.muted}
            accessibilityLabel="In your own words (private)"
            autoComplete="off"
            importantForAutofill="no"
          />
          {noteFailed && (
            <View style={styles.failed}>
              <Text style={styles.message}>
                {NOTE_FAILED}
              </Text>
              <QuietButton label="Try again" onPress={saveNote} />
            </View>
          )}
          <QuietButton
            label={answered ? 'Answered, alhamdulillah' : 'Mark as answered'}
            selected={answered}
            onPress={toggleAnswered}
          />
        </>
      )}
    </View>
  );
}

interface QuietButtonProps {
  label: string;
  selected?: boolean;
  onPress: () => void;
}

function QuietButton({ label, selected, onPress }: QuietButtonProps) {
  return (
    <PressScale
      onPress={onPress}
      style={[styles.button, styles.quiet]}
      accessibilityRole="button"
      accessibilityState={selected === undefined ? undefined : { selected }}
    >
      <Text style={styles.quietText}>{label}</Text>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.md },
  button: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.xxl,
  },
  main: { backgroundColor: Colors.accent.primary },
  mainText: {
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.body,
    fontWeight: '700',
    textAlign: 'center',
    color: Colors.background.primary,
  },
  quiet: { borderWidth: 1, borderColor: NeedArch.frame },
  quietText: {
    flexShrink: 1,
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.body,
    fontWeight: '600',
    textAlign: 'center',
    color: Colors.accent.light,
  },
  label: {
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.small,
    fontWeight: '700',
    color: Colors.accent.primary,
  },
  note: {
    minHeight: 96,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: NeedArch.frame,
    backgroundColor: Colors.background.secondary,
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.body,
    lineHeight: 24,
    color: Colors.text.primary,
  },
  failed: { gap: Spacing.sm },
  message: {
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.small,
    lineHeight: 21,
    color: Colors.text.primary,
  },
});
