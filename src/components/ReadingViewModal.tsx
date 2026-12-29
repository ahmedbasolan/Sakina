import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { OptionsSheet } from './OptionsSheet';
import { Colors, Spacing, Typography, BorderRadius } from '../theme/DesignSystem';

export type ReaderViewMode = 'single' | 'page';

interface ReadingViewModalProps {
  isVisible: boolean;
  onClose: () => void;
  viewMode: ReaderViewMode;
  onChangeViewMode: (mode: ReaderViewMode) => void;
  showTranslit: boolean;
  onToggleTranslit: () => void;
  /** Page mode only — mirrors the bottom bar's translation panel toggle.
   *  Omitted in verse mode, where the translation is always on the card and
   *  there is nothing to toggle. */
  showTranslation?: boolean;
  onToggleTranslation?: () => void;
}

const LARGE_TEXT = 1.3;

const Toggle: React.FC<{ value: boolean; onPress: () => void; label?: string }> = ({ value, onPress, label }) => (
  <TouchableOpacity
    onPress={onPress}
    style={[styles.toggleBase, value && styles.toggleActive]}
    hitSlop={{ top: 8, bottom: 8 }}
    accessibilityRole="switch"
    accessibilityLabel={label}
    accessibilityState={{ checked: value }}
  >
    <View style={[styles.toggleThumb, value && styles.toggleThumbActive]} />
  </TouchableOpacity>
);

/** Reading-view picker for the Quran reader — same sheet/overlay language as
 *  Guidance's DisplayPreferencesModal, scoped to just the settings this
 *  screen needs. */
const ReadingViewModal: React.FC<ReadingViewModalProps> = ({
  isVisible,
  onClose,
  viewMode,
  onChangeViewMode,
  showTranslit,
  onToggleTranslit,
  showTranslation,
  onToggleTranslation,
}) => {

  const large = useWindowDimensions().fontScale > LARGE_TEXT;

  return (
    <OptionsSheet visible={isVisible} onClose={onClose}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">READING VIEW</Text>
        <TouchableOpacity
          onPress={onClose}
          style={styles.closeButton}
        hitSlop={{ top: 12, right: 12, bottom: 12, left: 12 }}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <Ionicons name="close" size={24} color={Colors.text.primary} />
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>VIEW</Text>
        <View style={styles.optionsContainer}>
          <TouchableOpacity
            style={[styles.optionButton, large && styles.optionOwnLine, viewMode === 'single' && styles.optionButtonActive]}
            onPress={() => onChangeViewMode('single')}
            accessibilityRole="button"
            accessibilityLabel="Single verse"
            accessibilityState={{ selected: viewMode === 'single' }}
          >
            <Ionicons
              name="document-text-outline"
              size={20}
              color={viewMode === 'single' ? Colors.background.primary : Colors.text.secondary}
            />
            <Text style={[styles.optionText, viewMode === 'single' && styles.optionTextActive]}>
              VERSE
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.optionButton, large && styles.optionOwnLine, viewMode === 'page' && styles.optionButtonActive]}
            onPress={() => onChangeViewMode('page')}
            accessibilityRole="button"
            accessibilityLabel="Whole page"
            accessibilityState={{ selected: viewMode === 'page' }}
          >
            <Ionicons
              name="reorder-four-outline"
              size={20}
              color={viewMode === 'page' ? Colors.background.primary : Colors.text.secondary}
            />
            <Text style={[styles.optionText, viewMode === 'page' && styles.optionTextActive]}>
              PAGE
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Page mode keeps the leaf pure Arabic and puts the English in
          a slide-up panel, so "show translation" is a real setting
          there. In verse mode the translation is always on the card,
          so the row is omitted rather than shown inert. */}
      {onToggleTranslation && (
        <View style={styles.section}>
          <View style={styles.switchRow}>
            <View style={[styles.switchLabelWrap, large && styles.labelOwnLine]}>
              <Text style={[styles.sectionTitle, styles.switchTitle]}>TRANSLATION</Text>
              <Text style={styles.sectionSubtitle}>Show the English for every verse on the page</Text>
            </View>
            <Toggle
              value={!!showTranslation}
              onPress={onToggleTranslation}
              label="Translation"
            />
          </View>
        </View>
      )}

      <View style={styles.section}>
        <View style={styles.switchRow}>
          <View style={[styles.switchLabelWrap, large && styles.labelOwnLine]}>
            <Text style={[styles.sectionTitle, styles.switchTitle]}>TRANSLITERATION</Text>
            <Text style={styles.sectionSubtitle}>Show phonetics between Arabic and translation</Text>
          </View>
          <Toggle
            value={showTranslit}
            onPress={onToggleTranslit}
            label="Transliteration"
          />
        </View>
      </View>

      <TouchableOpacity
        style={styles.doneButton}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Done"
      >
        <Text style={styles.doneButtonText}>DONE</Text>
      </TouchableOpacity>
    </OptionsSheet>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xxl,
  },
  title: {
    fontSize: Typography.sizes.small,
    fontWeight: '700',
    color: Colors.accent.primary,
    letterSpacing: 2,
  },
  closeButton: {
    padding: Spacing.xs,
  },
  section: {
    marginBottom: Spacing.xxl,
  },
  sectionTitle: {
    fontSize: Typography.sizes.detail,
    fontWeight: '700',
    color: Colors.text.secondary,
    letterSpacing: 1.5,
    marginBottom: Spacing.md,
  },
  sectionSubtitle: {
    fontSize: Typography.sizes.detail,
    color: Colors.text.muted,
  },
  // Toggle-row titles sit directly above their own subtitle, so they need a much
  // tighter gap than standalone section headers (which space to a control below).
  switchTitle: {
    marginBottom: 2,
  },
  switchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  switchLabelWrap: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    paddingRight: Spacing.lg,
  },
  toggleBase: {
    width: 54,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    padding: 3,
  },
  toggleActive: {
    backgroundColor: Colors.accent.primary,
  },
  toggleThumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.text.primary,
    transform: [{ translateX: 0 }],
  },
  toggleThumbActive: {
    transform: [{ translateX: 24 }],
  },
  optionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  // At large text each option, and each label, takes a line of its own.
  labelOwnLine: { flexBasis: '100%', paddingRight: 0, marginBottom: Spacing.sm },
  optionOwnLine: { flexBasis: '100%' },
  optionButton: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    paddingVertical: Spacing.sm,
    minHeight: 54,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: BorderRadius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  optionButtonActive: {
    backgroundColor: Colors.accent.primary,
    borderColor: Colors.accent.primary,
  },
  optionText: {
    fontSize: Typography.sizes.detail,
    fontWeight: '700',
    color: Colors.text.secondary,
    letterSpacing: 1,
  },
  optionTextActive: {
    color: Colors.background.primary,
  },
  doneButton: {
    backgroundColor: Colors.accent.primary,
    minHeight: 54,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.sm,
  },
  doneButtonText: {
    color: Colors.background.primary,
    fontWeight: '800',
    letterSpacing: 1,
    fontSize: Typography.sizes.small,
  },
});

export default ReadingViewModal;
