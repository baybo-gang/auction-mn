import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { spacing, typography } from '../constants/theme';
import { useUi } from '../context/UiContext';

const brandMark = require('../../assets/brand-mark.png');

export default function BrandLogo({ size = 28, stacked = false }) {
  const { colors } = useUi();

  return (
    <View style={[styles.row, stacked && styles.stacked]}>
      <Image source={brandMark} style={{ width: size, height: size }} resizeMode="contain" />
      <View style={styles.copy}>
        <Text style={[styles.name, { color: colors.primary, fontSize: stacked ? 20 : 16 }]} numberOfLines={1}>
          auction.mn
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s2,
  },
  stacked: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: spacing.s3,
  },
  copy: {
    alignItems: 'flex-start',
  },
  name: {
    ...typography.title,
    fontWeight: '700',
  },
});
