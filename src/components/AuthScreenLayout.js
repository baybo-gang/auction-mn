import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { sizes, spacing } from '../constants/theme';
import { useUi } from '../context/UiContext';
import { IconButton, TextButton } from './ui';

export default function AuthScreenLayout({ navigation, children, showBack = false, guestAction, scrollRef, onScroll }) {
  const { colors, t } = useUi();
  const { width } = useWindowDimensions();

  return (
    <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={[styles.content, { paddingHorizontal: width >= 600 ? spacing.s5 : spacing.s4 }]}>
          <View style={styles.topBar}>
            {showBack ? (
              <IconButton
                accessibilityLabel={t('auth.back')}
                variant="outline"
                style={styles.backButton}
                onPress={() => navigation.goBack()}
                icon="arrow-left"
              />
            ) : <View style={styles.backPlaceholder} />}
            {guestAction ? (
              <TextButton label={guestAction.label} size="sm" onPress={guestAction.onPress} style={styles.guestButton} />
            ) : null}
          </View>
          <ScrollView
            ref={scrollRef}
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            onScroll={onScroll}
            scrollEventThrottle={16}
          >
            <View style={styles.inner}>
              {children}
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  keyboard: { flex: 1 },
  content: { flex: 1, alignItems: 'center' },
  topBar: {
    width: '100%',
    maxWidth: 480,
    minHeight: sizes.headerHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: { width: sizes.minTouch, height: sizes.minTouch },
  backPlaceholder: { width: sizes.minTouch, height: sizes.minTouch },
  guestButton: { minHeight: sizes.minTouch, justifyContent: 'center', paddingHorizontal: spacing.s2 },
  scroll: { width: '100%', maxWidth: 480, flex: 1 },
  scrollContent: { flexGrow: 1, paddingBottom: spacing.s5 },
  inner: { width: '100%', alignSelf: 'center', gap: spacing.s4, paddingTop: spacing.s4 },
});
