import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BorderRadius, Colors, Spacing } from '../theme/DesignSystem';

interface OptionsSheetProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * The frame of a bottom sheet. The area outside sits beside the sheet, never
 * around it: a touchable around the sheet makes iPhone treat it all as one
 * button, and VoiceOver then cannot reach anything inside.
 */
export function OptionsSheet({ visible, onClose, children }: OptionsSheetProps) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.overlay, { paddingTop: insets.top + Spacing.lg }]}>
        <Pressable
          testID="sheet-backdrop"
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
        <View style={styles.sheet} accessibilityViewIsModal>
          <ScrollView
            bounces={false}
            contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.xl }]}
          >
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.7)', justifyContent: 'flex-end' },
  sheet: {
    flexShrink: 1,
    backgroundColor: Colors.background.secondary,
    borderTopLeftRadius: BorderRadius.xxl,
    borderTopRightRadius: BorderRadius.xxl,
  },
  content: { paddingHorizontal: Spacing.xxl, paddingTop: Spacing.xl },
});
