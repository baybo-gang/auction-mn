export const CATEGORY_OPTIONS = [
  {
    id: 'plates',
    icon: 'tag',
    tint: '#0047AB',
    label: {
      mn: 'Машины дугаар',
      en: 'Car Plates',
    },
  },
  {
    id: 'numbers',
    icon: 'phone',
    tint: '#065F46',
    label: {
      mn: 'Утасны дугаар',
      en: 'Phone Numbers',
    },
  },
  {
    id: 'collectibles',
    icon: 'package',
    tint: '#7C4A03',
    label: {
      mn: 'Цуглуулга, ховор',
      en: 'Collectibles',
    },
  },
  {
    id: 'fashion',
    icon: 'shopping-bag',
    tint: '#BE185D',
    label: {
      mn: 'Fashion',
      en: 'Fashion',
    },
  },
  {
    id: 'vehicles',
    icon: 'truck',
    tint: '#374151',
    label: {
      mn: 'Машин',
      en: 'Cars',
    },
  },
];

export const DURATION_OPTIONS = [6, 12, 24, 48, 72];

export const PRODUCT_STATUS_LABELS = {
  pending: { mn: 'Хүлээгдэж байна', en: 'Pending' },
  scheduled: { mn: 'Эхлэхийг хүлээж байна', en: 'Scheduled' },
  approved: { mn: 'Идэвхтэй', en: 'Approved' },
  ended: { mn: 'Дууссан', en: 'Ended' },
  expired: { mn: 'Саналгүй дууссан', en: 'Expired without bids' },
  payment_expired: { mn: 'Төлбөр хийгдээгүй', en: 'Payment expired' },
  sold: { mn: 'Борлуулагдсан', en: 'Sold' },
  rejected: { mn: 'Татгалзсан', en: 'Rejected' },
};

export const USER_STATUS_LABELS = {
  active: { mn: 'Идэвхтэй', en: 'Active' },
  suspended: { mn: 'Хориглосон', en: 'Suspended' },
};

export const PAYMENT_STATUS_LABELS = {
  awaiting: { mn: 'Төлбөр хүлээгдэж байна', en: 'Awaiting payment' },
  paid: { mn: 'Төлсөн', en: 'Paid' },
  confirmed: { mn: 'Баталгаажсан', en: 'Confirmed' },
  expired: { mn: 'Хугацаа дууссан', en: 'Expired' },
};

export const FEEDBACK_STATUS_LABELS = {
  new: { mn: 'Шинэ', en: 'New' },
  reviewed: { mn: 'Шалгаж байна', en: 'Reviewing' },
  resolved: { mn: 'Шийдвэрлэсэн', en: 'Resolved' },
};

export const FEEDBACK_TYPES = [
  { id: 'suggestion' },
  { id: 'complaint' },
];

export const getCategoryOption = (categoryId, language = 'mn') => {
  const category = CATEGORY_OPTIONS.find(item => item.id === categoryId) || CATEGORY_OPTIONS[0];
  return {
    ...category,
    labelText: category.label[language] || category.label.mn,
  };
};

export const getLocalizedStatusLabel = (labels, status, language = 'mn') =>
  labels?.[status]?.[language] || labels?.[status]?.mn || status;

export const getStatusTone = status => {
  if (status === 'approved' || status === 'active' || status === 'confirmed' || status === 'resolved') {
    return 'success';
  }

  if (status === 'pending' || status === 'scheduled' || status === 'awaiting' || status === 'reviewed' || status === 'ended') {
    return 'warning';
  }

  if (status === 'rejected' || status === 'expired' || status === 'payment_expired' || status === 'suspended') {
    return 'danger';
  }

  return 'neutral';
};
