import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Colors, Spacing, BorderRadius, Typography, MoodColors, Layout } from '../theme/DesignSystem';
import { logServiceError } from '../services/errorLoggingService';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  LayoutAnimation,
  Platform,
  UIManager,
  Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { AnimatedMandala } from '../components/AnimatedMandala';
import { HeaderStars } from '../components/HeaderStars';
import { MainScreenHeader } from '../components/MainScreenHeader';
import { PressScale } from '../components/PressScale';
import {
  getFreeformReflections,
  insertFreeformReflection,
} from '../services/reflectionRepository';
import { RotationEngine } from '../services/rotationEngine';
import { moodHistoryService } from '../services/moodHistoryService';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { MOOD_ICON } from '../constants/moodIcons';
import { Mood } from '../types';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { FreemiumService, PREMIUM_HISTORY_WINDOW_DAYS } from '../services/freemiumService';
import { HistoryWindowNotice } from '../components/HistoryWindowNotice';
import { earliestVisibleTimestamp } from '../utils/historyWindow';
import { JOURNAL_STARTS, journalQuestion } from '../utils/journalPrompt';
import { formatDateYMD } from '../utils/date';
import { moodLabel } from '../constants';

// Legacy-architecture Android requires this opt-in for LayoutAnimation
// (used below for the mood capsule's icon-to-label expand); a no-op if the
// New Architecture already supports it or on iOS.
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// Derived from the design-system source of truth so dot colors always match
// the immersive screens the user is taken to.
const MOOD_COLORS: Record<string, string> = Object.fromEntries(
  Object.entries(MoodColors).map(([k, v]) => [k, v.accent])
);

const MIN_TOUCH = 44;
const PAGE_GRADIENT = ['#3B3D38', '#1B2B3B', '#10233A'] as const; // lantern light falling on a page

// ── Merged entry shape ──────────────────────────────────────────────────
// This screen is reflections only — things the user actually wrote, whether
// freeform (`reflections` table) or attached to a verse while sitting with
// it in Guidance/a Journey (`saved_reflections` where reflection != ''). A
// verse bookmarked with no note attached is a saved verse, not a reflection
// — it lives in the Quran Library's Saved Verses tab instead (see
// LibraryScreen.tsx), same as a verse bookmarked while reading.
interface JournalEntry {
  id: string;
  title: string;
  body: string;
  mood?: string;
  createdAt: number;
  source?: string; // Quran citation — only present for verse-linked entries
}

// ── Entry row ────────────────────────────────────────────────────────
// Memoised: the list is virtualised, so every scroll re-renders the parent.
// `onSelect` is a stable useCallback there, which is what makes the memo hold.
const ReflectionRow = React.memo(function ReflectionRow({
  entry,
  onSelect,
}: { entry: JournalEntry; onSelect: (e: JournalEntry) => void }) {
  const moodIcon = entry.mood ? MOOD_ICON[entry.mood as Mood] : null;
  const date = new Date(entry.createdAt).toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric',
  });

  return (
    <PressScale
      onPress={() => onSelect(entry)}
      style={styles.entryRow}
      accessibilityRole="button"
      accessibilityLabel={`${entry.title}, ${date}. Double tap to open.`}
    >
      <View style={styles.entryTop}>
        <Text style={styles.entryTitle}>{entry.title}</Text>
        {moodIcon && (
          <Ionicons
            name={moodIcon as any}
            size={16}
            color={MOOD_COLORS[entry.mood as string] || Colors.accent.primary}
          />
        )}
      </View>
      <Text style={styles.entryDate}>{date}</Text>
      <Text style={styles.entryPreview} numberOfLines={3}>{entry.body}</Text>
      {entry.source && <Text style={styles.entrySourceText}>{entry.source}</Text>}
    </PressScale>
  );
});

const EntrySeparator = () => <View style={styles.entrySeparator} />;

// ── Reflection detail ────────────────────────────────────────────────
// Read-only — cards weren't tappable at all before, so a viewer that shows
// the untruncated title/body/citation is the fix; editing wasn't requested.
function ReflectionDetailModal({ entry, onClose }: { entry: JournalEntry | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const moodColor = entry?.mood ? (MOOD_COLORS[entry.mood] || Colors.accent.primary) : null;
  const moodIcon = entry?.mood ? MOOD_ICON[entry.mood as Mood] : null;
  const tintColor = moodColor || Colors.accent.primary;

  const formatDate = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  };

  return (
    <Modal visible={!!entry} animationType="none" transparent onRequestClose={onClose}>
      <View style={styles.sheetWrap}>
        <TouchableOpacity
          style={StyleSheet.absoluteFillObject}
          activeOpacity={1}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close reflection"
        />
        {entry && (
          <View style={[styles.sheet, { maxHeight: '80%', paddingBottom: Math.max(insets.bottom, Spacing.lg) + Spacing.sm }]}>
            <LinearGradient
              colors={[`${tintColor}14`, 'transparent']}
              style={[StyleSheet.absoluteFill, { borderTopLeftRadius: BorderRadius.xxl, borderTopRightRadius: BorderRadius.xxl }]}
              pointerEvents="none"
            />
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <View style={styles.detailHeaderLeft}>
                {moodColor && moodIcon && (
                  <View style={[styles.entryMoodBadge, { backgroundColor: `${moodColor}26` }]}>
                    <Ionicons name={moodIcon as any} size={13} color={moodColor} />
                  </View>
                )}
                <Text style={[styles.sheetTitle, { color: tintColor }]} numberOfLines={1}>
                  {entry.title.toUpperCase()}
                </Text>
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={styles.sheetClose}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Ionicons name="close" size={18} color={Colors.text.secondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.entryDate}>{formatDate(entry.createdAt)}</Text>
            <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: Spacing.lg }}>
              <Text style={styles.detailBody}>{entry.body || 'No content was saved for this reflection.'}</Text>
              {entry.source && (
                <View style={[styles.entrySource, { marginTop: Spacing.xl }]}>
                  <Ionicons name="book-outline" size={13} color={`${Colors.accent.primary}B3`} />
                  <Text style={styles.entrySourceText}>{entry.source}</Text>
                </View>
              )}
            </ScrollView>
          </View>
        )}
      </View>
    </Modal>
  );
}

// ── New-reflection sheet ─────────────────────────────────────────────
const SHEET_MOODS = [
  { id: 'Grateful',    label: 'GRATEFUL' },
  { id: 'Hopeful',     label: 'HOPEFUL' },
  { id: 'Calm',        label: 'PEACEFUL' },
  { id: 'Overwhelmed', label: 'OVERWHELMED' },
  { id: 'Tired',       label: 'TIRED' },
  { id: 'Lonely',      label: 'LONELY' },
  { id: 'Sad',         label: 'SAD' },
  { id: 'Angry',       label: 'ANGRY' },
  { id: 'Guilty',      label: 'GUILTY' },
].map((m) => ({ ...m, color: MOOD_COLORS[m.id], icon: MOOD_ICON[m.id as Mood] }));

interface SheetStart {
  title: string;
  mood?: Mood;
}

function NewReflectionModal({ visible, start, onClose, onSave }: {
  visible: boolean;
  start: SheetStart;
  onClose: () => void;
  /** True only once the entry is stored. */
  onSave: (text: string, title: string, mood?: string) => Promise<boolean>;
}) {
  const [titleText, setTitleText] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [selectedMood, setSelectedMood] = useState<string | null>(null);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const startTitle = useRef('');
  const insets = useSafeAreaInsets();
  const bodyRef = useRef<TextInput>(null);
  const reduceMotion = useReduceMotion();

  const activeMood = SHEET_MOODS.find((m) => m.id === selectedMood);
  const themeColor = activeMood?.color || Colors.accent.primary;

  // A start fills an untouched sheet only. Closing the sheet keeps what was
  // written, so a different start must never replace it.
  useEffect(() => {
    if (!visible) return;
    setSaveFailed(false);
    if (bodyText.trim() || (titleText && titleText !== startTitle.current)) return;
    startTitle.current = start.title;
    setTitleText(start.title);
    setSelectedMood(start.mood ?? null);
    // Only on opening: typing must not re-run this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Reclaim vertical space for the title/body inputs while the keyboard is
  // up by collapsing the MOOD row — it's only needed before/after typing;
  // the mood is already visible everywhere else (border, title, Save button
  // all themed to it), so hiding the picker itself loses no information.
  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const onShow = () => {
      if (!reduceMotion) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setKeyboardVisible(true);
    };
    const onHide = () => {
      if (!reduceMotion) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setKeyboardVisible(false);
    };
    const showSub = Keyboard.addListener(showEvt, onShow);
    const hideSub = Keyboard.addListener(hideEvt, onHide);
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [reduceMotion]);

  const handleSelectMood = (id: string) => {
    // easeInEaseOut, not a spring/bounce preset — the capsule's icon→label
    // expand should read as one smooth resize, not settle with an overshoot.
    // Skipped entirely under reduce-motion: the capsule just jumps to its
    // new size instead of resizing.
    if (!reduceMotion) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSelectedMood((prev) => (prev === id ? null : id));
  };

  const handleSave = async () => {
    if (!bodyText.trim() || saving) return;
    setSaving(true);
    setSaveFailed(false);
    const saved = await onSave(bodyText, titleText, selectedMood || undefined);
    setSaving(false);
    if (!saved) {
      setSaveFailed(true);
      return;
    }
    setTitleText('');
    setBodyText('');
    setSelectedMood(null);
    onClose();
  };
  const canSave = !!bodyText.trim() && !saving;
  // The sheet holds still while a save runs: closing it would hide a failure,
  // and words typed meanwhile would be cleared with the saved ones.
  const close = () => {
    if (!saving) onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="none"
      transparent
      onRequestClose={close}
      onShow={() => bodyRef.current?.focus()}
    >
      {/*
        `behavior="padding"` on both platforms is deliberate, not a leftover
        dead ternary — Android's windowSoftInputMode adjustResize does NOT
        apply here because a transparent Modal renders in its own Dialog
        window, separate from the Activity, so nothing repositions this sheet
        unless KeyboardAvoidingView does it itself. (An earlier pass here
        swapped Android to `undefined` on the theory that adjustResize would
        handle it — it doesn't for Modal content, and that left the keyboard
        simply covering the bottom of the sheet with nothing pushing it up.)
        The mood-row illegibility bug was actually caused by animationType
        "slide" racing a setTimeout-delayed auto-focus, not by this line —
        fixed below via animationType="none" and an immediate, un-delayed focus.
      */}
      <KeyboardAvoidingView
        style={styles.sheetWrap}
        behavior="padding"
        keyboardVerticalOffset={0}
      >
        {/* Tappable backdrop — sits behind the sheet */}
        <TouchableOpacity
          style={StyleSheet.absoluteFillObject}
          activeOpacity={1}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Dismiss new reflection"
        />

        <View style={[styles.sheet, { borderColor: `${themeColor}30`, paddingBottom: insets.bottom + Spacing.md }]}>
          <LinearGradient
            colors={[`${themeColor}14`, 'transparent']}
            style={[StyleSheet.absoluteFill, { borderTopLeftRadius: BorderRadius.xxl, borderTopRightRadius: BorderRadius.xxl }]}
            pointerEvents="none"
          />
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: themeColor }]}>NEW REFLECTION</Text>
            <TouchableOpacity
              onPress={close}
              style={styles.sheetClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={18} color={Colors.text.secondary} />
            </TouchableOpacity>
          </View>

          {/* Collapsed while the keyboard is up (see the effect above) to give
              the title/body inputs the space they actually need — the chosen
              mood stays visible everywhere else in the sheet's theming. */}
          {!keyboardVisible && (
            <>
              <Text style={styles.sheetSectionLabel}>MOOD</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.moodChipsRow}
                keyboardShouldPersistTaps="handled"
              >
                {SHEET_MOODS.map((m) => {
                  const active = selectedMood === m.id;
                  return (
                    <TouchableOpacity
                      key={m.id}
                      onPress={() => handleSelectMood(m.id)}
                      activeOpacity={0.85}
                      style={[
                        styles.moodCapsule,
                        {
                          borderColor: active ? m.color : `${m.color}40`,
                          backgroundColor: active ? m.color : `${m.color}1F`,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={m.label}
                      accessibilityState={{ selected: active }}
                    >
                      <Ionicons name={m.icon as any} size={16} color={active ? '#FFFFFF' : m.color} />
                      {active && (
                        <Text style={styles.moodCapsuleLabel}>{m.label}</Text>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </>
          )}

          {/* Inputs in a vertical scroll; Save stays outside this scroll so
              it's always pinned at the bottom of the sheet — which itself
              sits above the keyboard via the KeyboardAvoidingView above —
              instead of requiring a scroll to reach it. */}
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={styles.sheetScrollArea}
            contentContainerStyle={styles.sheetScrollContent}
          >
            <TextInput
              editable={!saving}
              style={[styles.sheetTitleInput, { color: themeColor }]}
              placeholder="TITLE…"
              placeholderTextColor={`${themeColor}55`}
              value={titleText}
              onChangeText={setTitleText}
              returnKeyType="next"
              onSubmitEditing={() => bodyRef.current?.focus()}
              blurOnSubmit={false}
            />
            <TextInput
              editable={!saving}
              ref={bodyRef}
              style={[styles.sheetBodyInput, keyboardVisible && { minHeight: 90 }]}
              placeholder="Write freely — even a few words count"
              placeholderTextColor={`${Colors.text.secondary}59`}
              value={bodyText}
              onChangeText={setBodyText}
              multiline
              textAlignVertical="top"
            />
          </ScrollView>

          {saveFailed && (
            <Text style={styles.saveError} accessibilityRole="alert">
              This could not be saved. Your words are still here. Please try again.
            </Text>
          )}

          <TouchableOpacity
            onPress={handleSave}
            disabled={!canSave}
            activeOpacity={0.9}
            style={[
              styles.sheetSaveBtn,
              { backgroundColor: themeColor, shadowColor: themeColor },
              !canSave && { opacity: 0.4 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Save reflection"
            accessibilityState={{ disabled: !canSave, busy: saving }}
          >
            <Text style={styles.sheetSaveText}>{saving ? 'SAVING…' : 'SAVE REFLECTION'}</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ── Screen ───────────────────────────────────────────────────────────
export default function ReflectionHistoryScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const [reflections, setReflections] = useState<JournalEntry[]>([]);
  // How far back this tier may browse. Read once per load rather than per
  // render so the list and its footer can never disagree about the boundary.
  const [windowDays, setWindowDays] = useState(
    () => FreemiumService.getInstance().getCurrentLimits().historyWindowDays,
  );
  const [todayMood, setTodayMood] = useState<Mood | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [start, setStart] = useState<SheetStart>({ title: '' });
  const [selectedEntry, setSelectedEntry] = useState<JournalEntry | null>(null);

  const beginWith = (next: SheetStart) => {
    setStart(next);
    setShowModal(true);
  };
  const beginToday = () => beginWith({ title: '', mood: todayMood ?? undefined });

  // Stable across renders so React.memo on ReflectionCard is not defeated by a
  // fresh closure on every scroll frame.
  const handleSelect = useCallback((entry: JournalEntry) => setSelectedEntry(entry), []);
  const renderEntry = useCallback(
    ({ item }: { item: JournalEntry }) => <ReflectionRow entry={item} onSelect={handleSelect} />,
    [handleSelect],
  );

  const loadReflections = useCallback(async () => {
    try {
      // Re-read the tier here, not just at mount: a purchase completed in this
      // session must widen the journal without an app restart.
      const days = FreemiumService.getInstance().getCurrentLimits().historyWindowDays;
      setWindowDays(days);
      const since = earliestVisibleTimestamp(days);
      const [freeform, saved] = await Promise.all([
        getFreeformReflections(50, since),
        RotationEngine.getInstance().getSavedReflections(since),
      ]);

      const freeformEntries: JournalEntry[] = freeform.map((r) => ({
        id: r.id,
        title: r.title || 'Reflection',
        body: r.content || '',
        mood: r.mood || undefined,
        createdAt: r.createdAt,
      }));

      // No title is stored for verse-linked reflections — derive one from the
      // mood rather than inventing poetic copy the data doesn't back up.
      // Bookmark-marker rows (reflection === '', saved with no note attached)
      // are excluded entirely — those are saved verses, not reflections, and
      // live in the Quran Library's Saved Verses tab instead.
      const verseEntries: JournalEntry[] = saved
        .filter((r) => r.reflection?.trim())
        .map((r) => ({
          id: r.id,
          title: r.mood ? `${moodLabel(r.mood)} Reflection` : 'Reflection',
          body: r.reflection,
          mood: r.mood,
          createdAt: r.timestamp,
          source: r.source,
        }));

      const merged = [...freeformEntries, ...verseEntries]
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 50);
      setReflections(merged);
    } catch (e) {
      logServiceError('ReflectionHistoryScreen', 'loadReflections', e instanceof Error ? e : new Error(String(e)));
      // Keep whatever is already on screen: a failed reload is not an empty journal.
    }
  }, []);

  // On every focus, not only on mount: this tab stays mounted, so a check-in on
  // Home or a note written in a Journey would otherwise not show until restart.
  // The two loads are separate so one failing cannot hide the other.
  useFocusEffect(
    useCallback(() => {
      loadReflections();
      const now = new Date();
      moodHistoryService
        .getMoodCalendar(now.getFullYear(), now.getMonth())
        .then((days) => setTodayMood(days[formatDateYMD(now)]?.mood ?? null))
        .catch(() => setTodayMood(null));
    }, [loadReflections]),
  );

  const handleSaveReflection = async (text: string, title: string, mood?: string) => {
    try {
      const id = `reflection_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      await insertFreeformReflection(id, title, text, mood);
    } catch (e) {
      logServiceError('ReflectionHistoryScreen', 'saveReflection', e instanceof Error ? e : new Error(String(e)));
      return false;
    }
    loadReflections(); // handles its own errors; the sheet need not wait for it
    return true;
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={Colors.celestialWash}
        style={StyleSheet.absoluteFill}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
      />

      <HeaderStars />
      <View style={styles.mandalaWrap} pointerEvents="none">
        <AnimatedMandala size={270} color={Colors.accent.primary} opacity={0.12} />
      </View>

      {/* FlatList, not ScrollView + .map: every entry used to mount at once, so
          the screen's cost grew with the size of the journal — the one list in
          the app that only ever gets longer. */}
      <FlatList
        data={reflections}
        keyExtractor={(r) => r.id}
        renderItem={renderEntry}
        // Reflection history is unbounded user data, so bound what is mounted.
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={7}
        contentContainerStyle={[styles.listContent, { paddingTop: insets.top + Spacing.lg, paddingBottom: insets.bottom + Layout.tabBarClearance }]}
        showsVerticalScrollIndicator={false}
        ItemSeparatorComponent={EntrySeparator}
        // Only when there is something above it — a window notice under an
        // empty journal explains a boundary the user has not reached.
        ListFooterComponent={
          reflections.length > 0 ? (
            <HistoryWindowNotice
              windowDays={windowDays}
              isPremium={FreemiumService.getInstance().isPremium()}
              premiumWindowDays={PREMIUM_HISTORY_WINDOW_DAYS}
              noun="reflections"
              onUpgrade={() => navigation.navigate('Support')}
            />
          ) : null
        }
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <MainScreenHeader
              eyebrow="BETWEEN YOU AND ALLAH"
              title="Reflections"
              note="Stays on this phone."
            />

            {/* The page is a second, silent way in: screen readers use the button. */}
            <PressScale accessible={false} onPress={beginToday} style={styles.page}>
              <LinearGradient colors={PAGE_GRADIENT} style={StyleSheet.absoluteFill} pointerEvents="none" />
              <Text style={styles.question}>{journalQuestion(todayMood)}</Text>
              <View style={styles.ruledLine} />
              <View style={styles.ruledLine} />
              <PressScale onPress={beginToday} style={styles.startButton} accessibilityRole="button">
                <Text style={styles.startButtonText}>Start writing</Text>
              </PressScale>
            </PressScale>

            <View>
              <Text style={styles.beginLabel}>Or begin with</Text>
              {JOURNAL_STARTS.map(({ key, label, title }, i) => (
                <PressScale
                  key={key}
                  onPress={() => beginWith({ title })}
                  style={[styles.beginRow, i > 0 && styles.hairlineTop]}
                  accessibilityRole="button"
                >
                  <Text style={styles.beginText}>{label}</Text>
                  <MaterialCommunityIcons name="chevron-right" size={22} color={Colors.text.steel} />
                </PressScale>
              ))}
            </View>

            {reflections.length > 0 && (
              <Text style={styles.pastTitle} accessibilityRole="header">Past reflections</Text>
            )}
          </View>
        }
      />

      <NewReflectionModal
        visible={showModal}
        start={start}
        onClose={() => setShowModal(false)}
        onSave={handleSaveReflection}
      />
      <ReflectionDetailModal entry={selectedEntry} onClose={() => setSelectedEntry(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background.primary },

  mandalaWrap: {
    position: 'absolute',
    alignSelf: 'center', top: 15, zIndex: 0,
  },


  listContent: {
    paddingHorizontal: Spacing.xl,
  },
  entrySeparator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.glass.heavy,
  },

  // ── Compose CTA ──────────────────────────────────────────────────

  // ── Entry list ───────────────────────────────────────────────────
  entryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  entryTitle: {
    flex: 1,
    fontSize: Typography.sizes.body,
    fontFamily: Typography.fonts.serif,
    color: Colors.text.primary,
  },
  entryMoodBadge: {
    width: 26, height: 26, borderRadius: 13,
    alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },
  entryDate: {
    fontSize: Typography.sizes.detail - 1,
    color: Colors.text.muted,
    letterSpacing: 0.3,
  },
  entryPreview: {
    fontSize: Typography.sizes.small,
    lineHeight: 21,
    color: Colors.text.secondary,
  },
  entrySource: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  entrySourceText: {
    fontSize: Typography.sizes.small,
    color: Colors.accent.primary,
  },
  detailHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexShrink: 1,
  },
  detailBody: {
    fontSize: Typography.sizes.body - 1,
    color: Colors.text.primary,
    lineHeight: 24,
  },

  // ── Empty state ──────────────────────────────────────────────────

  listHeader: {
    gap: Spacing.xl,
  },
  page: {
    padding: Spacing.xl,
    gap: Spacing.xl,
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
  },
  question: {
    fontSize: Typography.sizes.h1,
    lineHeight: 34,
    fontFamily: Typography.fonts.serif,
    color: Colors.text.primary,
  },
  ruledLine: {
    height: StyleSheet.hairlineWidth,
    marginTop: Spacing.sm,
    backgroundColor: Colors.text.steel,
  },
  startButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.accent.primary,
  },
  startButtonText: {
    fontSize: Typography.sizes.body,
    fontWeight: '700',
    color: Colors.background.primary,
  },
  beginLabel: {
    fontSize: Typography.sizes.small,
    color: Colors.text.secondary,
  },
  beginRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    minHeight: MIN_TOUCH,
    paddingVertical: Spacing.lg,
  },
  beginText: {
    flex: 1,
    fontSize: Typography.sizes.body,
    color: Colors.text.primary,
  },
  hairlineTop: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.glass.heavy,
  },
  pastTitle: {
    fontSize: Typography.sizes.h2,
    fontFamily: Typography.fonts.serif,
    color: Colors.text.primary,
  },
  entryRow: {
    paddingVertical: Spacing.lg,
    gap: Spacing.xs,
  },
  saveError: {
    fontSize: Typography.sizes.small,
    lineHeight: 21,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },
  // ── Bottom sheet ─────────────────────────────────────────────────
  sheetWrap: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  sheet: {
    backgroundColor: Colors.background.secondary,
    borderTopLeftRadius: BorderRadius.xxl,
    borderTopRightRadius: BorderRadius.xxl,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm + 2,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: Colors.accent.muted,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 20,
    maxHeight: '90%',
  },
  // flexGrow: 0 is deliberate, not redundant with flexShrink — pinned here so
  // this ScrollView can never expand past its own content height and leave
  // dead space between the inputs and the Save button below it.
  sheetScrollArea: {
    flexGrow: 0,
    flexShrink: 1,
  },
  sheetScrollContent: {
    paddingBottom: Spacing.sm,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 44, height: 4,
    borderRadius: 2,
    backgroundColor: Colors.glass.heavy,
    marginBottom: Spacing.lg,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xl,
  },
  sheetTitle: {
    fontSize: Typography.sizes.small,
    color: Colors.text.primary,
    fontFamily: Typography.fonts.serif,
    fontWeight: '700',
    letterSpacing: 1.8,
  },
  sheetClose: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: Colors.glass.light,
    alignItems: 'center', justifyContent: 'center',
  },
  sheetSectionLabel: {
    fontSize: Typography.sizes.detail - 2,
    color: Colors.text.muted,
    letterSpacing: 1.8,
    fontWeight: '700',
    marginBottom: Spacing.sm,
  },
  moodChipsRow: {
    gap: Spacing.sm,
    paddingRight: Spacing.xs,
    marginBottom: Spacing.xl,
  },
  // Icon-only circle by default (~36pt, near-square via symmetric padding);
  // gains a label + extra horizontal padding only once selected, and
  // LayoutAnimation (see handleSelectMood) animates that width change.
  moodCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    height: 36,
    paddingHorizontal: Spacing.sm + 2,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  moodCapsuleLabel: {
    fontSize: Typography.sizes.detail,
    fontWeight: '700',
    letterSpacing: 0.5,
    fontFamily: Typography.fonts.serif,
    color: '#FFFFFF',
  },
  sheetTitleInput: {
    fontSize: Typography.sizes.small,
    color: Colors.text.primary,
    fontFamily: Typography.fonts.serif,
    fontWeight: '700',
    letterSpacing: 1.2,
    backgroundColor: Colors.glass.light,
    borderWidth: 1,
    borderColor: Colors.glass.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    marginBottom: Spacing.md,
  },
  sheetBodyInput: {
    minHeight: 140,
    fontSize: Typography.sizes.body - 1,
    color: Colors.text.primary,
    lineHeight: 22,
    backgroundColor: Colors.glass.light,
    borderWidth: 1,
    borderColor: Colors.glass.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    marginBottom: Spacing.md,
  },
  sheetSaveBtn: {
    backgroundColor: Colors.accent.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.sm + 4,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.sm,
    shadowColor: Colors.accent.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  sheetSaveText: {
    fontSize: Typography.sizes.small - 1,
    color: '#1A0F2E',
    fontWeight: '700',
    letterSpacing: 1.4,
  },
});
