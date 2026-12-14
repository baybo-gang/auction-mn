const SPECIAL_LISTING_CATEGORIES = new Set(['numbers', 'plates']);

const CARRIER_LOGOS = {
  mobicom: require('../../assets/carriers/mobicom.webp'),
  unitel: require('../../assets/carriers/unitel.webp'),
  ondo: require('../../assets/carriers/ondo.png'),
  skytel: require('../../assets/carriers/skytel.png'),
  gmobile: require('../../assets/carriers/gmobile.png'),
  mtc: require('../../assets/carriers/mtc.png'),
};

export const PHONE_CARRIER_MAP = [
  {
    id: 'mobicom',
    prefixes: ['99', '95', '94'],
    label: 'Mobicom',
    tint: '#EF233C',
    soft: '#FFF1F2',
    logo: CARRIER_LOGOS.mobicom,
    logoSize: {
      tile: { width: 40, height: 20 },
      hero: { width: 50, height: 25 },
      filter: { width: 46, height: 22 },
    },
  },
  { id: 'unitel', prefixes: ['88', '89', '86', '80'], label: 'Unitel', tint: '#6DD400', soft: '#F7FEE7', logo: CARRIER_LOGOS.unitel },
  {
    id: 'skytel',
    prefixes: ['91', '90', '69'],
    label: 'Skytel',
    tint: '#FF5A1F',
    soft: '#FFF7ED',
    logo: CARRIER_LOGOS.skytel,
    logoSize: {
      tile: { width: 38, height: 22 },
      hero: { width: 46, height: 28 },
      filter: { width: 42, height: 24 },
    },
  },
  { id: 'gmobile', prefixes: ['98', '93', '87'], label: 'G-Mobile', tint: '#F5B000', soft: '#FFFBEB', logo: CARRIER_LOGOS.gmobile },
  {
    id: 'ondo',
    prefixes: ['66', '60'],
    label: 'Ondo',
    tint: '#2B2B30',
    soft: '#F5F5F5',
    logo: CARRIER_LOGOS.ondo,
    logoSize: {
      tile: { width: 34, height: 20 },
      hero: { width: 42, height: 24 },
      filter: { width: 38, height: 22 },
    },
  },
  {
    id: 'mtc',
    prefixes: ['70', '72', '77'],
    label: 'МЦХ',
    tint: '#3567C8',
    soft: '#EFF6FF',
    logo: CARRIER_LOGOS.mtc,
    logoSize: {
      tile: { width: 40, height: 22 },
      hero: { width: 48, height: 26 },
      filter: { width: 44, height: 24 },
    },
  },
];

export const PLATE_REGION_CODES = [
  'УА', 'УБ', 'УН', 'УК', 'УХ', 'УИ', 'УР', 'УЭ',
  'АР', 'БН', 'БӨ', 'БУ', 'БР',
  'ГА', 'ГС', 'ДА', 'ДГ', 'ДО', 'ДУ',
  'ЗА', 'НА', 'ОР', 'ӨВ', 'ӨМ',
  'СБ', 'СҮ', 'СЭ', 'ТӨ', 'УВ',
  'ХО', 'ХӨ', 'ХЭ', 'ЧО', 'ЭТ',
  'ХЦ', 'ЦА',
];

export const PLATE_SUFFIX_LETTERS = [
  '*', 'А', 'Б', 'В', 'Г', 'Д', 'Е', 'Ё',
  'Ж', 'З', 'И', 'Й', 'К', 'Л', 'М',
  'Н', 'О', 'Ө', 'П', 'Р', 'С', 'Т',
  'У', 'Ү', 'Ф', 'Х', 'Ц', 'Ч', 'Ш',
  'Щ', 'Ь', 'Ы', 'Ъ', 'Э', 'Ю', 'Я',
];

export function isSpecialListingCategory(categoryId) {
  return SPECIAL_LISTING_CATEGORIES.has(categoryId);
}

export function requiresListingImages(categoryId) {
  return !isSpecialListingCategory(categoryId);
}

export function extractPhoneNumberParts(value = '') {
  const compact = `${value}`.match(/[0-9*]/g)?.join('').slice(0, 8) || '';

  if (!compact) {
    return { leading: '', trailing: '', compact: '', display: '' };
  }

  const leading = compact.slice(0, 4);
  const trailing = compact.slice(4);

  return {
    leading,
    trailing,
    compact: trailing ? `${leading} ${trailing}` : leading,
    display: trailing ? `${leading}-${trailing}` : leading,
  };
}

// Matches only Cyrillic letters (А-Я + Ё + Ө + Ү) — no Latin
const PLATE_LETTERS_RE = '[А-ЯЁӨҮ*]';

const isValidPlateLetters = (letters = '') => {
  const normalized = `${letters}`.toUpperCase().replace(/\s+/g, '');

  if (normalized.length < 2 || normalized.length > 3) {
    return false;
  }

  const region = normalized.slice(0, 2);
  if (region !== '**' && !PLATE_REGION_CODES.includes(region)) {
    return false;
  }

  if (normalized.length === 3 && !PLATE_SUFFIX_LETTERS.includes(normalized[2])) {
    return false;
  }

  return true;
};

export function extractPlateParts(value = '') {
  const source = `${value}`.toUpperCase();

  const lettersFirst = source.match(
    new RegExp(`(${PLATE_LETTERS_RE}{2,3})[\\s\\-]?(\\d{4})`)
  );

  if (lettersFirst && isValidPlateLetters(lettersFirst[1])) {
    const letters = lettersFirst[1];
    return {
      letters,
      digits: lettersFirst[2],
      region: letters.slice(0, 2),
      suffix: letters.slice(2),
      compact: `${lettersFirst[2]} ${letters}`,
    };
  }

  const digitsFirst = source.match(
    new RegExp(`(\\d{4})[\\s\\-]?(${PLATE_LETTERS_RE}{2,3})`)
  );

  if (digitsFirst && isValidPlateLetters(digitsFirst[2])) {
    const letters = digitsFirst[2];
    return {
      letters,
      digits: digitsFirst[1],
      region: letters.slice(0, 2),
      suffix: letters.slice(2),
      compact: `${digitsFirst[1]} ${letters}`,
    };
  }

  return { letters: '', digits: '', region: '', suffix: '', compact: value };
}

export function getPhoneCarrierMeta(value = '') {
  const { leading } = extractPhoneNumberParts(value);
  const prefix = leading.slice(0, 2);
  const match = PHONE_CARRIER_MAP.find(item => item.prefixes.includes(prefix));

  return match || {
    id: 'generic',
    label: 'Operator',
    tint: '#475569',
    soft: '#F8FAFC',
    logo: null,
  };
}

export function maskContactPhone(value = '') {
  const digits = `${value}`.replace(/\D/g, '');

  if (digits.length < 4) {
    return value || '----';
  }

  return `${digits.slice(0, 4)}****`;
}

export function normalizeSpecialListingSearch(value = '') {
  return `${value}`
    .toUpperCase()
    .replace(/[^0-9А-ЯЁӨҮ*]/gu, '');
}

const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function matchesSpecialListingQuery(title = '', query = '') {
  const normalizedQuery = normalizeSpecialListingSearch(query);

  if (!normalizedQuery) {
    return true;
  }

  const normalizedTitle = normalizeSpecialListingSearch(title);
  const pattern = normalizedQuery
    .split('*')
    .map(escapeRegex)
    .join('.*');

  return new RegExp(pattern).test(normalizedTitle);
}
