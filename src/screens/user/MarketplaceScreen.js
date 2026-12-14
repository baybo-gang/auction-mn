import React, { useDeferredValue, useMemo, useRef, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import {
  Alert,
  Dimensions,
  Image,
  Keyboard,
  LayoutAnimation,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  UIManager,
  View,
  useWindowDimensions,
} from 'react-native';
import AppShell from '../../components/AppShell';
import { AppButton, DismissibleBackdrop, IconButton, PressableSurface, TextButton } from '../../components/ui';
import BrandLogo from '../../components/BrandLogo';
import { CarrierLogo } from '../../components/SpecialListingPreview';
import SpecialListingPreview from '../../components/SpecialListingPreview';
import { CATEGORY_OPTIONS } from '../../constants/options';
import { buttonTokens, radii, spacing, typography } from '../../constants/theme';
import { useAuctionApp } from '../../context/AuctionContext';
import { useUi } from '../../context/UiContext';
import useNow from '../../hooks/useNow';
import { navigateToLogin } from '../../utils/authPrompt';
import { formatCompactCountdown, formatCompactCurrency, formatCurrency } from '../../utils/format';
import { getProductCoverImage } from '../../utils/productImages';
import {
  extractPhoneNumberParts,
  extractPlateParts,
  PHONE_CARRIER_MAP,
  PLATE_REGION_CODES,
  getPhoneCarrierMeta,
  isSpecialListingCategory,
  matchesSpecialListingQuery,
  normalizeSpecialListingSearch,
} from '../../utils/specialListings';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const SORT_OPTIONS = [
  { key: 'ending', icon: 'clock', mn: 'Дуусах', en: 'Ending' },
  { key: 'cheap', icon: 'tag', mn: 'Хямд', en: 'Low price' },
  { key: 'popular', icon: 'trending-up', mn: 'Санал их', en: 'Popular' },
];

SORT_OPTIONS[0].mn = 'Дуусах';
SORT_OPTIONS[1].mn = 'Хямд';
SORT_OPTIONS[2].mn = 'Санал их';

const norm = value => `${value || ''}`.trim().toLowerCase();

const getCategory = id => CATEGORY_OPTIONS.find(item => item.id === id) || CATEGORY_OPTIONS[0];

const getCategoryLabel = (category, language) =>
  category.label?.[language] ||
  category.label?.mn ||
  category.id;

const SPECIAL_CATEGORY_META = {
  id: 'special',
  icon: 'hash',
  tint: '#0F766E',
  label: {
    mn: 'Ð”ÑƒÐ³Ð°Ð°Ñ€',
    en: 'Numbers',
  },
};
SPECIAL_CATEGORY_META.label.mn = 'Дугаар';
const PHONE_PICKER_OPTION_HEIGHT = 46;
const PHONE_PICKER_VERTICAL_OFFSET = 6;
const PHONE_PICKER_MIN_WIDTH = 52;
const PHONE_PICKER_SCREEN_MARGIN = 12;
const PHONE_QUERY_LENGTH = 8;
const MARKETPLACE_GRID_GAP = spacing.s3;
const PHONE_ALL_DIGIT_OPTIONS = ['*', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
const PHONE_DIGIT_PICKER_RULES = {
  generic: {
    0: ['*', '9', '8'],
    1: ['*', '4', '5', '9'],
  },
  mobicom: {
    0: ['*', '9', '8'],
    1: ['*', '4', '5', '9'],
  },
  unitel: {
    0: ['*', '8'],
    1: ['*', '0', '6', '8', '9'],
  },
  skytel: {
    0: ['*', '6', '9'],
    1: ['*', '0', '1', '2', '6', '9'],
  },
  gmobile: {
    0: ['*', '8', '9'],
    1: ['*', '3', '7', '8'],
  },
  ondo: {
    0: ['*', '6'],
    1: ['*', '0', '6'],
    2: ['*', '1', '2', '3', '4', '5'],
  },
  mtc: {
    0: ['*', '7'],
    1: ['*', '0', '2', '7'],
  },
};
const PLATE_SERIES_OPTIONS = ['**', ...PLATE_REGION_CODES];
const PLATE_SUFFIX_OPTIONS = [
  '*', 'А', 'Б', 'В', 'Г',
  'Д', 'Е', 'Ё', 'Ж', 'З',
  'И', 'Й', 'К', 'Л', 'М',
  'Н', 'О', 'Ө', 'П', 'Р',
  'С', 'Т', 'У', 'Ү', 'Ф',
  'Х', 'Ц', 'Ч', 'Ш', 'Щ',
  'Ъ', 'Ы', 'Ь', 'Э', 'Ю',
  'Я',
];

const RARE_CATEGORY_META = {
  id: 'rare',
  icon: 'star',
  tint: '#D97706',
  label: {
    mn: 'Эртний цуглуулга',
    en: 'Antique collection',
  },
};

const VEHICLES_CATEGORY_META = CATEGORY_OPTIONS.find(c => c.id === 'vehicles') || { id: 'vehicles', icon: 'truck', tint: '#374151', label: { mn: 'Машин', en: 'Cars' } };

const MARKETPLACE_CATEGORY_OPTIONS = [
  SPECIAL_CATEGORY_META,
  RARE_CATEGORY_META,
  VEHICLES_CATEGORY_META,
];

const SPECIAL_SUBCATEGORY_OPTIONS = CATEGORY_OPTIONS.filter(item => isSpecialListingCategory(item.id));
const RARE_SUBCATEGORY_OPTIONS = CATEGORY_OPTIONS.filter(item => !isSpecialListingCategory(item.id) && item.id !== 'vehicles');

const getMarketplaceCategory = id =>
  id === SPECIAL_CATEGORY_META.id
    ? SPECIAL_CATEGORY_META
    : id === RARE_CATEGORY_META.id
      ? RARE_CATEGORY_META
      : getCategory(id);

const isSpecialMarketplaceSelection = categoryId =>
  categoryId === SPECIAL_CATEGORY_META.id || isSpecialListingCategory(categoryId);

const isRareMarketplaceSelection = categoryId =>
  categoryId === RARE_CATEGORY_META.id || RARE_SUBCATEGORY_OPTIONS.some(c => c.id === categoryId);

const normalizePhoneSearchQuery = value => `${value || ''}`.replace(/[^0-9*]/g, '').slice(0, PHONE_QUERY_LENGTH);

const getPhoneSearchSegments = value => {
  const chars = normalizePhoneSearchQuery(value).split('');
  return Array.from({ length: PHONE_QUERY_LENGTH }, (_, index) => chars[index] || '');
};

const getPlateSearchSegments = value => {
  const str = `${value || ''}`;
  const digits = str.replace(/[^0-9*]/g, '').slice(0, 4).split('');
  const letters = str.replace(/[^A-Z\u0410-\u042F\u0401\u04E8\u04AE*]/gi, '').toUpperCase();

  return [
    digits[0] || '',
    digits[1] || '',
    digits[2] || '',
    digits[3] || '',
    letters.slice(0, 2),
    letters.slice(2, 3),
  ];
};

const buildPlateSearchQuery = segments => {
  const digits = segments.slice(0, 4).join('').replace(/[^0-9*]/g, '').slice(0, 4);
  const letters = segments
    .slice(4, 6)
    .join('')
    .toUpperCase()
    .replace(/[^A-Z\u0410-\u042F\u0401\u04E8\u04AE*]/gu, '')
    .slice(0, 3);

  if (!digits && !letters) {
    return '';
  }

  return letters ? `${digits} ${letters}`.trim() : digits;
};

const buildPhoneSearchQuery = segments => {
  const normalized = segments.map(segment => (/^[0-9*]$/.test(segment) ? segment : ''));
  let lastDefinedIndex = -1;

  for (let index = normalized.length - 1; index >= 0; index -= 1) {
    if (normalized[index]) {
      lastDefinedIndex = index;
      break;
    }
  }

  if (lastDefinedIndex === -1) {
    return '';
  }

  return normalized
    .slice(0, lastDefinedIndex + 1)
    .map(segment => segment || '*')
    .join('');
};

const getPhoneDigitPickerOptions = (index, carrierId = 'generic') => {
  const carrierRules = PHONE_DIGIT_PICKER_RULES[carrierId] || PHONE_DIGIT_PICKER_RULES.generic;
  return carrierRules[index] || PHONE_ALL_DIGIT_OPTIONS;
};

const applyPhoneCarrierPrefixToQuery = (value, carrierId) => {
  const carrier = PHONE_CARRIER_MAP.find(item => item.id === carrierId);

  if (!carrier?.prefixes?.[0]) {
    return normalizePhoneSearchQuery(value);
  }

  const nextSegments = getPhoneSearchSegments(value);
  const [first = '', second = ''] = carrier.prefixes[0].split('');
  nextSegments[0] = first;
  nextSegments[1] = second;

  return buildPhoneSearchQuery(nextSegments);
};

const getSpecialSearchTokens = query => {
  const normalizedQuery = normalizeSpecialListingSearch(query).slice(0, 12);
  const tokens = [];

  for (const char of normalizedQuery) {
    const lastToken = tokens[tokens.length - 1];
    if (char === '*' && lastToken && /^\*+$/.test(lastToken) && lastToken.length < 2) {
      tokens[tokens.length - 1] = `${lastToken}*`;
      continue;
    }

    tokens.push(char);
    if (tokens.length === 6) {
      break;
    }
  }

  while (tokens.length < 6) {
    tokens.push('*');
  }

  return tokens;
};

const isPhoneListingTitle = title => {
  const digits = extractPhoneNumberParts(title).compact.replace(/\s/g, '');
  return digits.length >= 4;
};

const isPlateListingTitle = title => {
  const parts = extractPlateParts(title);
  return parts.digits.length === 4 && `${parts.letters || ''}`.replace(/\s/g, '').length >= 2;
};

const isRenderableSpecialProduct = product => {
  if (product?.category === 'numbers') {
    return isPhoneListingTitle(product.title);
  }

  if (product?.category === 'plates') {
    return isPlateListingTitle(product.title);
  }

  return false;
};

const isSeedSampleProduct = product =>
  `${product?.id || ''}`.startsWith('sample-') ||
  /^product-(4[7-9]|5[0-9]|6[0-8])$/.test(`${product?.id || ''}`);

const isImageListingProduct = product =>
  !isRenderableSpecialProduct(product) && Boolean(getProductCoverImage(product));

const isFeaturedNumberException = product =>
  product?.category === 'numbers' &&
  `${product.title || ''}`.replace(/\D/g, '') === '94141414';

function ProductArt({ product, category, style, iconSize = 30, styles }) {
  const coverImage = getProductCoverImage(product);

  if (coverImage) {
    return <Image source={{ uri: coverImage }} resizeMode="cover" style={[styles.productImage, style]} />;
  }

  return (
    <View style={[styles.productArtFallback, { backgroundColor: `${category.tint}18` }, style]}>
      <Feather name={category.icon || 'package'} size={iconSize} color={category.tint} />
    </View>
  );
}

function MarketplaceProductTile({ product, owner, now, language, colors, styles, getBidsForProduct, onPress }) {
  const category = getCategory(product.category);
  const bidCount = getBidsForProduct(product.id).length;
  const isSpecialListing = isRenderableSpecialProduct(product);
  if (isSpecialListing) {
    return (
        <PressableSurface style={styles.specialTilePressable} onPress={onPress}>
          <SpecialListingPreview
            item={product}
            ownerPhone={owner?.phone}
            priceLabel={formatCompactCurrency(product.currentPrice)}
            metaPlacement="side"
            metaLabel={product.endAt ? formatCompactCountdown(product.endAt, now) : (language === 'mn' ? 'Хүлээгдэж буй' : 'Pending')}
          />
        </PressableSurface>
    );
  }

  return (
    <PressableSurface
      style={[styles.productTile, { backgroundColor: colors.surface }]}
      onPress={onPress}
    >
      <View style={[styles.productImageWrap, { backgroundColor: colors.surfaceAlt }]}>
        <ProductArt product={product} category={category} style={styles.productImageFrame} styles={styles} />
          {product.buyNowPrice ? (
            <View style={[styles.dealBadge, { backgroundColor: colors.white }]}>
              <Text style={styles.dealBadgeText}>{language === 'mn' ? 'Шууд' : 'Deal'}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.productBody}>
          <Text numberOfLines={2} style={[styles.productTitle, { color: colors.text }]}>{product.title}</Text>
          <View style={styles.priceRow}>
            <Text style={[styles.productPrice, { color: colors.text }]}>{formatCompactCurrency(product.currentPrice)}</Text>
          </View>
        <View style={styles.productMetaRow}>
          <View style={styles.timePill}>
            <Feather name="clock" size={10} color={colors.textMuted} />
            <Text numberOfLines={1} style={[styles.productMetaText, { color: colors.textMuted }]}>
              {product.endAt ? formatCompactCountdown(product.endAt, now) : (language === 'mn' ? 'Эхлээгүй' : 'Pending')}
            </Text>
          </View>
          <View style={styles.bidPill}>
            <Feather name="trending-up" size={10} color={colors.textMuted} />
            <Text numberOfLines={1} style={[styles.productMetaText, { color: colors.textMuted }]}>
              {bidCount} {language === 'mn' ? 'санал' : 'bids'}
            </Text>
          </View>
        </View>
      </View>
    </PressableSurface>
  );
}

function MarketplaceProductSection({
  title,
  actionLabel,
  products,
  now,
  language,
  colors,
  styles,
  getBidsForProduct,
  getUserById,
  navigation,
  onActionPress,
}) {
  if (products.length === 0) return null;

  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
        {actionLabel && onActionPress ? (
          <TextButton label={actionLabel} onPress={onActionPress} />
        ) : null}
      </View>
      <View style={styles.productGrid}>
        {products.map(product => (
          <MarketplaceProductTile
            key={product.id}
            product={product}
            owner={getUserById(product.ownerId)}
            now={now}
            language={language}
            colors={colors}
            styles={styles}
            getBidsForProduct={getBidsForProduct}
            onPress={() => navigation.navigate('ProductDetail', { productId: product.id })}
          />
        ))}
      </View>
    </View>
  );
}

function CarrierFilterRow({ selectedCarrier, onSelect, colors, styles }) {
  const { t } = useUi();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carrierFilterRow}>
      <AppButton
        variant={selectedCarrier === null ? 'secondary' : 'outline'}
        size="sm"
        accessibilityLabel={t('common.all')}
        accessibilityState={{ selected: selectedCarrier === null }}
        onPress={() => onSelect(null)}
      >
        <View style={styles.filterChipContent}>
          <Feather name="phone" size={16} color={selectedCarrier === null ? colors.primary : colors.textMuted} />
          <Text numberOfLines={1} style={[styles.categoryLabel, { color: selectedCarrier === null ? colors.primary : colors.textMuted }]}>
            {t('common.all')}
          </Text>
        </View>
      </AppButton>
      {PHONE_CARRIER_MAP.map(carrier => {
        const active = selectedCarrier === carrier.id;
        return (
          <AppButton
            key={carrier.id}
            variant={active ? 'secondary' : 'outline'}
            size="sm"
            accessibilityLabel={carrier.label}
            accessibilityState={{ selected: active }}
            style={styles.carrierFilterItem}
            onPress={() => onSelect(active ? null : carrier.id)}
          >
            <View style={styles.filterChipContent}>
              <CarrierLogo carrier={carrier} size="filter" />
              <Text style={[styles.categoryLabel, { color: active ? colors.primary : colors.textMuted }]}>
                {carrier.label}
              </Text>
            </View>
          </AppButton>
        );
      })}
    </ScrollView>
  );
}

function SpecialCarrierFilterRow({ selectedCarrier, onSelect, colors, styles, language }) {
  const isMn = language === 'mn';

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.specialCarrierRow}>
      <AppButton
        variant={selectedCarrier === null ? 'secondary' : 'outline'}
        size="sm"
        accessibilityLabel={isMn ? 'Бүгд' : 'All carriers'}
        accessibilityState={{ selected: selectedCarrier === null }}
        onPress={() => onSelect(null)}
      >
        <View style={styles.filterChipContent}>
          <Feather name="phone" size={16} color={selectedCarrier === null ? colors.primary : colors.textMuted} />
          <Text style={[styles.specialCarrierLabel, { color: selectedCarrier === null ? colors.primary : colors.text }]}>
            {isMn ? 'Бүгд' : 'All'}
          </Text>
        </View>
      </AppButton>

      {PHONE_CARRIER_MAP.map(carrier => {
        const active = selectedCarrier === carrier.id;

        return (
          <AppButton
            key={carrier.id}
            variant={active ? 'secondary' : 'outline'}
            size="sm"
            accessibilityLabel={carrier.label}
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(active ? null : carrier.id)}
          >
            <View style={styles.filterChipContent}>
              <CarrierLogo carrier={carrier} size="tile" />
              <Text style={[styles.specialCarrierLabel, { color: active ? colors.primary : colors.text }]}>
                {carrier.label}
              </Text>
            </View>
          </AppButton>
        );
      })}
    </ScrollView>
  );
}

function PhoneDigitPicker({
  visible,
  frame,
  options,
  selectedValue,
  language,
  colors,
  styles,
  onSelect,
  onClose,
}) {
  if (!visible || !frame) {
    return null;
  }

  const screen = Dimensions.get('window');
  const pickerWidth = Math.max(frame.width, PHONE_PICKER_MIN_WIDTH);
  const pickerHeight = options.length * PHONE_PICKER_OPTION_HEIGHT;
  const left = Math.min(
    Math.max(PHONE_PICKER_SCREEN_MARGIN, frame.x + ((frame.width - pickerWidth) / 2)),
    screen.width - pickerWidth - PHONE_PICKER_SCREEN_MARGIN
  );
  const preferredTop = frame.y + frame.height + PHONE_PICKER_VERTICAL_OFFSET;
  const top = preferredTop + pickerHeight > screen.height - PHONE_PICKER_SCREEN_MARGIN
    ? Math.max(PHONE_PICKER_SCREEN_MARGIN, frame.y - pickerHeight - PHONE_PICKER_VERTICAL_OFFSET)
    : preferredTop;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <DismissibleBackdrop
        onPress={onClose}
        accessibilityLabel={language === 'mn' ? 'Цэс хаах' : 'Close picker'}
        style={styles.phoneDigitPickerOverlay}
      >
            <View
              style={[
                styles.phoneDigitPicker,
                {
                  top,
                  left,
                  width: pickerWidth,
                  backgroundColor: colors.surface,
                  borderColor: colors.strokeStrong || colors.stroke,
                },
              ]}
            >
              {options.map((option, optionIndex) => {
                const active = selectedValue === option;

                return (
                  <AppButton
                    key={`${option}-${optionIndex}`}
                    variant={active ? 'secondary' : 'ghost'}
                    size="sm"
                    label={option}
                    accessibilityState={{ selected: active }}
                    style={styles.phoneDigitPickerOption}
                    onPress={() => onSelect(option)}
                  />
                );
              })}
            </View>
      </DismissibleBackdrop>
    </Modal>
  );
}

function PhoneNumberSearchComposer({
  query,
  selectedCarrier,
  language,
  colors,
  styles,
  onCarrierChange,
  onQueryChange,
}) {
  const inputRefs = useRef([]);
  const phoneBackspaceIndexRef = useRef(null);
  const [phonePickerIndex, setPhonePickerIndex] = useState(null);
  const [phonePickerFrame, setPhonePickerFrame] = useState(null);
  const segments = getPhoneSearchSegments(query);
  const detectedCarrierId = getPhoneCarrierMeta(query)?.id;
  const activeCarrierId = selectedCarrier || (detectedCarrierId !== 'generic' ? detectedCarrierId : 'generic');

  const closePhonePicker = () => {
    setPhonePickerIndex(null);
    setPhonePickerFrame(null);
  };

  const openPhonePicker = index => {
    const target = inputRefs.current[index];

    if (typeof target?.measureInWindow === 'function') {
      target.measureInWindow((x, y, width, height) => {
        setPhonePickerIndex(index);
        setPhonePickerFrame({ x, y, width, height });
      });
      return;
    }

    setPhonePickerIndex(index);
    setPhonePickerFrame(null);
  };

  const commitPhoneQuery = nextSegments => {
    onQueryChange(buildPhoneSearchQuery(nextSegments));
  };

  const handlePhoneBackspace = index => {
    const nextSegments = [...segments];

    if (nextSegments[index]) {
      nextSegments[index] = '';
      commitPhoneQuery(nextSegments);
      closePhonePicker();
      return;
    }

    if (index > 0) {
      const previousIndex = index - 1;

      if (nextSegments[previousIndex]) {
        nextSegments[previousIndex] = '';
        commitPhoneQuery(nextSegments);
      }

      requestAnimationFrame(() => {
        inputRefs.current[previousIndex]?.focus();
      });
    }
  };

  const updateSegment = (index, text) => {
    if (phoneBackspaceIndexRef.current === index && text === '') {
      phoneBackspaceIndexRef.current = null;
      return;
    }

    phoneBackspaceIndexRef.current = null;
    const cleanedValue = text.replace(/[^0-9*]/g, '').slice(-1);
    const nextSegments = [...segments];
    nextSegments[index] = cleanedValue;
    commitPhoneQuery(nextSegments);

    if (cleanedValue && inputRefs.current[index + 1]) {
      closePhonePicker();
      requestAnimationFrame(() => {
        inputRefs.current[index + 1]?.focus();
      });
    } else if (cleanedValue) {
      closePhonePicker();
    } else {
      closePhonePicker();
    }
  };

  const handleCarrierSelect = carrierId => {
    onCarrierChange(carrierId);
    closePhonePicker();
  };

  return (
    <>
      <SpecialCarrierFilterRow
        selectedCarrier={activeCarrierId === 'generic' ? null : activeCarrierId}
        onSelect={handleCarrierSelect}
        colors={colors}
        styles={styles}
        language={language}
      />

      <View style={styles.specialComposerRow}>
        <View style={styles.specialDigitsWrapPhone}>
          {segments.map((segment, index) => (
            <View
              key={`phone-search-${index}`}
              style={[
                styles.specialDigitSlot,
                phonePickerIndex === index && styles.specialDigitSlotActive,
                styles.specialDigitSlotPhone,
              ]}
            >
              <TextInput
                ref={ref => { inputRefs.current[index] = ref; }}
                value={segment}
                onChangeText={text => updateSegment(index, text)}
                onPressIn={() => openPhonePicker(index)}
                onKeyPress={({ nativeEvent }) => {
                  if (nativeEvent.key === 'Backspace') {
                    phoneBackspaceIndexRef.current = index;
                    handlePhoneBackspace(index);
                  }
                }}
                placeholder="*"
                placeholderTextColor={colors.textFaint}
                keyboardType="phone-pad"
                selectionColor={colors.primary}
                maxLength={1}
                selectTextOnFocus
                style={[
                  styles.specialDigitInput,
                  {
                    borderColor: segment ? colors.primary : colors.stroke,
                    backgroundColor: colors.surfaceRaised || colors.surface,
                    color: colors.text,
                  },
                ]}
              />
            </View>
          ))}
        </View>
      </View>

      <PhoneDigitPicker
        visible={phonePickerIndex !== null}
        frame={phonePickerFrame}
        options={getPhoneDigitPickerOptions(phonePickerIndex ?? 0, activeCarrierId)}
        selectedValue={phonePickerIndex !== null ? segments[phonePickerIndex] : ''}
        language={language}
        colors={colors}
        styles={styles}
        onSelect={value => phonePickerIndex !== null && updateSegment(phonePickerIndex, value)}
        onClose={closePhonePicker}
      />
    </>
  );
}

function PlateSeriesPickerModal({
  visible,
  language,
  title,
  subtitle,
  options,
  selectedValue,
  colors,
  styles,
  onSelect,
  onClose,
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <DismissibleBackdrop
        onPress={onClose}
        accessibilityLabel={language === 'mn' ? 'Сонголтын цонх хаах' : 'Close options'}
        style={styles.platePickerOverlay}
      >
            <View style={[styles.platePickerCard, { backgroundColor: colors.surface }]}>
              <View style={[styles.platePickerHeader, { borderBottomColor: colors.stroke }]}>
                <View style={styles.platePickerCopy}>
                  <Text style={[styles.platePickerTitle, { color: colors.text }]}>{title}</Text>
                  <Text style={[styles.platePickerSubtitle, { color: colors.textMuted }]}>{subtitle}</Text>
                </View>
                <IconButton
                  icon="x"
                  accessibilityLabel={language === 'mn' ? 'Хаах' : 'Close'}
                  onPress={onClose}
                />
              </View>

              <ScrollView contentContainerStyle={styles.platePickerGrid}>
                {options.map(option => {
                  const active = selectedValue === option;

                  return (
                    <AppButton
                      key={option}
                      variant={active ? 'secondary' : 'outline'}
                      size="sm"
                      label={option}
                      accessibilityState={{ selected: active }}
                      style={styles.platePickerOption}
                      onPress={() => onSelect(option)}
                    />
                  );
                })}
              </ScrollView>
            </View>
      </DismissibleBackdrop>
    </Modal>
  );
}

function PlateNumberSearchComposer({
  query,
  language,
  colors,
  styles,
  onQueryChange,
}) {
  const inputRefs = useRef([]);
  const plateBackspaceIndexRef = useRef(null);
  const [platePicker, setPlatePicker] = useState(null);
  const segments = getPlateSearchSegments(query);
  const boxWidths = [40, 40, 40, 40, 74, 50];
  const isMn = language === 'mn';

  const commitPlateQuery = nextSegments => {
    onQueryChange(buildPlateSearchQuery(nextSegments));
  };

  const handlePlateBackspace = index => {
    const nextSegments = [...segments];
    if (nextSegments[index]) {
      nextSegments[index] = '';
      commitPlateQuery(nextSegments);
      return;
    }
    if (index > 0) {
      const previousIndex = index - 1;
      if (nextSegments[previousIndex]) {
        nextSegments[previousIndex] = '';
        commitPlateQuery(nextSegments);
      }
      requestAnimationFrame(() => {
        inputRefs.current[previousIndex]?.focus();
      });
    }
  };

  const updateSegment = (index, text) => {
    if (plateBackspaceIndexRef.current === index && text === '') {
      plateBackspaceIndexRef.current = null;
      return;
    }
    plateBackspaceIndexRef.current = null;

    const cleanedValue = text.replace(/[^0-9*]/g, '').slice(-1);
    const nextSegments = [...segments];
    nextSegments[index] = cleanedValue;
    commitPlateQuery(nextSegments);

    if (cleanedValue && inputRefs.current[index + 1] && index < 3) {
      requestAnimationFrame(() => {
        inputRefs.current[index + 1]?.focus();
      });
    }
  };

  const handlePlateSeriesSelect = (kind, value) => {
    const nextSegments = [...segments];
    if (kind === 'series2') {
      nextSegments[4] = value;
    } else if (kind === 'series3') {
      nextSegments[5] = value;
    }
    commitPlateQuery(nextSegments);
    setPlatePicker(null);
  };

  return (
    <>
      <View style={styles.specialComposerRow}>
        <View style={styles.specialDigitsWrapPlate}>
          {segments.map((segment, index) => {
            if (index >= 4) {
              const isSeries2 = index === 4;
              const displayValue = segment || (isSeries2 ? '**' : '*');

              return (
                <AppButton
                  key={`plate-search-${index}`}
                  variant={segment ? 'secondary' : 'outline'}
                  size="sm"
                  label={displayValue}
                  accessibilityLabel={language === 'mn'
                    ? `${isSeries2 ? 'Эхний 2 сери' : 'Сүүлийн сери'} сонгох`
                    : `Choose ${isSeries2 ? 'first 2 letters' : 'last letter'}`}
                  accessibilityState={{ selected: Boolean(segment) }}
                  style={[styles.specialSeriesButton, { width: boxWidths[index] }]}
                  onPress={() => setPlatePicker(isSeries2 ? 'series2' : 'series3')}
                />
              );
            }

            return (
              <View
                key={`plate-search-${index}`}
                style={[
                  styles.specialDigitSlot,
                  { width: boxWidths[index] },
                ]}
              >
                <TextInput
                  ref={ref => { inputRefs.current[index] = ref; }}
                  value={segment}
                  onChangeText={text => updateSegment(index, text)}
                  onKeyPress={({ nativeEvent }) => {
                    if (nativeEvent.key === 'Backspace') {
                      plateBackspaceIndexRef.current = index;
                      handlePlateBackspace(index);
                    }
                  }}
                  placeholder="*"
                  placeholderTextColor={colors.textFaint}
                  keyboardType="phone-pad"
                  selectionColor={colors.primary}
                  maxLength={1}
                  selectTextOnFocus
                  style={[
                    styles.specialDigitInput,
                    styles.specialDigitInputPlate,
                    {
                      width: '100%',
                      borderColor: segment ? colors.primary : colors.stroke,
                      backgroundColor: colors.surfaceRaised || colors.surface,
                      color: colors.text,
                    },
                  ]}
                />
              </View>
            );
          })}
        </View>
      </View>

      <PlateSeriesPickerModal
        visible={Boolean(platePicker)}
        language={language}
        title={isMn ? 'Сонгоно уу' : 'Choose'}
        subtitle={platePicker === 'series2'
          ? (isMn ? 'Эхний 2 сери.' : 'First 2 series.')
          : (isMn ? '3 дахь сери.' : '3rd series.')}
        options={platePicker === 'series2' ? PLATE_SERIES_OPTIONS : PLATE_SUFFIX_OPTIONS}
        selectedValue={platePicker === 'series2' ? segments[4] : segments[5]}
        colors={colors}
        styles={styles}
        onSelect={value => handlePlateSeriesSelect(platePicker, value)}
        onClose={() => setPlatePicker(null)}
      />
    </>
  );
}

function SpecialSearchPanel({
  query,
  selectedCategory,
  selectedCarrier,
  showCarrierFilter,
  language,
  colors,
  styles,
  onCategoryChange,
  onCarrierChange,
  onQueryChange,
  onFilterPress,
  filtersOpen,
  onClose,
}) {
  const tokens = getSpecialSearchTokens(query);
  const activeIndex = Math.min(tokens.filter(token => token !== '*').length, tokens.length - 1);
  const isMn = language === 'mn';

  return (
    <View style={[styles.specialSearchPanel, { backgroundColor: colors.surface, borderColor: colors.stroke }]}>
      <View style={styles.specialSearchHead}>
        {onClose ? (
          <IconButton
            icon="arrow-left"
            accessibilityLabel={isMn ? 'Буцах' : 'Back'}
            onPress={onClose}
          />
        ) : null}
        <View style={styles.specialSearchCopy}>
          <Text style={[styles.specialSearchTitle, { color: colors.text }]}>
            {isMn ? 'Дугаарын шүүлтүүр' : 'Number filter'}
          </Text>
          <Text style={[styles.specialSearchHint, { color: colors.textMuted }]}>
            {isMn ? '9911*, 6666УБ* мэт pattern оруулж хайна.' : 'Search with patterns like 9911* or 6666UB*.'}
          </Text>
          <Text style={[styles.specialSearchTitle, styles.mojibakeHiddenText, { color: colors.text }]}>
            {isMn ? 'Ð”ÑƒÐ³Ð°Ð°Ñ€Ñ‹Ð½ ÑˆÒ¯Ò¯Ð»Ñ‚Ò¯Ò¯Ñ€' : 'Number filter'}
          </Text>
          <Text style={[styles.specialSearchHint, styles.mojibakeHiddenText, { color: colors.textMuted }]}>
            {isMn ? '9911*, 6666Ð£Ð‘* Ð¼ÑÑ‚ pattern Ð¾Ñ€ÑƒÑƒÐ»Ð¶ Ñ…Ð°Ð¹Ð½Ð°.' : 'Search with patterns like 9911* or 6666UB*.'}
          </Text>
        </View>
        {onFilterPress ? (
          <IconButton
            icon="sliders"
            accessibilityLabel={isMn ? 'Шүүлтүүр' : 'Filters'}
            variant={filtersOpen ? 'primary' : 'outline'}
            onPress={onFilterPress}
          />
        ) : null}
      </View>

      <View style={styles.specialCategoryRow}>
        {SPECIAL_SUBCATEGORY_OPTIONS.map(category => {
          const active = selectedCategory === category.id;
          return (
            <AppButton
              key={category.id}
              variant={active ? 'secondary' : 'outline'}
              size="sm"
              icon={category.icon}
              label={getCategoryLabel(category, language)}
              accessibilityState={{ selected: active }}
              onPress={() => onCategoryChange(category.id)}
            />
          );
        })}
      </View>

      {showCarrierFilter ? (
        <PhoneNumberSearchComposer
          query={query}
          selectedCarrier={selectedCarrier}
          language={language}
          colors={colors}
          styles={styles}
          onCarrierChange={onCarrierChange}
          onQueryChange={onQueryChange}
        />
      ) : selectedCategory === 'plates' ? (
        <PlateNumberSearchComposer
          query={query}
          language={language}
          colors={colors}
          styles={styles}
          onQueryChange={onQueryChange}
        />
      ) : (
        <View style={styles.specialDigitRow}>
          {tokens.map((token, index) => {
            const active = index === activeIndex;
            return (
              <View
                key={`${token}-${index}`}
                style={[
                  styles.specialDigitBox,
                  {
                    backgroundColor: colors.surfaceRaised || colors.white,
                    borderColor: active ? colors.primary : colors.stroke,
                  },
                ]}
              >
                <Text style={[styles.specialDigitText, { color: token === '*' ? colors.textFaint : colors.text }]}>
                  {token}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

export default function MarketplaceScreen({ navigation }) {
  const { language, colors } = useUi();
  const { width: windowWidth } = useWindowDimensions();
  const { currentUser, state, getUserById, getBidsForProduct, getNotificationsForUser, refreshState } = useAuctionApp();
  const now = useNow();
  const isMn = language === 'mn';
  const styles = useMemo(() => createStyles(colors, windowWidth), [colors, windowWidth]);

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedCarrier, setSelectedCarrier] = useState(null);
  const [sortKey, setSortKey] = useState('ending');
  const [auctionTab, setAuctionTab] = useState('active');
  const [refreshing, setRefreshing] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const deferredQuery = useDeferredValue(query);

  const liveProducts = state.products.filter(product => {
    if (auctionTab === 'upcoming') return product.status === 'scheduled';
    if (auctionTab === 'ended') return ['ended', 'sold', 'expired', 'payment_expired'].includes(product.status);
    return product.status === 'approved';
  });
  const q = norm(deferredQuery);
  const selectedCategoryMeta = selectedCategory ? getMarketplaceCategory(selectedCategory) : null;
  const showSpecialFilters = isSpecialMarketplaceSelection(selectedCategory);
  const showCarrierFilter = selectedCategory === 'numbers';
  const unreadCount = currentUser ? getNotificationsForUser(currentUser.id).filter(item => !item.read).length : 0;

  const filteredProducts = useMemo(() => {
    const products = liveProducts.filter(product => {
      const owner = getUserById(product.ownerId);
      const category = getCategory(product.category);
      const categoryLabel = getCategoryLabel(category, language);
      const specialRenderable = isRenderableSpecialProduct(product);
      const haystack = [
        product.title,
        product.description,
        owner?.name,
        categoryLabel,
      ].map(norm).join(' ');
      const categoryMatch = !selectedCategory
        || (selectedCategory === SPECIAL_CATEGORY_META.id
          ? specialRenderable
          : selectedCategory === RARE_CATEGORY_META.id
            ? !specialRenderable && product.category !== 'vehicles'
            : isSpecialListingCategory(selectedCategory)
              ? product.category === selectedCategory && specialRenderable
              : product.category === selectedCategory);
      const queryMatch = !deferredQuery
        || haystack.includes(q)
        || (specialRenderable && matchesSpecialListingQuery(product.title, deferredQuery));
      const carrierMatch = !selectedCarrier || (
        product.category === 'numbers' && specialRenderable && getPhoneCarrierMeta(product.title).id === selectedCarrier
      );

      return categoryMatch && queryMatch && carrierMatch;
    });

    return products.sort((left, right) => {
      if (sortKey === 'cheap') return Number(left.currentPrice || 0) - Number(right.currentPrice || 0);
      if (sortKey === 'popular') return getBidsForProduct(right.id).length - getBidsForProduct(left.id).length;
      return Number(left.endAt || left.startAt || 0) - Number(right.endAt || right.startAt || 0);
    });
  }, [deferredQuery, getBidsForProduct, getUserById, language, liveProducts, q, selectedCarrier, selectedCategory, sortKey]);

  const rareProducts = filteredProducts.filter(product => !isRenderableSpecialProduct(product) && product.category !== 'vehicles');
  const vehicleProducts = filteredProducts.filter(product => product.category === 'vehicles');
  const phoneProducts = filteredProducts.filter(product => product.category === 'numbers' && isRenderableSpecialProduct(product));
  const plateProducts = filteredProducts.filter(product => product.category === 'plates' && isRenderableSpecialProduct(product));
  const featuredVehicleProducts = vehicleProducts.filter(product => product.isFeatured).slice(0, 2);
  const sampleProducts = [
    ...featuredVehicleProducts,
    ...phoneProducts.filter(isFeaturedNumberException),
    ...filteredProducts.filter(product => isSeedSampleProduct(product) && isImageListingProduct(product)),
  ]
    .filter((product, index, all) => all.findIndex(item => item.id === product.id) === index)
    .sort((left, right) => Number(right.isFeatured || false) - Number(left.isFeatured || false) || Number(right.createdAt || 0) - Number(left.createdAt || 0));
  const homeSampleProducts = sampleProducts.slice(0, 4);
  const homeRareProducts = rareProducts.filter(product => product.category === 'collectibles').slice(0, 5);
  const homeVehicleProducts = vehicleProducts.slice(0, 10);
  const homePhoneProducts = phoneProducts.slice(0, 10);
  const homePlateProducts = plateProducts.slice(0, 6);
  const resultProducts = filteredProducts.slice(0, 12);
  const showSearchResults = true;

  const copy = isMn
    ? {
        title: 'Сайн санал',
        search: 'Бараа хайх...',
        savings: 'Хэмнэлттэй санал',
        purchasing: 'Авах боломж нэмэх',
        results: 'Илэрц',
        seeMore: 'Бүгд',
        empty: 'Тохирох бараа олдсонгүй.',
        all: 'Бүгд',
        signIn: 'Нэвтрэх',
        sort: 'Эрэмбэлэх',
        category: 'Ангилал',
        clear: 'Цэвэрлэх',
      }
    : {
        title: 'Good deals',
        search: 'Search...',
        savings: 'Lost of saving',
        purchasing: 'Gain purchasing power',
        results: 'Results',
        seeMore: 'See more',
        empty: 'No items found.',
        all: 'All',
        signIn: 'Sign in',
        sort: 'Sort',
        category: 'Category',
        clear: 'Clear',
      };

  if (isMn) {
    Object.assign(copy, {
      title: 'Сайн санал',
      search: 'Бараа хайх...',
      savings: 'Хэмнэлттэй санал',
      purchasing: 'Авах боломж нэмэх',
      results: 'Илэрц',
      seeMore: 'Бүгд',
      empty: 'Тохирох бараа олдсонгүй.',
      all: 'Бүгд',
      signIn: 'Нэвтрэх',
      sort: 'Эрэмбэлэх',
      category: 'Ангилал',
      clear: 'Цэвэрлэх',
    });
  }

  copy.visuals = isMn ? 'Эртний цуглуулга' : 'Antique collection';
  copy.numbers = isMn ? 'Дугаарууд' : 'Numbers';
  copy.vehicles = isMn ? 'Машин' : 'Vehicles';

  copy.samples = isMn ? 'Онцлох зарууд' : 'Featured listings';

  const auctionTabs = [
    { id: 'active', mn: 'Идэвхтэй', en: 'Active', icon: 'activity', color: colors.success },
    { id: 'upcoming', mn: 'Удахгүй', en: 'Upcoming', icon: 'clock', color: colors.warning },
    { id: 'ended', mn: 'Дууссан', en: 'Ended', icon: 'check-circle', color: colors.textMuted },
  ];
  const listingsSectionTitle = deferredQuery || selectedCategory
    ? `${copy.results} (${filteredProducts.length})`
    : `${isMn ? auctionTabs.find(tab => tab.id === auctionTab)?.mn : auctionTabs.find(tab => tab.id === auctionTab)?.en} (${filteredProducts.length})`;

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await refreshState();
    } catch (error) {
      Alert.alert(isMn ? 'Шинэчлэхэд алдаа гарлаа' : 'Refresh failed', error.message);
    } finally {
      setRefreshing(false);
    }
  };

  copy.plates = isMn ? 'Машины дугаар' : 'Car plates';
  copy.samples = isMn ? 'Онцлох зарууд' : 'Featured listings';

  const clearSearch = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setQuery('');
    Keyboard.dismiss();
  };

  const handleQueryChange = value => {
    if (selectedCategory === 'numbers') {
      setQuery(normalizePhoneSearchQuery(value));
      return;
    }

    if (showSpecialFilters) {
      setQuery(normalizeSpecialListingSearch(value).slice(0, 12));
      return;
    }

    setQuery(value);
  };

  const handleCategoryChange = categoryId => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSelectedCarrier(null);

    const targetCategory = categoryId === SPECIAL_CATEGORY_META.id ? 'plates' : categoryId;
    setSelectedCategory(targetCategory);

    if (targetCategory === 'numbers') {
      setQuery(current => normalizePhoneSearchQuery(current));
      return;
    }

    if (isSpecialMarketplaceSelection(targetCategory) && !showSpecialFilters) {
      setQuery(current => normalizeSpecialListingSearch(current).slice(0, 12));
      return;
    }

    if (!isSpecialMarketplaceSelection(targetCategory) && showSpecialFilters) {
      setQuery('');
    }
  };

  const resetFilters = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSelectedCategory('');
    setSelectedCarrier(null);
    setSortKey('ending');
    setQuery('');
  };

  const searchPlaceholder = showSpecialFilters
    ? (isMn ? '9911* ÑÑÐ²ÑÐ» 6666Ð£Ð‘* Ð³ÑÐ¶ Ñ…Ð°Ð¹Ñ…...' : 'Search 9911* or 6666UB*...')
    : copy.search;
  const resolvedSearchPlaceholder = showSpecialFilters
    ? (isMn ? '9911* эсвэл 6666УБ* гэж хайх...' : 'Search 9911* or 6666UB*...')
    : copy.search;

  return (
    <AppShell
      headerless
      hideTopBar
      backgroundColor={colors.background}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
    >
      <View style={styles.localHeader}>
        <BrandLogo />
        <View style={styles.notificationButtonWrap}>
          <IconButton
            icon="bell"
            accessibilityLabel={isMn ? 'Мэдэгдэл' : 'Notifications'}
            variant="outline"
            onPress={() => currentUser ? navigation.navigate('Notifications') : navigateToLogin(navigation)}
          />
          {unreadCount > 0 ? (
            <View style={styles.notificationBadge}>
              <Text style={styles.notificationBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.auctionTabs} accessibilityRole="tablist">
        {auctionTabs.map(tab => {
          const selected = auctionTab === tab.id;
          const count = state.products.filter(product => {
            if (tab.id === 'upcoming') return product.status === 'scheduled';
            if (tab.id === 'ended') return ['ended', 'sold', 'expired', 'payment_expired'].includes(product.status);
            return product.status === 'approved';
          }).length;
          return (
            <AppButton
              key={tab.id}
              variant={selected ? 'secondary' : 'outline'}
              size="sm"
              icon={tab.icon}
              label={`${isMn ? tab.mn : tab.en} · ${count}`}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={`${isMn ? tab.mn : tab.en}, ${count}`}
              style={styles.auctionTab}
              onPress={() => setAuctionTab(tab.id)}
            />
          );
        })}
      </View>

      {!showSpecialFilters ? (
        <View style={styles.searchRow}>
          <View style={[styles.searchBox, { backgroundColor: colors.surface }]}>
            <Feather name="search" size={18} color={colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={handleQueryChange}
              placeholder={copy.search}
              placeholderTextColor={colors.textMuted}
              style={[styles.searchInput, { color: colors.text }]}
              keyboardType="default"
              returnKeyType="search"
              autoCorrect={false}
            />
            {query ? (
              <IconButton
                icon="x"
                accessibilityLabel={isMn ? 'Хайлт арилгах' : 'Clear search'}
                onPress={clearSearch}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              />
            ) : null}
          </View>
          <IconButton
            icon="sliders"
            accessibilityLabel={isMn ? 'Шүүлтүүр' : 'Filters'}
            variant={filtersOpen ? 'primary' : 'outline'}
            onPress={() => {
              LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
              setFiltersOpen(value => !value);
            }}
          />
        </View>
      ) : (
        <SpecialSearchPanel
          query={query}
          selectedCategory={selectedCategory || SPECIAL_CATEGORY_META.id}
          selectedCarrier={selectedCarrier}
          showCarrierFilter={showCarrierFilter}
          language={language}
          colors={colors}
          styles={styles}
          onCategoryChange={handleCategoryChange}
          onCarrierChange={setSelectedCarrier}
          onQueryChange={handleQueryChange}
          onFilterPress={() => {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            setFiltersOpen(v => !v);
          }}
          filtersOpen={filtersOpen}
          onClose={() => handleCategoryChange('')}
        />
      )}

      {filtersOpen ? (
        <View style={[styles.filterPanel, { backgroundColor: colors.surfaceRaised || colors.surface, borderColor: colors.stroke, borderWidth: 1 }]}>
          <View style={styles.filterPanelHead}>
            <Text style={[styles.filterPanelTitle, { color: colors.textMuted }]}>{copy.sort}</Text>
            <TextButton label={copy.clear} size="sm" onPress={resetFilters} />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sortRow}>
            {SORT_OPTIONS.map(option => {
              const active = sortKey === option.key;
              return (
                <AppButton
                  key={option.key}
                  variant={active ? 'secondary' : 'outline'}
                  size="sm"
                  icon={option.icon}
                  label={isMn ? option.mn : option.en}
                  accessibilityState={{ selected: active }}
                  onPress={() => setSortKey(option.key)}
                />
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {!showSpecialFilters ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
            {[
              { id: '', icon: 'grid', tint: colors.text, label: { mn: copy.all, en: copy.all } },
              ...MARKETPLACE_CATEGORY_OPTIONS,
            ].map(category => {
              const active = category.id === SPECIAL_CATEGORY_META.id
                ? showSpecialFilters
                : category.id === RARE_CATEGORY_META.id
                  ? isRareMarketplaceSelection(selectedCategory) && selectedCategory !== ''
                  : selectedCategory === category.id;
              const categoryLabel = category.id ? getCategoryLabel(category, language) : copy.all;
              return (
                <AppButton
                  key={category.id || 'all'}
                  variant={active ? 'secondary' : 'outline'}
                  size="sm"
                  accessibilityLabel={categoryLabel}
                  accessibilityState={{ selected: active }}
                  onPress={() => handleCategoryChange(category.id)}
                >
                  <View style={styles.filterChipContent}>
                    <Feather name={category.icon || 'grid'} size={16} color={active ? colors.primary : colors.textMuted} />
                    <Text numberOfLines={1} style={[styles.categoryLabel, { color: active ? colors.primary : colors.textMuted }]}>
                      {categoryLabel}
                    </Text>
                  </View>
                </AppButton>
              );
            })}
          </ScrollView>

        {isRareMarketplaceSelection(selectedCategory) && selectedCategory !== '' && RARE_SUBCATEGORY_OPTIONS.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.categoryRow, { paddingTop: 0, paddingBottom: 8 }]}>
              <AppButton
                variant={selectedCategory === RARE_CATEGORY_META.id ? 'secondary' : 'outline'}
                size="sm"
                label={isMn ? 'Бүх ховор бараа' : 'All rare items'}
                accessibilityState={{ selected: selectedCategory === RARE_CATEGORY_META.id }}
                onPress={() => handleCategoryChange(RARE_CATEGORY_META.id)}
              />
              {RARE_SUBCATEGORY_OPTIONS.map(category => {
                const active = selectedCategory === category.id;
                return (
                  <AppButton
                    key={category.id}
                    variant={active ? 'secondary' : 'outline'}
                    size="sm"
                    icon={category.icon}
                    label={getCategoryLabel(category, language)}
                    accessibilityState={{ selected: active }}
                    onPress={() => handleCategoryChange(category.id)}
                  />
                );
              })}
            </ScrollView>
          ) : null}
        </>
      ) : null}

      {filteredProducts.length === 0 ? (
        <View style={[styles.emptyState, { backgroundColor: colors.surface }]}>
          <Feather name="search" size={34} color={colors.textMuted} />
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>{copy.empty}</Text>
          <AppButton
            variant="primary"
            size="lg"
            accessibilityLabel={isMn ? 'Жагсаалтыг дахин шинэчлэх' : 'Refresh listings'}
            style={styles.emptyRefreshButton}
            onPress={handleRefresh}
            label={isMn ? 'Дахин шинэчлэх' : 'Refresh'}
            loading={refreshing}
            disabled={refreshing}
          />
        </View>
      ) : showSearchResults ? (
        <MarketplaceProductSection
          title={listingsSectionTitle}
          actionLabel={copy.seeMore}
          products={resultProducts}
          now={now}
          language={language}
          colors={colors}
          styles={styles}
          getBidsForProduct={getBidsForProduct}
          getUserById={getUserById}
          navigation={navigation}
        />
      ) : (
        <>
          <MarketplaceProductSection
            title={copy.samples}
            actionLabel={copy.seeMore}
            products={homeSampleProducts}
            now={now}
            language={language}
            colors={colors}
            styles={styles}
            getBidsForProduct={getBidsForProduct}
            getUserById={getUserById}
            navigation={navigation}
          />
          <MarketplaceProductSection
            title={copy.visuals}
            actionLabel={copy.seeMore}
            onActionPress={() => handleCategoryChange(RARE_CATEGORY_META.id)}
            products={homeRareProducts}
            now={now}
            language={language}
            colors={colors}
            styles={styles}
            getBidsForProduct={getBidsForProduct}
            getUserById={getUserById}
            navigation={navigation}
          />
          <MarketplaceProductSection
            title={copy.vehicles}
            actionLabel={copy.seeMore}
            onActionPress={() => handleCategoryChange('vehicles')}
            products={homeVehicleProducts}
            now={now}
            language={language}
            colors={colors}
            styles={styles}
            getBidsForProduct={getBidsForProduct}
            getUserById={getUserById}
            navigation={navigation}
          />
          <MarketplaceProductSection
            title={copy.numbers}
            actionLabel={copy.seeMore}
            onActionPress={() => handleCategoryChange('numbers')}
            products={homePhoneProducts}
            now={now}
            language={language}
            colors={colors}
            styles={styles}
            getBidsForProduct={getBidsForProduct}
            getUserById={getUserById}
            navigation={navigation}
          />
          <MarketplaceProductSection
            title={copy.plates}
            actionLabel={copy.seeMore}
            onActionPress={() => handleCategoryChange('plates')}
            products={homePlateProducts}
            now={now}
            language={language}
            colors={colors}
            styles={styles}
            getBidsForProduct={getBidsForProduct}
            getUserById={getUserById}
            navigation={navigation}
          />
        </>
      )}
    </AppShell>
  );
}

const createStyles = (colors, windowWidth) => {
  const contentWidth = Math.min(windowWidth - (windowWidth >= 600 ? spacing.s5 * 2 : spacing.s4 * 2), 720);
  const columnCount = windowWidth >= 900 ? 3 : 2;
  const tileWidth = Math.floor((contentWidth - MARKETPLACE_GRID_GAP * (columnCount - 1)) / columnCount);
  return StyleSheet.create({
  content: {
    paddingHorizontal: spacing.s4,
    gap: spacing.s4,
  },
  localHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  auctionTabs: {
    flexDirection: 'row',
    gap: spacing.s2,
  },
  auctionTab: {
    flex: 1,
    minHeight: 44,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s1,
    paddingHorizontal: spacing.s1,
  },
  auctionTabText: {
    ...typography.caption,
    fontWeight: '700',
  },
  notificationButtonWrap: {
    position: 'relative',
  },
  notificationBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: radii.sm,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.s1,
  },
  notificationBadgeText: {
    fontSize: typography.caption.fontSize,
    lineHeight: 11,
    fontWeight: '700',
    color: colors.white,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
  },
  searchBox: {
    flex: 1,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.s4,
    gap: spacing.s3,
  },
  searchInput: {
    flex: 1,
    ...typography.body,
    color: colors.text,
    paddingVertical: 0,
  },
  filterPanel: {
    borderRadius: radii.md,
    backgroundColor: colors.surfaceRaised || colors.surface,
    paddingVertical: spacing.s3,
  },
  filterPanelHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.s3,
    marginBottom: spacing.s2,
  },
  filterPanelTitle: {
    ...typography.caption,
    color: colors.textMuted,
    paddingHorizontal: spacing.s3,
  },
  clearText: {
    ...typography.caption,
    color: colors.text,
    fontWeight: '700',
  },
  sortRow: {
    gap: spacing.s3,
    paddingHorizontal: spacing.s3,
  },
  sortChip: {
    minHeight: 34,
    borderRadius: radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.s4,
  },
  sortChipActive: {
    backgroundColor: colors.primary,
  },
  sortText: {
    ...typography.caption,
    color: colors.text,
  },
  sortTextActive: {
    color: colors.background,
  },
  filterCategoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s2,
    paddingHorizontal: spacing.s3,
    paddingTop: spacing.s2,
  },
  filterCategoryChip: {
    minHeight: 34,
    borderRadius: radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.s3,
  },
  filterCategoryChipActive: {
    backgroundColor: colors.primary,
  },
  filterCategoryText: {
    ...typography.caption,
    color: colors.text,
  },
  filterCategoryTextActive: {
    color: colors.background,
  },
  categoryRow: {
    gap: spacing.s2,
    paddingVertical: spacing.s2,
  },
  carrierFilterRow: {
    gap: spacing.s3,
    paddingVertical: spacing.s1,
  },
  categoryItem: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s2,
    paddingHorizontal: spacing.s2,
    borderWidth: 1,
    borderRadius: radii.pill,
  },
  carrierFilterItem: {
    paddingVertical: spacing.s1,
  },
  filterChipContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: buttonTokens.iconGap,
  },
  categoryLabel: {
    ...typography.caption,
    color: colors.textMuted,
    fontSize: buttonTokens.sizes.sm.fontSize,
    fontWeight: buttonTokens.sizes.sm.fontWeight,
    textAlign: 'left',
  },
  categoryLabelActive: {
    color: colors.text,
  },
  specialSearchPanel: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.s4,
    gap: spacing.s3,
  },
  specialSearchHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.s3,
  },
  specialSearchCopy: {
    flex: 1,
    gap: spacing.s1,
  },
  specialSearchTitle: {
    ...typography.bodyStrong,
  },
  specialSearchHint: {
    display: 'none',
  },
  specialCategoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s2,
  },
  specialCarrierRow: {
    gap: spacing.s3,
    paddingVertical: spacing.s1,
  },
  specialCarrierLabel: {
    ...typography.body,
    fontSize: buttonTokens.sizes.sm.fontSize,
    fontWeight: buttonTokens.sizes.sm.fontWeight,
  },
  specialComposerRow: {
    gap: spacing.s4,
  },
  specialDigitsWrapPhone: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 0,
  },
  specialDigitsWrapPlate: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 0,
  },
  specialDigitSlot: {
    position: 'relative',
  },
  specialDigitSlotPhone: {
    width: 34,
  },
  specialDigitSlotActive: {
    zIndex: 12,
  },
  specialDigitInput: {
    height: 58,
    borderWidth: 1.5,
    borderRadius: radii.md,
    textAlign: 'center',
    ...typography.display,
    fontSize: typography.heading.fontSize,
    lineHeight: 26,
  },
  specialSeriesButton: {
    height: 58,
    borderWidth: 1.5,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  specialSeriesButtonText: {
    ...typography.display,
    fontSize: typography.heading.fontSize,
    lineHeight: 26,
  },
  specialDigitInputPlate: {
    height: 58,
    borderRadius: radii.md,
    fontSize: typography.heading.fontSize,
    lineHeight: 26,
  },
  specialCategoryChip: {
    minHeight: 34,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
    paddingHorizontal: spacing.s3,
  },
  specialCategoryText: {
    ...typography.caption,
  },
  mojibakeHiddenText: {
    display: 'none',
  },
  specialDigitRow: {
    flexDirection: 'row',
    gap: spacing.s2,
  },
  specialDigitBox: {
    flex: 1,
    minHeight: 58,
    borderRadius: radii.md,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.s2,
  },
  specialDigitText: {
    ...typography.heading,
    fontSize: typography.display.fontSize,
    lineHeight: 30,
  },
  phoneDigitPickerOverlay: {
    flex: 1,
  },
  phoneDigitPicker: {
    position: 'absolute',
    borderWidth: 1,
    borderRadius: radii.lg,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 8,
  },
  phoneDigitPickerOption: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.s1,
  },
  phoneDigitPickerOptionText: {
    ...typography.bodyStrong,
    fontSize: typography.heading.fontSize,
    lineHeight: 24,
  },
  platePickerOverlay: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.s4,
  },
  platePickerCard: {
    maxHeight: '80%',
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  platePickerHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.s4,
    padding: spacing.s4,
    borderBottomWidth: 1,
  },
  platePickerCopy: {
    flex: 1,
    gap: spacing.s1,
  },
  platePickerTitle: {
    ...typography.heading,
  },
  platePickerSubtitle: {
    ...typography.body,
  },
  platePickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s3,
    padding: spacing.s4,
  },
  platePickerOption: {
    width: '18%',
    minHeight: 54,
    borderRadius: radii.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  platePickerOptionText: {
    ...typography.bodyStrong,
    fontSize: typography.body.fontSize,
  },
  offerStrip: {
    minHeight: 150,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  offerCopy: {
    flex: 1,
    padding: spacing.s4,
    justifyContent: 'center',
    gap: spacing.s1,
  },
  offerEyebrow: {
    ...typography.caption,
    color: colors.textMuted,
    fontSize: typography.caption.fontSize,
  },
  offerTitle: {
    ...typography.heading,
    color: colors.text,
    fontSize: typography.heading.fontSize,
    lineHeight: 24,
  },
  offerPrice: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  offerMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
  },
  offerMetaText: {
    ...typography.caption,
    color: colors.textMuted,
  },
  offerArt: {
    width: 132,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.s4,
  },
  offerImage: {
    width: 116,
    height: 116,
    borderRadius: radii.xl,
  },
  section: {
    gap: spacing.s3,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    ...typography.title,
    color: colors.text,
  },
  sectionAction: {
    ...typography.caption,
    color: colors.textMuted,
  },
  productGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: MARKETPLACE_GRID_GAP,
    rowGap: spacing.s3,
    justifyContent: 'space-between',
  },
  specialTileWrap: {
    width: '100%',
  },
  plateTileWrap: {
    width: '100%',
  },
  specialTilePressable: {
    width: '100%',
  },
  productTile: {
    width: tileWidth,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  productImageWrap: {
    height: 128,
    backgroundColor: colors.surfaceAlt,
    position: 'relative',
  },
  productImageFrame: {
    width: '100%',
    height: 128,
  },
  productImage: {
    backgroundColor: colors.surfaceAlt,
  },
  productArtFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dealBadge: {
    position: 'absolute',
    top: spacing.s3,
    left: spacing.s3,
    borderRadius: radii.sm,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.s2,
    paddingVertical: spacing.s1,
  },
  dealBadgeText: {
    fontSize: typography.caption.fontSize,
    fontWeight: '700',
    color: colors.text,
  },
  productBody: {
    padding: spacing.s3,
    gap: spacing.s1,
  },
  productTitle: {
    ...typography.bodyStrong,
    color: colors.text,
    fontSize: typography.caption.fontSize,
    lineHeight: 16,
    minHeight: 32,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.s1,
  },
  productPrice: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  productMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.s2,
  },
  timePill: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
  },
  bidPill: {
    flexShrink: 0,
    minWidth: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.s1,
  },
  productMetaText: {
    ...typography.caption,
    color: colors.textMuted,
    fontSize: typography.caption.fontSize,
    flex: 1,
  },
  emptyState: {
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    alignItems: 'center',
    gap: spacing.s3,
    paddingVertical: spacing.s6,
  },
  emptyText: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
  emptyRefreshButton: {
    marginTop: spacing.s2,
  },
  emptyRefreshText: {
    ...typography.bodyStrong,
  },
  });
};
