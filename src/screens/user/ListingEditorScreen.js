﻿﻿﻿import React, { useEffect, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Alert,
  Dimensions,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import Reanimated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { AppButton, DismissibleBackdrop, IconButton, ListRow, PressableSurface } from '../../components/ui';
import AppShell from '../../components/AppShell';
import FormField from '../../components/FormField';
import SectionCard from '../../components/SectionCard';
import SpecialListingPreview, { CarrierLogo } from '../../components/SpecialListingPreview';
import { CATEGORY_OPTIONS, DURATION_OPTIONS } from '../../constants/options';
import { buttonTokens, radii, spacing, typography } from '../../constants/theme';
import { useAuctionApp } from '../../context/AuctionContext';
import { useUi } from '../../context/UiContext';
import { navigateToLogin, navigateToVerifyEmail } from '../../utils/authPrompt';
import { getProductImages } from '../../utils/productImages';
import { formatCurrency, formatDateTime } from '../../utils/format';
import {
  PHONE_CARRIER_MAP,
  PLATE_REGION_CODES,
  extractPhoneNumberParts,
  extractPlateParts,
  getPhoneCarrierMeta,
  isSpecialListingCategory,
  requiresListingImages,
} from '../../utils/specialListings';

const AUCTION_TYPES = [
  {
    id: 'english',
    icon: 'trending-up',
    labelMn: 'Английн аукцион',
    labelEn: 'English auction',
    descMn: 'Үнэ өсөх. Хамгийн өндөр санал ялна.',
    descEn: 'Price rises. Highest bid wins.',
  },
  {
    id: 'sealed',
    icon: 'lock',
    labelMn: 'Битүүмж аукцион',
    labelEn: 'Sealed bid',
    descMn: 'Санлууд нууц. Хугацаа дуусахад нээнэ.',
    descEn: 'Hidden bids revealed at close.',
  },
  {
    id: 'dutch',
    icon: 'trending-down',
    labelMn: 'Голландын аукцион',
    labelEn: 'Dutch auction',
    descMn: 'Үнэ буурна. Эхэлж авах хүн ялна.',
    descEn: 'Price drops until someone accepts.',
  },
];

const START_DELAY_OPTIONS = [0, 1, 3, 6, 12, 24];

const CONDITION_OPTIONS = [
  { id: 'new', labelMn: 'Шинэ', labelEn: 'New', icon: 'star', tint: '#15803D' },
  { id: 'like_new', labelMn: 'Шинэтэй адил', labelEn: 'Like new', icon: 'check-circle', tint: '#2563EB' },
  { id: 'very_good', labelMn: 'Маш сайн', labelEn: 'Very good', icon: 'thumbs-up', tint: '#7C3AED' },
  { id: 'good', labelMn: 'Сайн', labelEn: 'Good', icon: 'smile', tint: '#D97706' },
  { id: 'fair', labelMn: 'Дунд', labelEn: 'Fair', icon: 'minus-circle', tint: '#EA580C' },
  { id: 'poor', labelMn: 'Хуучин', labelEn: 'Poor', icon: 'alert-circle', tint: '#DC2626' },
];

const SHIPPING_TYPES = [
  { id: 'pickup', labelMn: 'Биечлэн авах', labelEn: 'Pickup only', icon: 'map-pin' },
  { id: 'delivery', labelMn: 'Хүргэлттэй', labelEn: 'Delivery', icon: 'truck' },
  { id: 'both', labelMn: 'Аль аль нь', labelEn: 'Both options', icon: 'package' },
];

const BID_INCREMENT_OPTIONS = [
  { value: 1000, labelMn: '1,000₮', labelEn: '₮1,000' },
  { value: 5000, labelMn: '5,000₮', labelEn: '₮5,000' },
  { value: 10000, labelMn: '10,000₮', labelEn: '₮10,000' },
  { value: 25000, labelMn: '25,000₮', labelEn: '₮25,000' },
  { value: 50000, labelMn: '50,000₮', labelEn: '₮50,000' },
  { value: 100000, labelMn: '100,000₮', labelEn: '₮100,000' },
];

const LOCATION_OPTIONS = [
  'Сүхбаатар дүүрэг',
  'Баянзүрх дүүрэг',
  'Хан-Уул дүүрэг',
  'Баянгол дүүрэг',
  'Чингэлтэй дүүрэг',
  'Налайх дүүрэг',
  'Багануур дүүрэг',
  'Багахангай дүүрэг',
];

const SUGGESTED_TAGS = {
  plates: ['улсын дугаар', 'дугаар', 'онцгой', 'шилжүүлэг', 'машин'],
  numbers: ['утасны дугаар', 'vip', 'онцгой', 'сим', 'дугаар'],
  collectibles: ['цуглуулга', 'ховор', 'гар урлал', 'антик', 'premium'],
  fashion: ['хувцас', 'аксесуар', 'брэнд', 'ноолуур', 'арьс'],
  vehicles: ['тээврийн хэрэгсэл', 'дугуй', 'машин', 'сэлбэг', 'цахилгаан'],
};

const TITLE_PLACEHOLDERS = {
  plates: {
    mn: 'Жишээ: УБА 0101 улсын дугаар',
    en: 'e.g. UBA 0101 plate',
  },
  numbers: {
    mn: 'Жишээ: 9911 2233 VIP дугаар',
    en: 'e.g. 9911 2233 premium number',
  },
  collectibles: {
    mn: 'Жишээ: Морин хуур',
    en: 'e.g. Morin khuur',
  },
  fashion: {
    mn: 'Жишээ: Ноолууран пальто',
    en: 'e.g. Cashmere coat',
  },
  vehicles: {
    mn: 'Жишээ: Trek Marlin 7 уулын дугуй',
    en: 'e.g. Trek Marlin 7 mountain bike',
  },
};

const DEFAULT_CATEGORY_ID = CATEGORY_OPTIONS[0]?.id || '';
const SPECIAL_CATEGORY_OPTIONS = CATEGORY_OPTIONS.filter(option => isSpecialListingCategory(option.id));
const RARE_CATEGORY_OPTIONS = CATEGORY_OPTIONS.filter(option => !isSpecialListingCategory(option.id) && option.id !== 'vehicles');
const DEFAULT_RARE_CATEGORY_ID = RARE_CATEGORY_OPTIONS[0]?.id || DEFAULT_CATEGORY_ID;
const VEHICLES_CATEGORY = CATEGORY_OPTIONS.find(option => option.id === 'vehicles') || { id: 'vehicles', icon: 'truck', tint: '#374151', label: { mn: 'Машин', en: 'Cars' } };
const RARE_CATEGORY_META = {
  id: 'rare',
  icon: 'star',
  tint: '#D97706',
  label: {
    mn: 'Эртний цуглуулга',
    en: 'Antique collection',
  },
};
const DEFAULT_SPECIAL_CATEGORY_ID = SPECIAL_CATEGORY_OPTIONS.find(option => option.id === 'numbers')?.id || SPECIAL_CATEGORY_OPTIONS[0]?.id || DEFAULT_CATEGORY_ID;
const SUPPORTED_PHONE_CARRIERS = PHONE_CARRIER_MAP.filter(carrier =>
  ['mobicom', 'unitel', 'skytel', 'gmobile', 'ondo', 'mtc'].includes(carrier.id)
);
const NUMBER_CATEGORY_META = {
  id: 'special',
  icon: 'hash',
  tint: '#0F766E',
  label: {
    mn: 'Дугаар',
    en: 'Numbers',
  },
};
const FEATURED_LISTING_FEE_LABEL = '15,000₮';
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

const SPECIAL_INTENT_OPTIONS = [
  { id: 'sell', labelMn: 'Зарна', labelEn: 'Sell' },
  { id: 'buy', labelMn: 'Авна', labelEn: 'Buy' },
  { id: 'swap', labelMn: 'Солино', labelEn: 'Swap' },
];

const SPECIAL_INTENT_TAG_PREFIX = 'intent:'; 
const PHONE_PICKER_OPTION_HEIGHT = 46;
const PHONE_PICKER_VERTICAL_OFFSET = 6;
const PHONE_PICKER_MIN_WIDTH = 52;
const PHONE_PICKER_SCREEN_MARGIN = 12;

const normalizeCategoryId = categoryId =>
  CATEGORY_OPTIONS.some(option => option.id === categoryId) ? categoryId : DEFAULT_CATEGORY_ID;

const formatNumberListingTitle = value => `${value || ''}`.replace(/\b(\d{4})[-\s]?(\d{4})\b/g, '$1 $2');
const formatPlateListingTitle = value => `${value || ''}`.toUpperCase();

const getSpecialIntentTag = value => `${SPECIAL_INTENT_TAG_PREFIX}${value}`;

const getSpecialIntentFromTags = tags =>
  SPECIAL_INTENT_OPTIONS.find(option => (tags || []).includes(getSpecialIntentTag(option.id)))?.id || 'sell';

const getPhoneInputSegments = value => {
  const segments = `${value || ''}`.replace(/[^0-9*]/g, '').slice(0, 8).split('');
  return Array.from({ length: 8 }, (_, index) => segments[index] || '');
};

const buildPhoneTitleFromSegments = segments => {
  const digits = segments.join('').replace(/[^0-9*]/g, '').slice(0, 8);

  if (!digits) {
    return '';
  }

  const leading = digits.slice(0, 4);
  const trailing = digits.slice(4);
  return trailing ? `${leading} ${trailing}` : leading;
};

const applyPhoneCarrierPrefix = (value, carrierId) => {
  const carrier = PHONE_CARRIER_MAP.find(item => item.id === carrierId);

  if (!carrier?.prefixes?.[0]) {
    return value;
  }

  const nextSegments = getPhoneInputSegments(value);
  const [first = '', second = ''] = carrier.prefixes[0].split('');
  nextSegments[0] = first;
  nextSegments[1] = second;

  return buildPhoneTitleFromSegments(nextSegments);
};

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

const getPhoneDigitPickerOptions = (index, carrierId = 'generic') => {
  const carrierRules = PHONE_DIGIT_PICKER_RULES[carrierId] || PHONE_DIGIT_PICKER_RULES.generic;
  return carrierRules[index] || PHONE_ALL_DIGIT_OPTIONS;
};

const getPlateInputSegments = value => {
  const str = `${value || ''}`;
  const digits = str.replace(/[^0-9]/g, '').slice(0, 4).split('');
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

const buildPlateTitleFromSegments = segments => {
  const digits = segments.slice(0, 4).join('').replace(/\D/g, '').slice(0, 4);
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

const applyPlateSeriesSelection = (value, kind, nextValue) => {
  const nextSegments = getPlateInputSegments(value);

  if (kind === 'series2') {
    nextSegments[4] = nextValue;
  }

  if (kind === 'series3') {
    nextSegments[5] = nextValue;
  }

  return buildPlateTitleFromSegments(nextSegments);
};

const getTitlePlaceholder = (categoryId, isMn) => {
  const placeholder = TITLE_PLACEHOLDERS[normalizeCategoryId(categoryId)] || TITLE_PLACEHOLDERS[DEFAULT_CATEGORY_ID];
  return isMn ? placeholder.mn : placeholder.en;
};

const STEPS = [
  { id: 'basics', labelMn: 'Үндсэн', labelEn: 'Basics' },
  { id: 'auction', labelMn: 'Аукцион', labelEn: 'Auction' },
  { id: 'shipping', labelMn: 'Хүргэлт', labelEn: 'Ship' },
  { id: 'media', labelMn: 'Зураг', labelEn: 'Media' },
  { id: 'preview', labelMn: 'Харах', labelEn: 'Review' },
];

const createDefaultForm = () => ({
  title: '',
  description: '',
  category: DEFAULT_CATEGORY_ID,
  condition: 'good',
  images: [],
  startPrice: '',
  reservePrice: '',
  buyNowPrice: '',
  bidIncrement: 10000,
  auctionType: 'english',
  shippingType: 'pickup',
  shippingCost: '',
  shippingNote: '',
  location: '',
  tags: [],
  durationHours: DURATION_OPTIONS[2],
  startDelayHours: 0,
  enableReserve: false,
  enableBuyNow: false,
  specialIntent: 'sell',
  specialHighlight: false,
  customTagInput: '',
  vehicleYear: '',
  vehicleMileage: '',
  vehicleColor: '',
  vehicleFuelType: '',
  vehicleTransmission: '',
});

export default function ListingEditorScreen({ navigation, route }) {
  const { colors, language, t } = useUi();
  const { createProduct, currentUser, getProductById, updateProduct } = useAuctionApp();
  const insets = useSafeAreaInsets();
  const editingProduct = route.params?.productId ? getProductById(route.params.productId) : null;
  const isEditing = Boolean(editingProduct);
  const isMn = language === 'mn';

  const [form, setForm] = useState(createDefaultForm());
  const initialForm = useRef(createDefaultForm());
  const allowEditorExit = useRef(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const progressAnim = useSharedValue(0);

  useEffect(() => {
    progressAnim.value = withTiming((currentStep + 1) / STEPS.length, { duration: 300 });
  }, [currentStep]);
  const progressStyle = useAnimatedStyle(() => ({
    width: `${interpolate(progressAnim.value, [0, 1], [0, 100])}%`,
  }));

  useEffect(() => {
    if (!editingProduct) {
      const emptyForm = createDefaultForm();
      initialForm.current = emptyForm;
      setForm(emptyForm);
      return;
    }
    const productForm = {
      title: editingProduct.title || '',
      description: editingProduct.description || '',
      category: normalizeCategoryId(editingProduct.category),
      condition: editingProduct.condition || 'good',
      images: getProductImages(editingProduct),
      startPrice: `${editingProduct.startPrice || ''}`,
      reservePrice: editingProduct.reservePrice ? `${editingProduct.reservePrice}` : '',
      buyNowPrice: editingProduct.buyNowPrice ? `${editingProduct.buyNowPrice}` : '',
      bidIncrement: editingProduct.bidIncrement || 10000,
      auctionType: editingProduct.auctionType || 'english',
      shippingType: editingProduct.shippingType || 'pickup',
      shippingCost: editingProduct.shippingCost ? `${editingProduct.shippingCost}` : '',
      shippingNote: editingProduct.shippingNote || '',
      location: editingProduct.location || '',
      tags: editingProduct.tags || [],
      durationHours: editingProduct.durationHours || DURATION_OPTIONS[2],
      startDelayHours: editingProduct.scheduledStartAt && editingProduct.scheduledStartAt > Date.now()
        ? Math.max(1, Math.round((editingProduct.scheduledStartAt - Date.now()) / (60 * 60 * 1000)))
        : 0,
      enableReserve: Boolean(editingProduct.reservePrice),
      enableBuyNow: Boolean(editingProduct.buyNowPrice),
      specialIntent: editingProduct.specialIntent || getSpecialIntentFromTags(editingProduct.tags || []),
      specialHighlight: Boolean(editingProduct.isFeatured),
      customTagInput: '',
      vehicleYear: editingProduct.vehicleYear || '',
      vehicleMileage: editingProduct.vehicleMileage || '',
      vehicleColor: editingProduct.vehicleColor || '',
      vehicleFuelType: editingProduct.vehicleFuelType || '',
      vehicleTransmission: editingProduct.vehicleTransmission || '',
    };
    initialForm.current = productForm;
    setForm(productForm);
  }, [editingProduct]);

  useEffect(() => {
    const hasChanges = JSON.stringify(form) !== JSON.stringify(initialForm.current);
    if (!hasChanges || submitting) return undefined;
    const unsubscribe = navigation.addListener('beforeRemove', event => {
      if (allowEditorExit.current) {
        allowEditorExit.current = false;
        return;
      }
      event.preventDefault();
      Alert.alert(t('navigation.unsavedTitle'), t('navigation.unsavedBody'), [
        { text: t('navigation.cancel'), style: 'cancel' },
        { text: t('navigation.discard'), style: 'destructive', onPress: () => {
          allowEditorExit.current = true;
          navigation.dispatch(event.data.action);
        } },
      ]);
    });
    return unsubscribe;
  }, [form, navigation, submitting, t]);

  if (!currentUser || currentUser.role !== 'user') {
    return (
      <AppShell
        title={isEditing ? (isMn ? 'Зар засах' : 'Edit listing') : (isMn ? 'Зар байршуулах' : 'Create listing')}
      >
        <SectionCard>
          <View style={styles.guestContainer}>
            <View style={[styles.guestIconWrap, { backgroundColor: colors.primarySoft }]}>
              <Feather name="lock" size={32} color={colors.primary} />
            </View>
            <Text style={[styles.guestTitle, { color: colors.text }]}>
              {isMn ? 'Нэвтрээгүй байна' : 'Not logged in'}
            </Text>
            <Text style={[styles.guestBody, { color: colors.textMuted }]}>
              {isMn
                ? 'Зар байршуулахын тулд нэвтрэх шаардлагатай.'
                : 'You need to log in to create a listing.'}
            </Text>
            <AppButton
              variant="primary"
              size="lg"
              label={t('auth.goToLogin')}
              onPress={() => navigateToLogin(navigation)}
            />
          </View>
        </SectionCard>
      </AppShell>
    );
  }

  if (currentUser.emailVerified === false) {
    return (
      <AppShell
        title={isEditing ? (isMn ? 'Зар засах' : 'Edit listing') : (isMn ? 'Зар байршуулах' : 'Create listing')}
      >
        <SectionCard>
          <View style={styles.guestContainer}>
            <View style={[styles.guestIconWrap, { backgroundColor: colors.primarySoft }]}>
              <Feather name="mail" size={32} color={colors.primary} />
            </View>
            <Text style={[styles.guestTitle, { color: colors.text }]}>{t('auth.emailVerificationBanner')}</Text>
            <AppButton
              variant="primary"
              size="lg"
              label={t('auth.verifyEmail')}
              onPress={() => navigateToVerifyEmail(navigation, currentUser.email, { action: 'createListing' })}
            />
          </View>
        </SectionCard>
      </AppShell>
    );
  }

  const updateField = (key, value) =>
    setForm(current => ({ ...current, [key]: value }));

  const clearError = key =>
    setErrors(current => {
      const next = { ...current };
      delete next[key];
      return next;
    });

  const validateStep = step => {
    const nextErrors = {};
    const isSpecialCategory = isSpecialListingCategory(form.category);
    if (step === 0) {
      if (!form.title.trim()) {
        nextErrors.title = isSpecialCategory
          ? (isMn ? 'Дугаар шаардлагатай.' : 'Number is required.')
          : (isMn ? 'Барааны нэр шаардлагатай.' : 'Item name is required.');
      } else if ((isSpecialCategory ? form.title.replace(/\s/g, '').length < 4 : form.title.trim().length < 3)) {
        nextErrors.title = isSpecialCategory
          ? (isMn ? 'Дугаараа бүрэн оруулна уу.' : 'Enter a more complete number.')
          : (isMn ? 'Нэр хэт богино байна.' : 'Name is too short.');
      }
      if (!isSpecialCategory) {
        if (!form.description.trim()) nextErrors.description = isMn ? 'Тайлбар шаардлагатай.' : 'Description is required.';
        else if (form.description.trim().length < 10) nextErrors.description = isMn ? 'Тайлбар хэт богино байна.' : 'Description is too short.';
        if (!form.condition) nextErrors.condition = isMn ? 'Нөхцөл сонгоно уу.' : 'Select condition.';
      }
    }
    if (step === 1) {
      if (!form.startPrice || Number(form.startPrice) <= 0) {
        nextErrors.startPrice = isMn ? 'Эхлэх үнэ оруулна уу.' : 'Enter starting price.';
      }
      if (form.enableReserve && form.reservePrice && Number(form.reservePrice) < Number(form.startPrice)) {
        nextErrors.reservePrice = isMn ? 'Нөөц үнэ эхлэх үнээс өндөр байх ёстой.' : 'Reserve must exceed starting price.';
      }
      if (form.enableBuyNow && form.buyNowPrice && Number(form.buyNowPrice) <= Number(form.startPrice)) {
        nextErrors.buyNowPrice = isMn ? 'Шууд авах үнэ эхлэх үнээс өндөр байх ёстой.' : 'Buy Now must exceed starting price.';
      }
    }
    if (step === 2) {
      if ((form.shippingType === 'delivery' || form.shippingType === 'both') && (!form.shippingCost || Number(form.shippingCost) <= 0)) {
        nextErrors.shippingCost = isMn ? 'Хүргэлтийн зардал оруулна уу.' : 'Enter shipping cost.';
      }
    }
    if (step === 3 && !isSpecialListingCategory(form.category) && form.images.length === 0) {
      nextErrors.images = isMn ? 'Машин болон ховор бараанд хамгийн багадаа 1 зураг оруулна уу.' : 'At least 1 image is required for cars and rare items.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const goNext = () => {
    if (!validateStep(currentStep)) return;
    if (currentStep < STEPS.length - 1) setCurrentStep(s => s + 1);
  };

  const goBack = () => {
    if (currentStep > 0) setCurrentStep(s => s - 1);
  };

  const pickImages = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        isMn ? 'Зөвшөөрөл шаардлагатай' : 'Permission required',
        isMn ? 'Зураг сонгохын тулд gallery access зөвшөөрнө үү.' : 'Please allow gallery access.'
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      selectionLimit: 5,
      quality: 0.85,
    });
    if (result.canceled) return;
    const nextImages = [
      ...form.images,
      ...result.assets.map(asset => asset.uri).filter(Boolean),
    ].filter((img, idx, list) => list.indexOf(img) === idx).slice(0, 5);
    updateField('images', nextImages);
    if (nextImages.length > 0) {
      clearError('images');
    }
  };

  const removeImage = uri => updateField('images', form.images.filter(img => img !== uri));

  const addTag = tag => {
    const trimmed = tag.trim().toLowerCase();
    if (!trimmed || form.tags.includes(trimmed) || form.tags.length >= 8) return;
    updateField('tags', [...form.tags, trimmed]);
  };

  const removeTag = tag => updateField('tags', form.tags.filter(t => t !== tag));

  const handleTagInputSubmit = () => {
    if (form.customTagInput.trim()) {
      addTag(form.customTagInput);
      updateField('customTagInput', '');
    }
  };

  const handleSave = () => {
    if (!validateStep(0)) {
      setCurrentStep(0);
      return;
    }

    if (!validateStep(1)) {
      setCurrentStep(1);
      return;
    }

    if (!validateStep(2)) {
      setCurrentStep(2);
      return;
    }

    if (!validateStep(3)) {
      setCurrentStep(3);
      return;
    }
    setSubmitting(true);
    try {
      const conditionLabel = CONDITION_OPTIONS.find(c => c.id === form.condition);
      const isSpecialCategory = isSpecialListingCategory(form.category);
      const payload = {
        title: form.title,
        description: form.description || (isSpecialCategory
          ? (isMn
            ? `${form.category === 'numbers' ? 'Утасны' : 'Машины'} дугаарын зар.`
            : `${form.category === 'numbers' ? 'Phone' : 'Car plate'} listing.`)
          : ''),
        category: form.category,
        condition: conditionLabel ? (isMn ? conditionLabel.labelMn : conditionLabel.labelEn) : form.condition,
        images: form.images,
        startPrice: form.startPrice,
        reservePrice: form.enableReserve ? form.reservePrice : '',
        buyNowPrice: form.enableBuyNow ? form.buyNowPrice : '',
        bidIncrement: form.bidIncrement,
        auctionType: form.auctionType,
        shippingType: form.shippingType,
        shippingCost: form.shippingCost,
        shippingNote: form.shippingNote,
        location: form.location,
        tags: form.tags,
        durationHours: form.durationHours,
        scheduledStartAt: Number(form.startDelayHours || 0) > 0
          ? Date.now() + Number(form.startDelayHours) * 60 * 60 * 1000
          : null,
        isFeatured: form.specialHighlight,
        specialIntent: isSpecialCategory ? form.specialIntent : null,
        vehicleYear: form.category === 'vehicles' ? form.vehicleYear : undefined,
        vehicleMileage: form.category === 'vehicles' ? form.vehicleMileage : undefined,
        vehicleColor: form.category === 'vehicles' ? form.vehicleColor : undefined,
        vehicleFuelType: form.category === 'vehicles' ? form.vehicleFuelType : undefined,
        vehicleTransmission: form.category === 'vehicles' ? form.vehicleTransmission : undefined,
      };
      if (isEditing) {
        updateProduct(editingProduct.id, payload);
      } else {
        createProduct(payload);
      }
      allowEditorExit.current = true;
      navigation.goBack();
    } catch (error) {
      Alert.alert(isMn ? 'Хадгалах боломжгүй' : 'Unable to save', error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedAuctionType = AUCTION_TYPES.find(a => a.id === form.auctionType) || AUCTION_TYPES[0];
  const selectedCondition = CONDITION_OPTIONS.find(c => c.id === form.condition) || CONDITION_OPTIONS[3];
  const isImageRequirementMissing = !isSpecialListingCategory(form.category) && form.images.length === 0;
  const disableNextButton = currentStep === 3 && isImageRequirementMissing;
  const disablePublishButton = submitting || isImageRequirementMissing;

  return (
    <AppShell
      title={isEditing ? (isMn ? 'Зар засах' : 'Edit listing') : (isMn ? 'Зар байршуулах' : 'Create listing')}
      scroll={false}
      contentContainerStyle={{ paddingBottom: 0, gap: 0 }}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={{ gap: spacing.s4, paddingBottom: spacing.s4 }}
      >
        <View style={styles.progressContainer}>
          <View style={[styles.progressTrack, { backgroundColor: colors.stroke }]}>
            <Reanimated.View style={[styles.progressBar, { backgroundColor: colors.primary }, progressStyle]} />
          </View>
          <View style={styles.stepRow}>
            {STEPS.map((step, idx) => {
              const isActive = idx === currentStep;
              const isDone = idx < currentStep;
              return (
                <PressableSurface
                  key={step.id}
                  style={styles.stepItem}
                  onPress={() => { if (isDone) setCurrentStep(idx); }}
                  activeOpacity={isDone ? 0.7 : 1}
                >
                  <View
                    style={[
                      styles.stepCircle,
                      {
                        backgroundColor: isActive ? colors.primary : isDone ? colors.success : colors.stroke,
                        borderColor: isActive ? colors.primary : isDone ? colors.success : colors.stroke,
                      },
                    ]}
                  >
                    {isDone ? (
                      <Feather name="check" size={10} color={colors.white} />
                    ) : (
                      <Text style={[styles.stepNum, { color: isActive ? colors.background : colors.textFaint }]}>
                        {idx + 1}
                      </Text>
                    )}
                  </View>
                  <Text style={[styles.stepLabel, { color: isActive ? colors.primary : isDone ? colors.success : colors.textFaint }]}>
                    {isMn ? step.labelMn : step.labelEn}
                  </Text>
                </PressableSurface>
              );
            })}
          </View>
        </View>

        {currentStep === 0 && (
          <StepBasics
            form={form}
            errors={errors}
            colors={colors}
            isMn={isMn}
            language={language}
            updateField={updateField}
            clearError={clearError}
          />
        )}

        {currentStep === 1 && (
          <StepAuction
            form={form}
            errors={errors}
            colors={colors}
            isMn={isMn}
            updateField={updateField}
            clearError={clearError}
          />
        )}

        {currentStep === 2 && (
          <StepShipping
            form={form}
            errors={errors}
            colors={colors}
            isMn={isMn}
            updateField={updateField}
            showLocationPicker={showLocationPicker}
            setShowLocationPicker={setShowLocationPicker}
          />
        )}

        {currentStep === 3 && (
          <StepMedia
            form={form}
            errors={errors}
            colors={colors}
            isMn={isMn}
            updateField={updateField}
            pickImages={pickImages}
            removeImage={removeImage}
            addTag={addTag}
            removeTag={removeTag}
            handleTagInputSubmit={handleTagInputSubmit}
          />
        )}

        {currentStep === 4 && (
          <StepPreview
            form={form}
            colors={colors}
            isMn={isMn}
            language={language}
            selectedAuctionType={selectedAuctionType}
            selectedCondition={selectedCondition}
          />
        )}
      </ScrollView>

      <View style={[styles.navRow, { paddingBottom: insets.bottom || spacing.s3, borderTopWidth: 1, borderTopColor: colors.stroke, backgroundColor: colors.background }]}>
        {currentStep > 0 ? (
          <AppButton
            variant="outline"
            size="lg"
            accessibilityLabel={isMn ? 'Өмнөх алхам' : 'Previous step'}
            style={styles.navButton}
            label={isMn ? 'Өмнөх' : 'Back'}
            icon="arrow-left"
            onPress={goBack}
          />
        ) : null}

        {currentStep < STEPS.length - 1 ? (
          <AppButton
            variant="primary"
            size="lg"
            fullWidth={currentStep === 0}
            style={currentStep > 0 ? styles.navButton : undefined}
            accessibilityState={{ disabled: disableNextButton }}
            label={isMn ? 'Дараах' : 'Next'}
            accessibilityLabel={isMn ? 'Дараах алхам' : 'Next step'}
            icon="arrow-right"
            onPress={goNext}
            disabled={disableNextButton}
          />
        ) : (
          <AppButton
            variant="primary"
            size="lg"
            style={styles.navButton}
            accessibilityState={{ disabled: disablePublishButton, busy: submitting }}
            label={isEditing
              ? (isMn ? 'Хадгалах' : 'Save changes')
              : (isMn ? 'Зар нийтлэх' : 'Publish listing')}
            accessibilityLabel={isEditing
              ? (isMn ? 'Зарыг хадгалах' : 'Save changes')
              : (isMn ? 'Зар нийтлэх' : 'Publish listing')}
            icon="send"
            onPress={handleSave}
            loading={submitting}
            disabled={disablePublishButton}
          />
        )}
      </View>
    </AppShell>
  );
}

function CategoryPickerSection({ form, colors, language, isMn, updateField, clearError }) {
  const isSpecialCategory = isSpecialListingCategory(form.category);
  const isVehiclesCategory = form.category === 'vehicles';
  const isRareCategory = !isSpecialCategory && !isVehiclesCategory;

  return (
    <SectionCard
      title={isMn ? 'Ангилал' : 'Category'}
    >
      <View style={styles.choiceWrap}>
        {[NUMBER_CATEGORY_META, RARE_CATEGORY_META, VEHICLES_CATEGORY].map(cat => {
          if (!cat) return null;
          const isNumberGroup = cat.id === NUMBER_CATEGORY_META.id;
          const isRareGroup = cat.id === RARE_CATEGORY_META.id;
          const active = isNumberGroup ? isSpecialCategory : isRareGroup ? isRareCategory : isVehiclesCategory;
          return (
            <SelectionChip
              key={cat.id}
              active={active}
              label={cat.label[language] || cat.label.mn}
              icon={cat.icon}
              colors={colors}
              onPress={() => {
                if (isNumberGroup) {
                  if (!isSpecialCategory && form.title) {
                    updateField('title', formatNumberListingTitle(form.title));
                  }
                  clearError('images');
                  updateField('category', isSpecialCategory ? form.category : DEFAULT_SPECIAL_CATEGORY_ID);
                  return;
                }
                if (isRareGroup) {
                  clearError('images');
                  updateField('category', isRareCategory ? form.category : DEFAULT_RARE_CATEGORY_ID);
                  return;
                }
                clearError('images');
                updateField('category', cat.id);
              }}
            />
          );
        })}
      </View>

      {isSpecialCategory || (isRareCategory && RARE_CATEGORY_OPTIONS.length > 1) ? (
        <>
          <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
            {isSpecialCategory ? (isMn ? 'Дугаарын төрөл' : 'Number type') : (isMn ? 'Барааны төрөл' : 'Item type')}
          </Text>
          <View style={styles.choiceWrap}>
            {(isSpecialCategory ? SPECIAL_CATEGORY_OPTIONS : RARE_CATEGORY_OPTIONS).map(cat => {
              const active = form.category === cat.id;
              return (
                <SelectionChip
                  key={cat.id}
                  active={active}
                  label={cat.label[language] || cat.label.mn}
                  icon={cat.icon}
                  colors={colors}
                  onPress={() => {
                    if (cat.id === 'numbers' && form.title) {
                      updateField('title', formatNumberListingTitle(form.title));
                    }
                    if (cat.id === 'plates' && form.title) {
                      updateField('title', formatPlateListingTitle(form.title));
                    }
                    if (isSpecialListingCategory(cat.id)) {
                      clearError('images');
                    }
                    updateField('category', cat.id);
                  }}
                />
              );
            })}
          </View>
        </>
      ) : null}
    </SectionCard>
  );
}

function PlateSeriesPickerModal({
  visible,
  title,
  subtitle,
  options,
  selectedValue,
  colors,
  onSelect,
  onClose,
}) {
  const { language } = useUi();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <DismissibleBackdrop
        onPress={onClose}
        accessibilityLabel={language === 'mn' ? 'Сонголтын цонх хаах' : 'Close picker'}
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

function PhoneDigitPicker({
  visible,
  frame,
  options,
  selectedValue,
  colors,
  onSelect,
  onClose,
}) {
  const { language } = useUi();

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
        accessibilityLabel={language === 'mn' ? 'Сонголтын цонх хаах' : 'Close picker'}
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

function SpecialNumberBasics({ form, errors, colors, isMn, language, updateField, clearError }) {
  const inputRefs = useRef([]);
  const [platePicker, setPlatePicker] = useState(null);
  const [phonePickerIndex, setPhonePickerIndex] = useState(null);
  const [phonePickerFrame, setPhonePickerFrame] = useState(null);
  const [preferredPhoneCarrierId, setPreferredPhoneCarrierId] = useState(null);
  const isPhoneListing = form.category === 'numbers';
  const phoneCarrier = isPhoneListing ? getPhoneCarrierMeta(form.title) : null;
  const detectedCarrierId = phoneCarrier?.id && phoneCarrier.id !== 'generic' ? phoneCarrier.id : null;
  const selectedCarrierId = preferredPhoneCarrierId || detectedCarrierId;
  const pickerCarrierId = selectedCarrierId || 'generic';
  const segments = isPhoneListing ? getPhoneInputSegments(form.title) : getPlateInputSegments(form.title);
  const maxLengths = isPhoneListing ? [1, 1, 1, 1, 1, 1, 1, 1] : [1, 1, 1, 1, 2, 2];
  const boxWidths = isPhoneListing ? [34, 34, 34, 34, 34, 34, 34, 34] : [40, 40, 40, 40, 74, 50];

  useEffect(() => {
    if (!isPhoneListing && phonePickerIndex !== null) {
      setPhonePickerIndex(null);
      setPhonePickerFrame(null);
    }
  }, [isPhoneListing, phonePickerIndex]);

  useEffect(() => {
    if (!isPhoneListing) {
      setPreferredPhoneCarrierId(null);
    }
  }, [isPhoneListing]);

  useEffect(() => {
    if (!form.title.trim()) {
      setPreferredPhoneCarrierId(null);
    }
  }, [form.title]);

  const closePhonePicker = () => {
    setPhonePickerIndex(null);
    setPhonePickerFrame(null);
  };

  const openPhonePicker = index => {
    if (!isPhoneListing) {
      return;
    }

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

  const commitPhoneSegments = nextSegments => {
    if (!nextSegments.join('')) {
      setPreferredPhoneCarrierId(null);
    }

    updateField('title', buildPhoneTitleFromSegments(nextSegments));
    clearError('title');
  };

  const updateSegment = (index, text) => {
    if (isPhoneListing) {
      const cleanedValue = text.replace(/[^0-9*]/g, '').slice(-1);
      const nextSegments = [...segments];
      nextSegments[index] = cleanedValue;
      commitPhoneSegments(nextSegments);
      closePhonePicker();
      return;
    }

    const cleanedValue = (isPhoneListing || index < 4)
      ? text.replace(/\D/g, '').slice(0, maxLengths[index])
      : text.toUpperCase().replace(/[^A-Z\u0410-\u042F\u0401\u04E8\u04AE*]/gu, '').slice(0, maxLengths[index]);
    const nextSegments = [...segments];
    nextSegments[index] = cleanedValue;

    updateField(
      'title',
      isPhoneListing ? buildPhoneTitleFromSegments(nextSegments) : buildPlateTitleFromSegments(nextSegments)
    );
    clearError('title');

    if (cleanedValue.length === maxLengths[index] && inputRefs.current[index + 1]) {
      inputRefs.current[index + 1].focus();
    }
  };

  const handlePhoneDigitSelect = (index, value) => {
    updateSegment(index, value);
  };

  const handleCarrierSelect = carrierId => {
    setPreferredPhoneCarrierId(carrierId);
    closePhonePicker();
  };

  const handlePlateSeriesSelect = (kind, value) => {
    updateField('title', applyPlateSeriesSelection(form.title, kind, value));
    clearError('title');
    setPlatePicker(null);
  };

  return (
    <>
      <CategoryPickerSection
        form={form}
        colors={colors}
        language={language}
        isMn={isMn}
        updateField={updateField}
        clearError={clearError}
      />

      <SectionCard
        title={isMn ? 'Зар нэмэх' : 'Create listing'}
      >
        <View style={styles.specialHeaderRow}>
          <View style={styles.specialHeaderCopy}>
            <Text style={[styles.specialHeaderTitle, { color: colors.text }]}>
              {isMn ? 'Зар нэмэх' : 'Create listing'}
            </Text>
            <Text style={[styles.specialHeaderSub, { color: colors.textMuted }]}>
              {isPhoneListing
                ? (isMn ? 'Гар утасны дугаарын зар' : 'Phone number listing')
                : (isMn ? 'Авто машины дугаарын зар' : 'Car plate listing')}
            </Text>
          </View>
          <View style={[styles.specialHeaderBadge, { borderColor: colors.primary, backgroundColor: colors.surfaceRaised || colors.surface }]}>
            <Feather name={isPhoneListing ? 'phone' : 'tag'} size={16} color={colors.primary} />
            <Text style={[styles.specialHeaderBadgeText, { color: colors.primary }]}>
              {isPhoneListing ? (isMn ? 'Гар утасны дугаар' : 'Phone number') : (isMn ? 'Авто машины дугаар' : 'Car plate')}
            </Text>
          </View>
        </View>

        {isPhoneListing ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.specialCarrierRow}>
            {SUPPORTED_PHONE_CARRIERS.map(carrier => {
              const active = selectedCarrierId === carrier.id;

              return (
                <AppButton
                  key={carrier.id}
                  variant={active ? 'secondary' : 'outline'}
                  size="sm"
                  accessibilityLabel={carrier.label}
                  accessibilityState={{ selected: active }}
                  onPress={() => handleCarrierSelect(carrier.id)}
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
        ) : null}

        <Text style={[styles.specialNumberTitle, { color: colors.text }]}>
          {isMn ? 'ДУГААР' : 'NUMBER'}
        </Text>

        <View style={styles.specialComposerRow}>
          <View style={[styles.specialDigitsWrap, isPhoneListing ? styles.specialDigitsWrapPhone : styles.specialDigitsWrapPlate]}>
            {segments.map((segment, index) => {
              if (!isPhoneListing && index >= 4) {
                const isSeries2 = index === 4;
                const displayValue = segment || (isSeries2 ? '**' : '*');

                return (
                  <AppButton
                    key={`${form.category}-${index}`}
                    variant={segment ? 'secondary' : 'outline'}
                    size="sm"
                    label={displayValue}
                    accessibilityLabel={isMn
                      ? `${isSeries2 ? 'Эхний 2 сери' : 'Сүүлийн сери'} сонгох`
                      : `Choose ${isSeries2 ? 'first 2 letters' : 'last letter'}`}
                    accessibilityState={{ selected: Boolean(segment) }}
                    style={[styles.specialSeriesButton, { width: boxWidths[index] }]}
                    onPress={() => setPlatePicker(isSeries2 ? 'series2' : 'series3')}
                  />
                );
              }

              if (isPhoneListing) {
                return (
                  <View
                    key={`${form.category}-${index}`}
                    ref={ref => { inputRefs.current[index] = ref; }}
                    collapsable={false}
                    style={[
                      styles.specialDigitSlot,
                      phonePickerIndex === index && styles.specialDigitSlotActive,
                      { width: boxWidths[index] },
                    ]}
                  >
                    <AppButton
                      variant={segment ? 'secondary' : 'outline'}
                      size="sm"
                      label={segment || '*'}
                      accessibilityLabel={isMn
                        ? `${index + 1}-р цифр сонгох`
                        : `Choose digit ${index + 1}`}
                      accessibilityState={{ selected: Boolean(segment) }}
                      onPress={() => openPhonePicker(index)}
                      style={[
                        styles.specialDigitInput,
                        styles.specialDigitInputPhone,
                        styles.specialDigitButton,
                        {
                          width: '100%',
                          borderColor: segment ? colors.primary : colors.stroke,
                          backgroundColor: colors.surfaceRaised || colors.surface,
                        },
                      ]}
                    />
                  </View>
                );
              }

              return (
                <View
                  key={`${form.category}-${index}`}
                  style={[
                    styles.specialDigitSlot,
                    { width: boxWidths[index] },
                  ]}
                >
                  <TextInput
                    ref={ref => { inputRefs.current[index] = ref; }}
                    value={segment}
                    onChangeText={text => updateSegment(index, text)}
                    placeholder=" "
                    placeholderTextColor={colors.textFaint}
                    keyboardType={index < 4 ? 'number-pad' : 'default'}
                    autoCapitalize="characters"
                    selectionColor={colors.primary}
                    maxLength={maxLengths[index]}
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

        {isPhoneListing ? (
          <PhoneDigitPicker
            visible={phonePickerIndex !== null}
            frame={phonePickerFrame}
            options={getPhoneDigitPickerOptions(phonePickerIndex ?? 0, pickerCarrierId)}
            selectedValue={phonePickerIndex !== null ? segments[phonePickerIndex] : ''}
            colors={colors}
            onSelect={value => phonePickerIndex !== null && handlePhoneDigitSelect(phonePickerIndex, value)}
            onClose={closePhonePicker}
          />
        ) : null}

        {errors.title ? <Text style={[styles.errorText, { color: colors.danger }]}>{errors.title}</Text> : null}
      </SectionCard>

      {!isPhoneListing ? (
        <PlateSeriesPickerModal
          visible={Boolean(platePicker)}
          title={isMn ? 'Сонгоно уу' : 'Choose'}
          subtitle={platePicker === 'series2'
            ? (isMn ? 'Эхний 2 сери.' : 'First 2 series.')
            : (isMn ? '3 дахь сери.' : '3rd series.')}
          options={platePicker === 'series2' ? PLATE_SERIES_OPTIONS : PLATE_SUFFIX_OPTIONS}
          selectedValue={platePicker === 'series2' ? segments[4] : segments[5]}
          colors={colors}
          onSelect={value => handlePlateSeriesSelect(platePicker, value)}
          onClose={() => setPlatePicker(null)}
        />
      ) : null}
    </>
  );
}

const VEHICLE_FUEL_OPTIONS = [
  { id: 'petrol', labelMn: 'Бензин', labelEn: 'Petrol' },
  { id: 'diesel', labelMn: 'Дизель', labelEn: 'Diesel' },
  { id: 'hybrid', labelMn: 'Гибрид', labelEn: 'Hybrid' },
  { id: 'electric', labelMn: 'Цахилгаан', labelEn: 'Electric' },
  { id: 'lpg', labelMn: 'Хий (LPG)', labelEn: 'LPG' },
];

const VEHICLE_TRANSMISSION_OPTIONS = [
  { id: 'automatic', labelMn: 'Автомат', labelEn: 'Automatic' },
  { id: 'manual', labelMn: 'Механик', labelEn: 'Manual' },
  { id: 'cvt', labelMn: 'CVT', labelEn: 'CVT' },
];

function StepBasics({ form, errors, colors, isMn, language, updateField, clearError }) {
  const isSpecialCategory = isSpecialListingCategory(form.category);
  const isVehicle = form.category === 'vehicles';

  if (isSpecialCategory) {
    return (
      <SpecialNumberBasics
        form={form}
        errors={errors}
        colors={colors}
        isMn={isMn}
        language={language}
        updateField={updateField}
        clearError={clearError}
      />
    );
  }

  return (
    <>
      <SectionCard
        title={isMn ? 'Үндсэн мэдээлэл' : 'Core details'}
      >
        <View style={styles.fieldWrap}>
          <FormField
            label={isVehicle ? (isMn ? 'Машины Марка' : 'Car Make / Model') : (isMn ? 'Барааны нэр' : 'Item name')}
            value={form.title}
            onChangeText={v => {
              updateField('title', v);
              clearError('title');
            }}
            placeholder={isVehicle
              ? (isMn ? 'Toyota Land Cruiser, Hyundai Tucson...' : 'Toyota Land Cruiser, Hyundai Tucson...')
              : getTitlePlaceholder(form.category, isMn)}
          />
          {errors.title ? <Text style={[styles.errorText, { color: colors.danger }]}>{errors.title}</Text> : null}
        </View>

        {isVehicle ? (
          <>
            <View style={styles.vehicleRow}>
              <View style={[styles.fieldWrap, { flex: 1 }]}>
                <FormField
                  label={isMn ? 'Он жил' : 'Year'}
                  value={form.vehicleYear}
                  onChangeText={v => updateField('vehicleYear', v)}
                  placeholder="2018"
                  keyboardType="numeric"
                />
              </View>
              <View style={[styles.fieldWrap, { flex: 1 }]}>
                <FormField
                  label={isMn ? 'Гүйлт (км)' : 'Mileage (km)'}
                  value={form.vehicleMileage}
                  onChangeText={v => updateField('vehicleMileage', v)}
                  placeholder="85000"
                  keyboardType="numeric"
                />
              </View>
            </View>
            <View style={styles.vehicleRow}>
              <View style={[styles.fieldWrap, { flex: 1 }]}>
                <FormField
                  label={isMn ? 'Өнгө' : 'Color'}
                  value={form.vehicleColor}
                  onChangeText={v => updateField('vehicleColor', v)}
                  placeholder={isMn ? 'Цагаан, хар...' : 'White, black...'}
                />
              </View>
            </View>
            <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
              {isMn ? 'Түлш' : 'Fuel type'}
            </Text>
            <View style={styles.choiceWrap}>
              {VEHICLE_FUEL_OPTIONS.map(opt => {
                const active = form.vehicleFuelType === opt.id;
                return (
                  <SelectionChip
                    key={opt.id}
                    active={active}
                    label={isMn ? opt.labelMn : opt.labelEn}
                    colors={colors}
                    onPress={() => updateField('vehicleFuelType', opt.id)}
                  />
                );
              })}
            </View>
            <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
              {isMn ? 'Хурдны хайрцаг' : 'Transmission'}
            </Text>
            <View style={styles.choiceWrap}>
              {VEHICLE_TRANSMISSION_OPTIONS.map(opt => {
                const active = form.vehicleTransmission === opt.id;
                return (
                  <SelectionChip
                    key={opt.id}
                    active={active}
                    label={isMn ? opt.labelMn : opt.labelEn}
                    colors={colors}
                    onPress={() => updateField('vehicleTransmission', opt.id)}
                  />
                );
              })}
            </View>
            <View style={styles.fieldWrap}>
              <FormField
                label={isMn ? 'Нэмэлт мэдээлэл' : 'Additional info'}
                value={form.description}
                onChangeText={v => { updateField('description', v); clearError('description'); }}
                placeholder={isMn ? 'Засвар, нэмэлт тоноглол, онцлог...' : 'Repairs, extras, special notes...'}
                multiline
              />
              {errors.description ? <Text style={[styles.errorText, { color: colors.danger }]}>{errors.description}</Text> : null}
            </View>
          </>
        ) : (
          <View style={styles.fieldWrap}>
            <FormField
              label={isMn ? 'Тайлбар' : 'Description'}
              value={form.description}
              onChangeText={v => { updateField('description', v); clearError('description'); }}
              placeholder={isMn ? 'Барааны дэлгэрэнгүй мэдээлэл, онцлог шинж...' : 'Detailed info, special features, history...'}
              multiline
            />
            {errors.description ? <Text style={[styles.errorText, { color: colors.danger }]}>{errors.description}</Text> : null}
          </View>
        )}

        <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
          {isMn ? 'Барааны нөхцөл' : 'Item condition'}
        </Text>
        <View style={styles.conditionGrid}>
          {CONDITION_OPTIONS.map(cond => {
            const active = form.condition === cond.id;
            return (
              <SelectionChip
                key={cond.id}
                active={active}
                label={isMn ? cond.labelMn : cond.labelEn}
                icon={cond.icon}
                colors={colors}
                onPress={() => { updateField('condition', cond.id); clearError('condition'); }}
              />
            );
          })}
        </View>
        {errors.condition ? <Text style={[styles.errorText, { color: colors.danger }]}>{errors.condition}</Text> : null}
      </SectionCard>

      <CategoryPickerSection
        form={form}
        colors={colors}
        language={language}
        isMn={isMn}
        updateField={updateField}
        clearError={clearError}
      />
    </>
  );
}

function StepAuction({ form, errors, colors, isMn, updateField, clearError }) {
  return (
    <>
      <SectionCard
        title={isMn ? 'Аукционы төрөл' : 'Auction type'}
      >
        {AUCTION_TYPES.map(type => {
          const active = form.auctionType === type.id;
          return (
            <ListRow
              key={type.id}
              icon={type.icon}
              title={isMn ? type.labelMn : type.labelEn}
              subtitle={isMn ? type.descMn : type.descEn}
              trailing={active ? <Feather name="check-circle" size={20} color={colors.primary} /> : null}
              showChevron={false}
              variant="default"
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              onPress={() => updateField('auctionType', type.id)}
            />
          );
        })}
      </SectionCard>

      <SectionCard
        title={isMn ? 'Үнийн тохиргоо' : 'Price settings'}
      >
        <View style={styles.fieldWrap}>
          <FormField
            label={isMn ? 'Эхлэх үнэ (₮)' : 'Starting price (₮)'}
            value={form.startPrice}
            onChangeText={v => { updateField('startPrice', v); clearError('startPrice'); }}
            placeholder="100,000"
            numeric
          />
          {errors.startPrice ? <Text style={[styles.errorText, { color: colors.danger }]}>{errors.startPrice}</Text> : null}
        </View>

        <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
          {isMn ? 'Хамгийн бага өсөлт' : 'Minimum bid increment'}
        </Text>
        <View style={styles.choiceWrap}>
          {BID_INCREMENT_OPTIONS.map(opt => {
            const active = form.bidIncrement === opt.value;
            return (
              <SelectionChip
                key={opt.value}
                active={active}
                label={isMn ? opt.labelMn : opt.labelEn}
                icon="trending-up"
                colors={colors}
                onPress={() => updateField('bidIncrement', opt.value)}
              />
            );
          })}
        </View>
      </SectionCard>

      <SectionCard
        title={isMn ? 'Нөөц үнэ' : 'Reserve price'}
      >
        <View style={styles.switchRow}>
          <View style={styles.switchInfo}>
            <Text style={[styles.switchLabel, { color: colors.text }]}>
              {isMn ? 'Нөөц үнэ тохируулах' : 'Set a reserve price'}
            </Text>
          </View>
          <Switch
            value={form.enableReserve}
            onValueChange={v => updateField('enableReserve', v)}
            trackColor={{ false: colors.stroke, true: colors.accentSoft }}
            thumbColor={form.enableReserve ? colors.accent : colors.textFaint}
          />
        </View>
        {form.enableReserve && (
          <View style={styles.fieldWrap}>
            <FormField
              label={isMn ? 'Нөөц үнэ (₮)' : 'Reserve price (₮)'}
              value={form.reservePrice}
              onChangeText={v => { updateField('reservePrice', v); clearError('reservePrice'); }}
              placeholder="500,000"
              numeric
            />
            {errors.reservePrice ? (
              <Text style={[styles.errorText, { color: colors.danger }]}>{errors.reservePrice}</Text>
            ) : null}
          </View>
        )}
      </SectionCard>

      <SectionCard
        title={isMn ? 'Шууд авах үнэ' : 'Buy Now price'}
      >
        <View style={styles.switchRow}>
          <View style={styles.switchInfo}>
            <Text style={[styles.switchLabel, { color: colors.text }]}>
              {isMn ? 'Шууд авах үнэ тохируулах' : 'Enable Buy Now'}
            </Text>
          </View>
          <Switch
            value={form.enableBuyNow}
            onValueChange={v => updateField('enableBuyNow', v)}
            trackColor={{ false: colors.stroke, true: colors.successSoft }}
            thumbColor={form.enableBuyNow ? colors.success : colors.textFaint}
          />
        </View>
        {form.enableBuyNow && (
          <View style={styles.fieldWrap}>
            <FormField
              label={isMn ? 'Шууд авах үнэ (₮)' : 'Buy Now price (₮)'}
              value={form.buyNowPrice}
              onChangeText={v => { updateField('buyNowPrice', v); clearError('buyNowPrice'); }}
              placeholder="800,000"
              numeric
            />
            {errors.buyNowPrice ? (
              <Text style={[styles.errorText, { color: colors.danger }]}>{errors.buyNowPrice}</Text>
            ) : null}
            {form.buyNowPrice && form.startPrice && Number(form.startPrice) > 0 && (
              <View style={[styles.priceCompareBanner, { backgroundColor: colors.successSoft }]}>
                <Feather name="info" size={13} color={colors.success} />
                <Text style={[styles.priceCompareText, { color: colors.success }]}>
                  {isMn
                    ? `Эхлэх үнээс ${Math.round((Number(form.buyNowPrice) / Number(form.startPrice) - 1) * 100)}% өндөр.`
                    : `${Math.round((Number(form.buyNowPrice) / Number(form.startPrice) - 1) * 100)}% above starting price.`}
                </Text>
              </View>
            )}
          </View>
        )}
      </SectionCard>

      <SectionCard
        title={isMn ? 'Дуудлагын хугацаа' : 'Auction duration'}
      >
        <View style={styles.choiceWrap}>
          {DURATION_OPTIONS.map(duration => {
            const active = form.durationHours === duration;
            return (
              <SelectionChip
                key={duration}
                active={active}
                label={`${duration} ${isMn ? 'цаг' : 'hrs'}`}
                icon="clock"
                colors={colors}
                onPress={() => updateField('durationHours', duration)}
              />
            );
          })}
        </View>
      </SectionCard>

      <SectionCard
        title={isMn ? 'Эхлэх хугацаа' : 'Start time'}
      >
        <Text style={[styles.helperText, { color: colors.textMuted }]}>
          {isMn
            ? 'Админ баталсны дараа дуудлага хэзээ эхлэхийг сонгоно.'
            : 'Choose when the auction starts after admin approval.'}
        </Text>
        <View style={styles.choiceWrap}>
          {START_DELAY_OPTIONS.map(delay => {
            const active = Number(form.startDelayHours || 0) === delay;
            const label = delay === 0
              ? (isMn ? 'Шууд эхлэх' : 'Start now')
              : `${delay} ${isMn ? 'цагийн дараа' : 'hrs later'}`;
            return (
              <SelectionChip
                key={delay}
                active={active}
                label={label}
                icon={delay === 0 ? 'zap' : 'calendar'}
                colors={colors}
                onPress={() => updateField('startDelayHours', delay)}
              />
            );
          })}
        </View>
        {Number(form.startDelayHours || 0) > 0 ? (
          <View style={[styles.schedulePreview, { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}>
            <Feather name="bell" size={14} color={colors.primary} />
            <Text style={[styles.schedulePreviewText, { color: colors.primary }]}>
              {isMn
                ? `Төлөвлөсөн эхлэх цаг: ${formatDateTime(Date.now() + Number(form.startDelayHours) * 60 * 60 * 1000)}`
                : `Planned start: ${formatDateTime(Date.now() + Number(form.startDelayHours) * 60 * 60 * 1000)}`}
            </Text>
          </View>
        ) : null}
      </SectionCard>

      <FeaturedListingSection
        form={form}
        colors={colors}
        isMn={isMn}
        updateField={updateField}
      />
    </>
  );
}

function FeaturedListingSection({ form, colors, isMn, updateField }) {
  const isNumberListing = isSpecialListingCategory(form.category);
  const alertLine = isMn
    ? (isNumberListing
      ? 'Энд орсон бүх дугаар онцлогдохыг анхаарна уу!'
      : 'Энд орсон бүх зар онцлогдохыг анхаарна уу!')
    : (isNumberListing
      ? 'All numbers in this section will be highlighted.'
      : 'All listings in this section will be highlighted.');
  const chargeLine = isMn
    ? (isNumberListing
      ? 'Төлбөр дугаар болгоны тоогоор бодогдоно.'
      : 'Төлбөр зар болгоны тоогоор бодогдоно.')
    : (isNumberListing
      ? 'The fee is calculated per number listing.'
      : 'The fee is calculated per listing.');

  return (
    <SectionCard
      title={isMn ? 'Онцгой зар' : 'Featured listing'}
    >
      <ListRow
        icon="star"
        title={isMn ? 'Онцгой зар болгох' : 'Mark as featured'}
        showChevron={false}
        trailing={form.specialHighlight
          ? <Feather name="check-circle" size={20} color={colors.primary} />
          : null}
        accessibilityState={{ selected: form.specialHighlight }}
        onPress={() => updateField('specialHighlight', !form.specialHighlight)}
      />

      {form.specialHighlight ? (
        <View style={[styles.featuredNoticeCard, { backgroundColor: colors.warningSoft, borderColor: colors.warning }]}>
          <Text style={[styles.featuredNoticeTitle, { color: colors.warning }]}>
            {isMn ? 'ОНЦГОЙ ЗАР' : 'FEATURED LISTING'}
          </Text>
          <Text style={[styles.featuredNoticeBody, { color: colors.text }]}>
            {alertLine}
          </Text>
          <Text style={[styles.featuredNoticeBody, { color: colors.text }]}>
            {chargeLine}
          </Text>
          <Text style={[styles.featuredNoticeFee, { color: colors.warning }]}>
            {isMn ? `Төлбөр: ${FEATURED_LISTING_FEE_LABEL}` : `Fee: ${FEATURED_LISTING_FEE_LABEL}`}
          </Text>
        </View>
      ) : null}
    </SectionCard>
  );
}

function StepShipping({ form, colors, isMn, updateField, showLocationPicker, setShowLocationPicker }) {
  return (
    <>
      <SectionCard
        title={isMn ? 'Хүргэлтийн сонголт' : 'Delivery options'}
      >
        {SHIPPING_TYPES.map(type => {
          const active = form.shippingType === type.id;
          return (
            <ListRow
              key={type.id}
              icon={type.icon}
              title={isMn ? type.labelMn : type.labelEn}
              trailing={active ? <Feather name="check-circle" size={20} color={colors.primary} /> : null}
              showChevron={false}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              onPress={() => updateField('shippingType', type.id)}
            />
          );
        })}

        {(form.shippingType === 'delivery' || form.shippingType === 'both') && (
          <>
            <FormField
              label={isMn ? 'Хүргэлтийн зардал (₮)' : 'Shipping cost (₮)'}
              value={form.shippingCost}
              onChangeText={v => updateField('shippingCost', v)}
              placeholder="5000"
              numeric
            />
            <FormField
              label={isMn ? 'Хүргэлтийн тайлбар' : 'Shipping note'}
              value={form.shippingNote}
              onChangeText={v => updateField('shippingNote', v)}
              placeholder={isMn ? 'Хаашаа хүргэдэг, хугацаа, нөхцөл...' : 'Delivery area, timing, conditions...'}
              multiline
            />
          </>
        )}
      </SectionCard>

      <SectionCard
        title={isMn ? 'Байршил' : 'Location'}
      >
        <ListRow
          icon="map-pin"
          title={form.location || (isMn ? 'Байршил сонгох...' : 'Select location...')}
          onPress={() => setShowLocationPicker(!showLocationPicker)}
          accessibilityState={{ expanded: showLocationPicker }}
        />

        {showLocationPicker && (
          <View style={[styles.locationList, { borderColor: colors.stroke, backgroundColor: colors.surface }]}>
            {LOCATION_OPTIONS.map(loc => (
              <ListRow
                key={loc}
                icon="map-pin"
                title={loc}
                showChevron={false}
                accessibilityState={{ selected: form.location === loc }}
                trailing={form.location === loc
                  ? <Feather name="check" size={20} color={colors.primary} />
                  : null}
                onPress={() => { updateField('location', loc); setShowLocationPicker(false); }}
              />
            ))}
          </View>
        )}
      </SectionCard>
    </>
  );
}

function SelectionChip({ active, label, icon, colors, onPress }) {
  return (
    <AppButton
      variant={active ? 'secondary' : 'outline'}
      size="md"
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      style={styles.choiceChip}
      onPress={onPress}
    >
      <View style={styles.choiceContent}>
        {icon ? <Feather name={icon} size={buttonTokens.iconSize} color={active ? colors.primary : colors.textMuted} /> : null}
        <Text numberOfLines={1} style={[styles.choiceText, { color: active ? colors.primary : colors.text }]}>
          {label}
        </Text>
        {active ? <Feather name="check" size={buttonTokens.iconSize} color={colors.primary} /> : null}
      </View>
    </AppButton>
  );
}

function StepMedia({ form, errors, colors, isMn, updateField, pickImages, removeImage, addTag, removeTag, handleTagInputSubmit }) {
  const categoryId = normalizeCategoryId(form.category);
  const imageRequired = !isSpecialListingCategory(categoryId);
  const suggestions = (SUGGESTED_TAGS[categoryId] || []).filter(s => !form.tags.includes(s));
  const previewItem = {
    category: categoryId,
    title: form.title || (categoryId === 'numbers' ? '9911 2233' : '6666 УБ*'),
  };

  const tagSection = (
    <SectionCard
      title={isMn ? 'Таг / Түлхүүр үг' : 'Tags / Keywords'}
    >
      {form.tags.length > 0 && (
        <View style={styles.tagRow}>
          {form.tags.map(tag => (
            <AppButton
              key={tag}
              variant="secondary"
              size="sm"
              icon="x"
              label={`#${tag}`}
              accessibilityLabel={isMn ? `${tag} тагийг хасах` : `Remove ${tag} tag`}
              onPress={() => removeTag(tag)}
            />
          ))}
        </View>
      )}

      {form.tags.length < 8 && (
        <View style={[styles.tagInputRow, { borderColor: colors.stroke, backgroundColor: colors.surface }]}>
          <TextInput
            style={[styles.tagInput, { color: colors.text }]}
            value={form.customTagInput}
            onChangeText={v => updateField('customTagInput', v)}
            onSubmitEditing={handleTagInputSubmit}
            placeholder={isMn ? 'Таг нэмэх...' : 'Add a tag...'}
            placeholderTextColor={colors.textFaint}
            returnKeyType="done"
          />
          <IconButton
            icon="plus"
            accessibilityLabel={isMn ? 'Таг нэмэх' : 'Add tag'}
            variant="primary"
            onPress={handleTagInputSubmit}
          />
        </View>
      )}

      {suggestions.length > 0 && (
        <>
          <Text style={[styles.suggestedLabel, { color: colors.textMuted }]}>
            {isMn ? 'Санал болгох:' : 'Suggestions:'}
          </Text>
          <View style={styles.tagRow}>
            {suggestions.slice(0, 5).map(s => (
              <AppButton
                key={s}
                variant="outline"
                size="sm"
                icon="plus"
                label={s}
                accessibilityLabel={isMn ? `${s} таг нэмэх` : `Add ${s} tag`}
                onPress={() => addTag(s)}
              />
            ))}
          </View>
        </>
      )}
    </SectionCard>
  );

  if (!imageRequired) {
    return (
      <>
        <SectionCard
          title={isMn ? 'Preview' : 'Preview'}
        >
          <View style={[styles.specialPreviewWrap, { borderColor: colors.stroke, backgroundColor: colors.surfaceAlt }]}>
            <SpecialListingPreview
              item={previewItem}
              priceLabel={form.startPrice ? formatCurrency(Number(form.startPrice || 0)) : undefined}
            />
          </View>
          {errors.images ? (
            <Text style={[styles.errorText, { color: colors.danger }]}>{errors.images}</Text>
          ) : null}
        </SectionCard>

        {tagSection}
      </>
    );
  }

  return (
    <>
      <SectionCard
        title={isMn ? 'Барааны зураг' : 'Product images'}
      >
        <View style={styles.imageActionRow}>
          <AppButton
            variant="secondary"
            size="md"
            fullWidth
            icon="camera"
            label={isMn ? `Зураг сонгох (${form.images.length}/5)` : `Add images (${form.images.length}/5)`}
            onPress={pickImages}
          />
          {form.images.length > 0 && (
            <AppButton
              variant="outline"
              size="md"
              fullWidth
              icon="trash-2"
              label={isMn ? 'Бүгдийг арилгах' : 'Clear all'}
              onPress={() => updateField('images', [])}
            />
          )}
        </View>

        {form.images.length === 0 ? (
          <View style={[styles.emptyImageBox, { borderColor: colors.stroke, backgroundColor: colors.surfaceAlt }]}>
            <Feather name="image" size={32} color={colors.textFaint} />
            <Text style={[styles.emptyImageText, { color: colors.textMuted }]}>
              {imageRequired
                ? (isMn ? 'Хамгийн ихдээ 5 зураг оруулна уу' : 'Add up to 5 images')
                : (isMn ? 'Зураг оруулаагүй байна' : 'No images added yet')}
            </Text>
            <Text style={[styles.emptyImageHint, { color: colors.textFaint }]}>
              {imageRequired
                ? (isMn ? 'Машин болон ховор бараанд 1-5 бодит зураг оруулна уу.' : 'Upload 1 to 5 real images for cars and rare items.')
                : (isMn ? 'Дугаарын listing-д систем өөрөө харагдах preview үүсгэнэ.' : 'Number listings can use the generated visual preview.')}
            </Text>
          </View>
        ) : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.imageRow}>
              {form.images.map((uri, idx) => (
                <View key={uri} style={styles.previewCard}>
                  <Image source={{ uri }} style={styles.previewImage} resizeMode="cover" />
                  <View style={[styles.previewBadge, { backgroundColor: idx === 0 ? colors.gold : colors.primary }]}>
                    <Text style={[styles.previewBadgeText, { color: colors.white }]}>
                      {idx === 0 ? (isMn ? 'Гол' : 'Main') : `${idx + 1}`}
                    </Text>
                  </View>
                  <IconButton
                    icon="x"
                    variant="dangerOutline"
                    accessibilityLabel={isMn ? 'Зургийг хасах' : 'Remove image'}
                    style={styles.removeBadge}
                    onPress={() => removeImage(uri)}
                  />
                </View>
              ))}
            </ScrollView>
          </>
        )}

        {errors.images ? (
          <Text style={[styles.errorText, { color: colors.danger }]}>{errors.images}</Text>
        ) : null}
      </SectionCard>

      {tagSection}
    </>
  );
}

function StepPreview({ form, colors, isMn, language, selectedAuctionType, selectedCondition }) {
  const startPriceNum = Number(form.startPrice) || 0;
  const reservePriceNum = Number(form.reservePrice) || 0;
  const buyNowPriceNum = Number(form.buyNowPrice) || 0;
  const shippingCostNum = Number(form.shippingCost) || 0;
  const selectedCat = CATEGORY_OPTIONS.find(c => c.id === normalizeCategoryId(form.category)) || CATEGORY_OPTIONS[0];

  return (
    <>
      <SectionCard title={isMn ? 'Барааны мэдээлэл' : 'Item info'}>
        <PreviewRow label={isMn ? 'Нэр' : 'Name'} value={form.title || '—'} colors={colors} />
        <PreviewRow
          label={isMn ? 'Ангилал' : 'Category'}
          value={selectedCat.label[language] || selectedCat.label.mn}
          colors={colors}
        />
        <PreviewRow
          label={isMn ? 'Нөхцөл' : 'Condition'}
          value={isMn ? selectedCondition.labelMn : selectedCondition.labelEn}
          colors={colors}
        />
        <PreviewRow label={isMn ? 'Тайлбар' : 'Description'} value={form.description || '—'} colors={colors} multiline />
      </SectionCard>

      <SectionCard title={isMn ? 'Аукционы тохиргоо' : 'Auction settings'}>
        <PreviewRow
          label={isMn ? 'Төрөл' : 'Type'}
          value={isMn ? selectedAuctionType.labelMn : selectedAuctionType.labelEn}
          colors={colors}
        />
        <PreviewRow
          label={isMn ? 'Эхлэх үнэ' : 'Start price'}
          value={startPriceNum > 0 ? formatCurrency(startPriceNum) : '—'}
          colors={colors}
        />
        {form.enableReserve && reservePriceNum > 0 && (
          <PreviewRow label={isMn ? 'Нөөц үнэ' : 'Reserve'} value={formatCurrency(reservePriceNum)} colors={colors} valueColor={colors.warning} />
        )}
        {form.enableBuyNow && buyNowPriceNum > 0 && (
          <PreviewRow label={isMn ? 'Шууд авах' : 'Buy Now'} value={formatCurrency(buyNowPriceNum)} colors={colors} valueColor={colors.success} />
        )}
        <PreviewRow
          label={isMn ? 'Хамгийн бага өсөлт' : 'Min increment'}
          value={formatCurrency(form.bidIncrement)}
          colors={colors}
        />
        <PreviewRow
          label={isMn ? 'Хугацаа' : 'Duration'}
          value={`${form.durationHours} ${isMn ? 'цаг' : 'hours'}`}
          colors={colors}
        />
        <PreviewRow
          label={isMn ? 'Эхлэх' : 'Starts'}
          value={Number(form.startDelayHours || 0) > 0
            ? (isMn ? `${form.startDelayHours} цагийн дараа` : `${form.startDelayHours} hrs after approval`)
            : (isMn ? 'Батлагдмагц шууд' : 'Immediately after approval')}
          colors={colors}
        />
      </SectionCard>

      <SectionCard title={isMn ? 'Хүргэлт ба байршил' : 'Shipping & location'}>
        <PreviewRow
          label={isMn ? 'Хүргэлт' : 'Shipping'}
          value={SHIPPING_TYPES.find(s => s.id === form.shippingType)?.[isMn ? 'labelMn' : 'labelEn'] || form.shippingType}
          colors={colors}
        />
        {shippingCostNum > 0 && (
          <PreviewRow label={isMn ? 'Хүргэлтийн зардал' : 'Shipping cost'} value={formatCurrency(shippingCostNum)} colors={colors} />
        )}
        {form.location ? (
          <PreviewRow label={isMn ? 'Байршил' : 'Location'} value={form.location} colors={colors} />
        ) : null}
      </SectionCard>

      {form.images.length > 0 && (
        <SectionCard title={isMn ? `Зурагнууд (${form.images.length})` : `Photos (${form.images.length})`}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.imageRow}>
            {form.images.map((uri, idx) => (
              <View key={uri} style={[styles.previewCard, { width: 80, height: 80 }]}>
                <Image source={{ uri }} style={styles.previewImage} resizeMode="cover" />
                {idx === 0 && (
                  <View style={[styles.previewBadge, { backgroundColor: colors.gold }]}>
                    <Text style={[styles.previewBadgeText, { color: colors.white }]}>
                      {isMn ? 'Гол' : 'Main'}
                    </Text>
                  </View>
                )}
              </View>
            ))}
          </ScrollView>
        </SectionCard>
      )}

      {form.tags.length > 0 && (
        <SectionCard title={isMn ? 'Тагнууд' : 'Tags'}>
          <View style={styles.tagRow}>
            {form.tags.map(tag => (
              <View key={tag} style={[styles.tagChip, { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}>
                <Text style={[styles.tagText, { color: colors.primary }]}>#{tag}</Text>
              </View>
            ))}
          </View>
        </SectionCard>
      )}
    </>
  );
}

function PreviewRow({ label, value, colors, valueColor, multiline }) {
  return (
    <View style={[styles.previewRow, multiline && { alignItems: 'flex-start' }]}>
      <Text style={[styles.previewKey, { color: colors.textMuted }]}>{label}</Text>
      <Text
        style={[styles.previewVal, { color: valueColor || colors.text }]}
        numberOfLines={multiline ? 4 : 1}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  progressContainer: {
    marginBottom: spacing.s4,
  },
  progressTrack: {
    height: 4,
    borderRadius: radii.sm,
    overflow: 'hidden',
    marginBottom: spacing.s3,
  },
  progressBar: {
    height: '100%',
    borderRadius: radii.sm,
  },
  stepRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.s2,
  },
  stepItem: {
    alignItems: 'center',
    gap: spacing.s1,
  },
  stepCircle: {
    width: 22,
    height: 22,
    borderRadius: radii.md,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNum: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
  stepLabel: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
  guestContainer: {
    alignItems: 'center',
    gap: spacing.s4,
    paddingVertical: spacing.s5,
  },
  guestIconWrap: {
    width: 72,
    height: 72,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestTitle: {
    ...typography.title,
  },
  guestBody: {
    ...typography.body,
    textAlign: 'center',
  },
  fieldWrap: {
    gap: spacing.s2,
  },
  fieldLabel: {
    ...typography.caption,
    marginTop: spacing.s3,
    marginBottom: spacing.s2,
  },
  errorText: {
    ...typography.caption,
    marginTop: spacing.s1,
  },
  conditionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s2,
  },
  choiceWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s2,
  },
  choiceChip: {
    flex: 1,
  },
  choiceContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s2,
  },
  choiceText: {
    ...typography.body,
    fontSize: buttonTokens.sizes.md.fontSize,
    fontWeight: buttonTokens.sizes.md.fontWeight,
    flexShrink: 1,
  },
  helperText: {
    ...typography.caption,
    marginBottom: spacing.s3,
  },
  schedulePreview: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.s3,
    marginTop: spacing.s3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s2,
  },
  schedulePreviewText: {
    ...typography.caption,
    flex: 1,
    fontWeight: '700',
  },
  specialHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.s4,
    marginBottom: spacing.s4,
  },
  specialHeaderCopy: {
    flex: 1,
    gap: spacing.s1,
  },
  specialHeaderTitle: {
    ...typography.heading,
  },
  specialHeaderSub: {
    ...typography.body,
  },
  specialHeaderBadge: {
    minHeight: 42,
    borderWidth: 1,
    borderRadius: radii.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
    paddingHorizontal: spacing.s4,
  },
  specialHeaderBadgeText: {
    ...typography.caption,
  },
  specialCarrierRow: {
    gap: spacing.s3,
    paddingBottom: spacing.s3,
  },
  specialCarrierChip: {
    minHeight: 46,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s2,
    paddingLeft: spacing.s2,
    paddingRight: spacing.s4,
  },
  specialCarrierIconWrap: {
    width: 30,
    height: 30,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  specialCarrierLabel: {
    ...typography.bodyStrong,
    fontSize: typography.caption.fontSize,
  },
  specialNumberTitle: {
    ...typography.display,
    textAlign: 'center',
    marginTop: spacing.s3,
    marginBottom: spacing.s3,
  },
  specialComposerRow: {
    gap: spacing.s4,
    zIndex: 3,
  },
  specialDigitsWrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  specialDigitsWrapPhone: {
    flexWrap: 'nowrap',
    justifyContent: 'space-between',
    gap: 0,
  },
  specialDigitsWrapPlate: {
    flexWrap: 'nowrap',
    justifyContent: 'space-between',
    gap: 0,
  },
  specialDigitInput: {
    height: 64,
    borderWidth: 1.5,
    borderRadius: radii.lg,
    textAlign: 'center',
    ...typography.display,
    fontSize: typography.display.fontSize,
    lineHeight: 28,
  },
  specialDigitInputPhone: {
    height: 58,
    borderRadius: radii.md,
    fontSize: typography.heading.fontSize,
    lineHeight: 26,
  },
  specialDigitButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  specialDigitButtonText: {
    ...typography.display,
    textAlign: 'center',
    fontSize: typography.display.fontSize,
    lineHeight: 28,
  },
  specialDigitButtonTextPhone: {
    fontSize: typography.heading.fontSize,
    lineHeight: 26,
  },
  specialDigitInputPlate: {
    height: 72,
    borderRadius: radii.lg,
    fontSize: typography.display.fontSize,
    lineHeight: 28,
  },
  specialDigitSlot: {
    position: 'relative',
  },
  specialDigitSlotActive: {
    zIndex: 12,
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
  specialSeriesButton: {
    height: 72,
    borderWidth: 1.5,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  specialSeriesButtonText: {
    ...typography.display,
    fontSize: typography.heading.fontSize,
    lineHeight: 26,
  },
  specialCheckRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
  },
  specialCheckBox: {
    width: 24,
    height: 24,
    borderRadius: radii.sm,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  specialCheckText: {
    ...typography.bodyStrong,
  },
  featuredNoticeCard: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.s4,
    gap: spacing.s2,
    marginTop: spacing.s3,
  },
  featuredNoticeTitle: {
    ...typography.title,
    fontSize: typography.body.fontSize,
  },
  featuredNoticeBody: {
    ...typography.body,
  },
  featuredNoticeFee: {
    ...typography.bodyStrong,
    marginTop: spacing.s2,
  },
  platePickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.32)',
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
  platePickerClose: {
    width: 32,
    height: 32,
    borderRadius: radii.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
  specialPreviewWrap: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.s3,
    marginTop: spacing.s3,
  },
  auctionTypeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s4,
    borderWidth: 1.5,
    borderRadius: radii.xl,
    padding: spacing.s4,
    marginBottom: spacing.s3,
    minHeight: 82,
  },
  auctionTypeIconWrap: {
    width: 48,
    height: 48,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  auctionTypeInfo: {
    flex: 1,
    gap: 2,
  },
  auctionTypeName: {
    ...typography.bodyStrong,
  },
  auctionTypeDescription: {
    ...typography.caption,
  },
  auctionTypeCheck: {
    width: 24,
    height: 24,
    borderWidth: 1.5,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s4,
    marginBottom: spacing.s3,
  },
  switchInfo: {
    flex: 1,
    gap: spacing.s1,
  },
  switchLabel: {
    ...typography.bodyStrong,
  },
  priceCompareBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
    borderRadius: radii.lg,
    padding: spacing.s3,
    marginTop: spacing.s2,
  },
  priceCompareText: {
    ...typography.caption,
    fontWeight: '700',
  },
  shippingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s4,
    borderWidth: 1.5,
    borderRadius: radii.xl,
    padding: spacing.s4,
    marginBottom: spacing.s3,
    minHeight: 72,
  },
  shippingIconWrap: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shippingLabel: {
    ...typography.bodyStrong,
    flex: 1,
  },
  locationSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.s4,
    marginBottom: spacing.s3,
  },
  locationText: {
    ...typography.body,
    flex: 1,
  },
  locationList: {
    borderWidth: 1,
    borderRadius: radii.lg,
    marginBottom: spacing.s3,
    overflow: 'hidden',
  },
  locationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
    padding: spacing.s4,
  },
  locationItemText: {
    ...typography.body,
  },
  imageActionRow: {
    flexDirection: 'column',
    gap: spacing.s3,
    marginBottom: spacing.s3,
  },
  emptyImageBox: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: radii.lg,
    padding: spacing.s6,
    gap: spacing.s3,
  },
  emptyImageText: {
    ...typography.bodyStrong,
  },
  emptyImageHint: {
    ...typography.caption,
    textAlign: 'center',
  },
  imageRow: {
    gap: spacing.s3,
    paddingVertical: spacing.s2,
  },
  previewCard: {
    width: 132,
    height: 132,
    borderRadius: radii.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  previewBadge: {
    position: 'absolute',
    left: spacing.s3,
    bottom: spacing.s3,
    minWidth: 28,
    height: 20,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.s1,
  },
  previewBadgeText: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
  removeBadge: {
    position: 'absolute',
    top: spacing.s3,
    right: spacing.s3,
  },
  imageHintText: {
    ...typography.caption,
    marginTop: spacing.s2,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s2,
    marginBottom: spacing.s3,
  },
  tagInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radii.lg,
    paddingLeft: spacing.s4,
    overflow: 'hidden',
    marginBottom: spacing.s3,
  },
  tagInput: {
    flex: 1,
    ...typography.body,
    minHeight: 42,
  },
  suggestedLabel: {
    ...typography.caption,
    marginBottom: spacing.s2,
  },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.s2,
    gap: spacing.s4,
  },
  previewKey: {
    ...typography.caption,
    flex: 1,
  },
  previewVal: {
    ...typography.bodyStrong,
    flex: 2,
    textAlign: 'right',
  },
  navRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.s3,
    paddingTop: spacing.s3,
    paddingHorizontal: spacing.s4,
  },
  navButton: {
    flex: 1,
  },
  vehicleRow: {
    flexDirection: 'row',
    gap: spacing.s3,
  },
});
