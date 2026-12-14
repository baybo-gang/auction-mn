import React from 'react';
import { Feather } from '@expo/vector-icons';
import { Image, StyleSheet, Text, View } from 'react-native';
import { radii, spacing, typography } from '../constants/theme';
import { useUi } from '../context/UiContext';
import {
  extractPhoneNumberParts,
  extractPlateParts,
  getPhoneCarrierMeta,
  maskContactPhone,
} from '../utils/specialListings';

const CONTACT_PILL = '#7E95A8';
const PLATE_ACCENT = '#44BEE8';
const PLATE_SOYOMBO = require('../../assets/plates/soyombo_custom.png');
const CARRIER_LOGO_DIMENSIONS = {
  tile: { width: 34, height: 34 },
  hero: { width: 44, height: 44 },
  filter: { width: 38, height: 38 },
};

const isPlateListing = item => {
  if (item?.category === 'plates') {
    return true;
  }

  if (item?.category === 'numbers') {
    return false;
  }

  const parts = extractPlateParts(item?.title || item);
  return parts.digits.length === 4 && `${parts.letters || ''}`.replace(/\s/g, '').length >= 2;
};

export function CarrierLogo({ carrier, size = 'tile' }) {
  const frame = carrier.logoSize?.[size] || CARRIER_LOGO_DIMENSIONS[size] || CARRIER_LOGO_DIMENSIONS.tile;

  if (carrier.logo) {
    return (
      <Image
        source={carrier.logo}
        resizeMode="contain"
        style={[styles.carrierLogoImage, frame]}
      />
    );
  }

  return <Feather name="phone-call" size={frame.width - 18} color={carrier.tint} />;
}

function SpecialLogo({ carrier, size = 'tile' }) {
  return <CarrierLogo carrier={carrier} size={size} />;
}

function PhoneHeadline({ title, colors, size = 'tile', style, density = 'regular' }) {
  const parts = extractPhoneNumberParts(title);
  const compact = size === 'tile';
  const dense = density === 'compact';

  return (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.75}
      style={[
        styles.phoneValue,
        { color: colors.text },
        compact && styles.phoneValueCompact,
        compact && dense && styles.phoneValueDenseCompact,
        style,
      ]}
    >
      {parts.display || title}
    </Text>
  );
}

function PlateNumberChip({ title, size = 'tile', density = 'regular', inline = false }) {
  const parts = extractPlateParts(title);
  const compact = size === 'tile';
  const dense = density === 'compact';
  const digits = parts.digits || '----';
  const letters = `${parts.letters || '***'}`.toUpperCase().replace(/\s+/g, '');

  return (
    <View
      style={[
        styles.plateChip,
        compact ? styles.plateChipCompact : styles.plateChipHero,
        compact && dense && styles.plateChipDenseCompact,
        inline && styles.plateChipInline,
      ]}
    >
      <View style={[compact ? styles.plateBadgeCompact : styles.plateBadgeHero, compact && dense && styles.plateBadgeDenseCompact]}>
        <Image
          source={PLATE_SOYOMBO}
          resizeMode="contain"
          style={[compact ? styles.plateBadgeIconCompact : styles.plateBadgeIconHero, compact && dense && styles.plateBadgeIconDenseCompact]}
        />
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.plateDigits, compact ? styles.plateDigitsCompact : styles.plateDigitsHero, compact && dense && styles.plateDigitsDenseCompact]}>
        {digits}
      </Text>
      <View style={[styles.plateMngBadge, compact ? styles.plateMngBadgeCompact : styles.plateMngBadgeHero, compact && dense && styles.plateMngBadgeDenseCompact]}>
        <Text style={[styles.plateMngText, compact ? styles.plateMngTextCompact : styles.plateMngTextHero, compact && dense && styles.plateMngTextDenseCompact]}>
          MNG
        </Text>
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.plateLetters, compact ? styles.plateLettersCompact : styles.plateLettersHero, compact && dense && styles.plateLettersDenseCompact]}>
        {letters}
      </Text>
    </View>
  );
}

function MetaPill({ colors, icon, text }) {
  if (!text) return null;

  return (
    <View style={[styles.metaPill, { backgroundColor: CONTACT_PILL }]}>
      <Feather name={icon} size={11} color={colors.white} />
      <Text style={[styles.metaPillText, { color: colors.white }]}>{text}</Text>
    </View>
  );
}

function TileFooter({ priceLabel, metaLabel, colors, density = 'regular', placement = 'bottom' }) {
  if (!priceLabel && !metaLabel) return null;
  const dense = density === 'compact';
  const side = placement === 'side';

  return (
    <View style={[styles.tileFooter, !priceLabel && styles.tileFooterEnd, side && styles.tileFooterSide]}>
      {priceLabel ? (
        <Text numberOfLines={1} style={[styles.tilePrice, styles.tileFooterPrice, dense && styles.tileFooterPriceDense, side && styles.tileFooterPriceSide, { color: colors.text }]}>
          {priceLabel}
        </Text>
      ) : null}
      {metaLabel ? (
        <View style={[styles.tileFooterMeta, side && styles.tileFooterMetaSide]}>
          <Feather name="clock" size={side ? 10 : 11} color={colors.textMuted} />
          <Text numberOfLines={side ? undefined : 1} style={[styles.tileMetaText, styles.tileFooterMetaText, dense && styles.tileFooterMetaTextDense, side && styles.tileFooterMetaTextSide, { color: colors.textMuted }]}>
            {metaLabel}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function TileLayout({ item, priceLabel, metaLabel, colors, density = 'regular', metaPlacement = 'bottom' }) {
  const isPlate = isPlateListing(item);
  const carrier = getPhoneCarrierMeta(item.title);
  const sideMeta = metaPlacement === 'side';

  if (isPlate) {
    const compactPlate = density === 'compact';
    return (
      <View style={[styles.tileShell, sideMeta && styles.tileShellSide, { backgroundColor: colors.surface, borderColor: colors.stroke }]}>
        <View style={[styles.tilePlateLead, compactPlate && styles.tilePlateLeadCompact, sideMeta && styles.tilePlateLeadSide]}>
          <PlateNumberChip title={item.title} size="tile" density={density} inline={compactPlate || sideMeta} />
        </View>
        <TileFooter priceLabel={priceLabel} metaLabel={metaLabel} colors={colors} density={density} placement={metaPlacement} />
      </View>
    );
  }

  return (
    <View style={[styles.tileShell, sideMeta && styles.tileShellSide, { backgroundColor: colors.surface, borderColor: colors.stroke }]}>
      <View style={[styles.tilePhoneHeader, sideMeta && styles.tilePhoneHeaderSide]}>
        <View style={[styles.tileLogoWrap, { backgroundColor: colors.white, borderColor: colors.stroke }, styles.tilePhoneLogoWrap]}>
          <SpecialLogo carrier={carrier} />
        </View>
        <PhoneHeadline title={item.title} colors={colors} style={[styles.tilePhoneValue, sideMeta && styles.tilePhoneValueSide]} density={density} />
      </View>
      <TileFooter priceLabel={priceLabel} metaLabel={metaLabel} colors={colors} density={density} placement={metaPlacement} />
    </View>
  );
}

function HeroLayout({ item, priceLabel, metaLabel, contact, colors, language }) {
  const isPlate = isPlateListing(item);
  const carrier = getPhoneCarrierMeta(item.title);
  const isMn = language === 'mn';
  const copy = isMn
    ? {
        phoneTitle: 'Тусгай дугаар',
        phoneBody: 'Операторын салбар дээр шилжүүлнэ',
        plateTitle: 'Авто машины дугаар',
        plateBody: 'Улсын бүртгэлээр шилжүүлнэ',
        price: 'Үнэ',
      }
    : {
        phoneTitle: 'Premium number',
        phoneBody: 'Transferred at operator branch',
        plateTitle: 'Car plate',
        plateBody: 'Transferred with registration',
        price: 'Price',
      };

  if (isPlate) {
    return (
      <View style={[styles.heroShell, { backgroundColor: colors.surface, borderColor: colors.stroke }]}>
        <View style={styles.plateHeroHeader}>
          <View style={styles.heroHeaderCopy}>
            <Text style={[styles.heroEyebrow, { color: PLATE_ACCENT }]}>{copy.plateTitle}</Text>
            <Text style={[styles.heroCaption, { color: colors.textMuted }]}>{copy.plateBody}</Text>
          </View>
          {priceLabel ? (
            <View style={[styles.heroPriceWrap, { backgroundColor: colors.surfaceAlt }]}>
              <Text style={[styles.heroPriceLabel, { color: colors.textMuted }]}>{copy.price}</Text>
              <Text style={[styles.heroPriceValue, { color: colors.text }]}>{priceLabel}</Text>
            </View>
          ) : null}
        </View>

        <PlateNumberChip title={item.title} size="hero" />

        <View style={styles.heroStats}>
          <MetaPill colors={colors} icon="phone" text={contact} />
          {metaLabel ? (
            <View style={[styles.heroInfoPill, { backgroundColor: colors.surfaceAlt }]}>
              <Feather name="clock" size={13} color={colors.textMuted} />
              <Text style={[styles.heroInfoText, { color: colors.text }]}>{metaLabel}</Text>
            </View>
          ) : null}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.heroShell, { backgroundColor: colors.surface, borderColor: colors.stroke }]}>
      <View style={styles.heroTopRow}>
        <View style={[styles.heroLogoWrap, { backgroundColor: colors.white, borderColor: colors.stroke }, styles.heroPhoneLogoWrap]}>
          <SpecialLogo carrier={carrier} size="hero" />
        </View>

        <View style={styles.heroHeaderCopy}>
          <Text style={[styles.heroEyebrow, { color: carrier.tint }]}>{copy.phoneTitle}</Text>
          <Text style={[styles.heroCaption, { color: colors.textMuted }]}>{copy.phoneBody}</Text>
        </View>
      </View>

      <View style={styles.heroPrimaryRow}>
        <View style={styles.heroLead}>
          <PhoneHeadline title={item.title} colors={colors} size="hero" />
        </View>
        {priceLabel ? (
          <View style={[styles.heroPriceWrap, { backgroundColor: colors.surfaceAlt }]}>
            <Text style={[styles.heroPriceLabel, { color: colors.textMuted }]}>{copy.price}</Text>
            <Text style={[styles.heroPriceValue, { color: colors.text }]}>{priceLabel}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.heroStats}>
        {metaLabel ? (
          <View style={[styles.heroInfoPill, { backgroundColor: colors.surfaceAlt }]}>
            <Feather name="clock" size={13} color={colors.textMuted} />
            <Text style={[styles.heroInfoText, { color: colors.text }]}>{metaLabel}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

export default function SpecialListingPreview({
  item,
  ownerPhone,
  priceLabel,
  metaLabel,
  variant = 'tile',
  density = 'regular',
  metaPlacement = 'bottom',
}) {
  const { colors, language } = useUi();
  const contact = maskContactPhone(ownerPhone);

  if (variant === 'hero') {
    return (
      <HeroLayout
        item={item}
        priceLabel={priceLabel}
        metaLabel={metaLabel}
        contact={contact}
        colors={colors}
        language={language}
      />
    );
  }

  return (
    <TileLayout
      item={item}
      priceLabel={priceLabel}
      metaLabel={metaLabel}
      colors={colors}
      density={density}
      metaPlacement={metaPlacement}
    />
  );
}

const styles = StyleSheet.create({
  carrierLogoImage: {
    alignSelf: 'center',
  },
  tileShell: {
    width: '100%',
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.s3,
    minHeight: 120,
    justifyContent: 'space-between',
    gap: spacing.s3,
  },
  tileShellSide: {
    minHeight: 88,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s2,
  },
  tileLogoWrap: {
    width: 48,
    height: 48,
    borderRadius: radii.xl,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  tilePhoneLogoWrap: {
    width: 58,
    height: 46,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.s1,
  },
  tilePhoneHeader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s3,
  },
  tilePhoneHeaderSide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    minWidth: 0,
  },
  tilePhoneValue: {
    width: '100%',
    textAlign: 'center',
  },
  tilePhoneValueSide: {
    flex: 1,
    width: 'auto',
    textAlign: 'left',
  },
  tilePlateLead: {
    flex: 1,
    justifyContent: 'center',
  },
  tilePlateLeadCompact: {
    alignItems: 'center',
  },
  tilePlateLeadSide: {
    alignItems: 'flex-start',
    minWidth: 0,
  },
  tileBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
    minWidth: 0,
  },
  tileBodyCol: {
    flex: 1,
    flexDirection: 'column',
    gap: spacing.s1,
    minWidth: 0,
  },
  tileBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
    flexWrap: 'wrap',
  },
  tileLead: {
    flex: 1,
    minWidth: 0,
    gap: spacing.s1,
  },
  tileHeadlineRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.s3,
  },
  plateInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
    flexWrap: 'nowrap',
  },
  plateInlineDigits: {
    fontWeight: '700',
    fontSize: typography.heading.fontSize,
    lineHeight: 26,
    letterSpacing: -1,
  },
  plateInlineLetters: {
    fontWeight: '700',
    fontSize: typography.heading.fontSize,
    lineHeight: 26,
    letterSpacing: -0.5,
  },
  plateMngTextInline: {
    color: '#333333',
    fontWeight: '700',
    fontSize: typography.caption.fontSize,
    lineHeight: 11,
  },
  phoneValue: {
    ...typography.display,
    fontSize: typography.display.fontSize,
    lineHeight: 34,
    letterSpacing: -0.6,
  },
  phoneValueCompact: {
    fontSize: typography.heading.fontSize,
    lineHeight: 24,
  },
  phoneValueDenseCompact: {
    fontSize: typography.title.fontSize,
    lineHeight: 21,
  },
  tilePrice: {
    ...typography.title,
    fontSize: typography.title.fontSize,
    lineHeight: 21,
  },
  tileSaleText: {
    ...typography.caption,
    fontWeight: '500',
  },
  tileMetaColumn: {
    width: 94,
    gap: spacing.s1,
    alignItems: 'flex-start',
  },
  metaPill: {
    minHeight: 30,
    borderRadius: radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
    paddingHorizontal: spacing.s3,
  },
  metaPillText: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
  tileMetaText: {
    ...typography.caption,
    fontWeight: '500',
  },
  tileFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.s2,
    minWidth: 0,
  },
  tileFooterEnd: {
    justifyContent: 'flex-end',
  },
  tileFooterSide: {
    flexShrink: 0,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'column',
    gap: spacing.s1,
    width: 112,
    minWidth: 112,
  },
  tileFooterPrice: {
    flexShrink: 1,
    fontSize: typography.body.fontSize,
    lineHeight: 19,
  },
  tileFooterPriceDense: {
    fontSize: typography.caption.fontSize,
    lineHeight: 17,
  },
  tileFooterPriceSide: {
    width: '100%',
    fontSize: typography.heading.fontSize,
    lineHeight: 23,
    textAlign: 'center',
  },
  tileFooterMeta: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.s1,
  },
  tileFooterMetaSide: {
    flex: 0,
    width: '100%',
    minWidth: 0,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    gap: spacing.s1,
  },
  tileFooterMetaText: {
    flexShrink: 1,
    textAlign: 'right',
  },
  tileFooterMetaTextDense: {
    fontSize: typography.caption.fontSize,
  },
  tileFooterMetaTextSide: {
    width: '100%',
    fontSize: typography.caption.fontSize,
    lineHeight: 16,
    textAlign: 'center',
  },
  tileSaveAction: {
    width: 34,
    height: 34,
    borderRadius: radii.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  plateTileShell: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.s3,
    gap: spacing.s3,
  },
  plateTileHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.s3,
  },
  plateTileCopy: {
    flex: 1,
    gap: spacing.s1,
  },
  plateTileLabel: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
  plateTilePrice: {
    ...typography.title,
    fontSize: typography.title.fontSize,
    lineHeight: 22,
  },
  plateTileFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.s3,
  },
  plateTileMeta: {
    flex: 1,
    minWidth: 0,
    gap: spacing.s1,
  },
  plateTileOuter: {
    borderWidth: 1,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.s3,
    paddingVertical: spacing.s3,
    gap: spacing.s1,
  },
  plateChipOuterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: spacing.s2,
  },
  plateChipSideInfo: {
    minWidth: 64,
    flexShrink: 0,
    flexDirection: 'column',
    gap: spacing.s1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plateChipSidePrice: {
    textAlign: 'center',
  },
  plateChipSideMeta: {
    textAlign: 'center',
  },
  plateChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s1,
    borderWidth: 2,
    borderColor: '#1A1A1A',
    borderRadius: radii.sm,
    backgroundColor: '#FFFFFF',
    paddingVertical: spacing.s1,
    paddingHorizontal: spacing.s1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 3,
    elevation: 3,
  },
  plateChip: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#1A1A1A',
    borderRadius: radii.sm,
    paddingVertical: spacing.s1,
    paddingHorizontal: spacing.s2,
    gap: spacing.s1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 3,
    elevation: 3,
  },
  plateChipCompact: {
    minHeight: 48,
  },
  plateChipDenseCompact: {
    minHeight: 44,
    paddingVertical: spacing.s1,
    paddingHorizontal: spacing.s1,
    gap: spacing.s1,
  },
  plateChipInline: {
    width: 'auto',
    maxWidth: '100%',
  },
  plateChipHero: {
    minHeight: 72,
  },
  plateBadgeCompact: {
    width: 28,
    height: 28,
    borderRadius: radii.sm,
    backgroundColor: '#FFF0F0',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  plateBadgeHero: {
    width: 42,
    height: 42,
    borderRadius: radii.sm,
    backgroundColor: '#FFF0F0',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  plateBadgeIconCompact: {
    width: 18,
    height: 22,
  },
  plateBadgeDenseCompact: {
    width: 26,
    height: 26,
  },
  plateBadgeIconDenseCompact: {
    width: 16,
    height: 20,
  },
  plateBadgeIconHero: {
    width: 28,
    height: 34,
  },
  plateDigits: {
    color: '#111111',
    fontWeight: '700',
    letterSpacing: -1,
  },
  plateDigitsCompact: {
    fontSize: typography.heading.fontSize,
    lineHeight: 26,
  },
  plateDigitsDenseCompact: {
    fontSize: typography.heading.fontSize,
    lineHeight: 22,
  },
  plateDigitsHero: {
    fontSize: typography.display.fontSize,
    lineHeight: 40,
  },
  plateMngBadge: {
    borderRadius: radii.pill,
    borderWidth: 1.2,
    borderColor: '#555555',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    minWidth: 32,
    height: 18,
    paddingHorizontal: spacing.s1,
  },
  plateMngBadgeCompact: {
    minWidth: 32,
    height: 18,
    paddingHorizontal: spacing.s1,
  },
  plateMngBadgeDenseCompact: {
    minWidth: 30,
    height: 17,
    paddingHorizontal: spacing.s1,
  },
  plateMngBadgeHero: {
    minWidth: 48,
    height: 26,
    paddingHorizontal: spacing.s2,
  },
  plateMngText: {
    color: '#333333',
    fontWeight: '700',
  },
  plateMngTextCompact: {
    fontSize: typography.caption.fontSize,
    lineHeight: 11,
  },
  plateMngTextDenseCompact: {
    fontSize: typography.caption.fontSize,
    lineHeight: 10,
  },
  plateMngTextHero: {
    fontSize: typography.caption.fontSize,
    lineHeight: 15,
  },
  plateLetters: {
    color: '#111111',
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  plateLettersCompact: {
    fontSize: typography.heading.fontSize,
    lineHeight: 26,
  },
  plateLettersDenseCompact: {
    fontSize: typography.heading.fontSize,
    lineHeight: 22,
  },
  plateLettersHero: {
    fontSize: typography.display.fontSize,
    lineHeight: 40,
  },
  heroShell: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.s4,
    gap: spacing.s4,
  },
  plateHeroHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.s3,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
  },
  heroLogoWrap: {
    width: 58,
    height: 58,
    borderRadius: radii.xl,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroPhoneLogoWrap: {
    width: 74,
    height: 58,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.s2,
  },
  heroHeaderCopy: {
    flex: 1,
    gap: spacing.s1,
  },
  heroEyebrow: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
  heroCaption: {
    ...typography.caption,
  },
  heroPrimaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.s3,
  },
  heroLead: {
    flex: 1,
    minWidth: 180,
  },
  heroPriceWrap: {
    minWidth: 120,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.s4,
    paddingVertical: spacing.s3,
    gap: spacing.s1,
  },
  heroPriceLabel: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
  heroPriceValue: {
    ...typography.title,
  },
  heroStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s3,
  },
  heroInfoPill: {
    minHeight: 34,
    borderRadius: radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
    paddingHorizontal: spacing.s4,
  },
  heroInfoText: {
    ...typography.caption,
  },
});
