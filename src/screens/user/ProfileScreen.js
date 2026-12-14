import React, { useEffect, useRef, useState } from 'react';
import { Alert, Modal, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import AppShell from '../../components/AppShell';
import { AppButton, DismissibleBackdrop, IconButton, ListRow, PressableSurface } from '../../components/ui';
import FormField from '../../components/FormField';
import LanguageFlagSwitch from '../../components/LanguageFlagSwitch';
import NoticePanel from '../../components/NoticePanel';
import SectionCard from '../../components/SectionCard';
import WalletModal from '../../components/WalletModal';
import { getShadow, radii, sizes, spacing, typography } from '../../constants/theme';
import { useAuctionApp } from '../../context/AuctionContext';
import { useUi } from '../../context/UiContext';
import { navigateToLogin } from '../../utils/authPrompt';
import { clearReturnTo } from '../../utils/navigationState.cjs';
import { formatCurrency, formatDateTime } from '../../utils/format';

export default function ProfileScreen({ navigation, route }) {
  const { colors, language, modeChoice, setThemeMode, t } = useUi();
  const {
    currentUser,
    logout,
    updateProfile,
    submitFeedback,
    getWalletAvailableForUser,
    getWalletTransactionsForUser,
  } = useAuctionApp();
  const [walletOpen, setWalletOpen] = useState(false);
  const [legalOpen, setLegalOpen] = useState(null);
  const [feedbackVisible, setFeedbackVisible] = useState(false);
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [feedbackType, setFeedbackType] = useState('suggestion');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [trustSectionOpen, setTrustSectionOpen] = useState(false);
  const [trustDetailsOpen, setTrustDetailsOpen] = useState(false);
  const isGuest = !currentUser;

  const resolveSelectedSection = section => {
    if (!section) {
      return isGuest ? 'settings' : 'wallet';
    }

    if (isGuest && !['settings', 'guide', 'standards', 'legal'].includes(section)) {
      return 'settings';
    }

    return section;
  };

  const userProfile = currentUser || {
    id: null,
    name: '',
    email: '',
    phone: '',
    address: '',
    walletBalance: 0,
    paymentProfile: {},
  };

  const [form, setForm] = useState({
    name: userProfile.name,
    email: userProfile.email,
    phone: userProfile.phone,
    address: userProfile.address,
    paymentProvider: userProfile.paymentProfile?.provider || '',
    merchantCode: userProfile.paymentProfile?.merchantCode || '',
    merchantName: userProfile.paymentProfile?.merchantName || '',
    paymentPhone: userProfile.paymentProfile?.phone || '',
    paymentInstructions: userProfile.paymentProfile?.instructions || '',
  });
  const [profileErrors, setProfileErrors] = useState({});
  const [selectedSection, setSelectedSection] = useState(() => resolveSelectedSection(route?.params?.initialSection));
  const allowProfileExit = useRef(false);
  const profileDirty = Boolean(currentUser && [
    ['name', form.name, currentUser.name],
    ['email', form.email, currentUser.email],
    ['phone', form.phone, currentUser.phone],
    ['address', form.address, currentUser.address],
  ].some(([, next, saved]) => String(next || '') !== String(saved || '')));

  useEffect(() => {
    if (route?.name !== 'ProfileEdit' || !profileDirty) return undefined;
    const unsubscribe = navigation.addListener('beforeRemove', event => {
      if (allowProfileExit.current) {
        allowProfileExit.current = false;
        return;
      }
      event.preventDefault();
      Alert.alert(t('profile.unsavedTitle'), t('profile.unsavedBody'), [
        { text: t('navigation.cancel'), style: 'cancel' },
        { text: t('profile.discardChanges'), style: 'destructive', onPress: () => {
          allowProfileExit.current = true;
          navigation.dispatch(event.data.action);
        } },
      ]);
    });
    return unsubscribe;
  }, [navigation, profileDirty, route?.name, t]);

  useEffect(() => {
    setForm({
      name: userProfile.name,
      email: userProfile.email,
      phone: userProfile.phone,
      address: userProfile.address,
      paymentProvider: userProfile.paymentProfile?.provider || '',
      merchantCode: userProfile.paymentProfile?.merchantCode || '',
      merchantName: userProfile.paymentProfile?.merchantName || '',
      paymentPhone: userProfile.paymentProfile?.phone || '',
      paymentInstructions: userProfile.paymentProfile?.instructions || '',
    });
  }, [
    userProfile.address,
    userProfile.email,
    userProfile.name,
    userProfile.phone,
    userProfile.paymentProfile?.instructions,
    userProfile.paymentProfile?.merchantCode,
    userProfile.paymentProfile?.merchantName,
    userProfile.paymentProfile?.phone,
    userProfile.paymentProfile?.provider,
  ]);

  useEffect(() => {
    setSelectedSection(resolveSelectedSection(route?.params?.initialSection));
  }, [currentUser, route?.params?.initialSection]);

  const walletAvailable = currentUser ? getWalletAvailableForUser(currentUser.id) : 0;
  const walletTxns = currentUser ? getWalletTransactionsForUser(currentUser.id).slice(0, 5) : [];

  const profileSections = [
    { key: 'wallet', label: t('profile.wallet'), icon: 'credit-card' },
    { key: 'personalInfo', label: t('profile.personalInfo'), icon: 'user' },
    { key: 'myListings', label: t('profile.myProducts'), icon: 'tag' },
    { key: 'activity', label: t('profile.menu.activity'), icon: 'activity' },
    { key: 'watchlist', label: t('profile.menu.saved'), icon: 'heart' },
    { key: 'settings', label: t('profile.menu.appearance'), icon: 'sliders' },
    { key: 'guide', label: t('profile.menu.guide'), icon: 'book-open' },
    { key: 'standards', label: t('profile.menu.safety'), icon: 'shield' },
    { key: 'legal', label: t('profile.menu.legal'), icon: 'file-text' },
  ];

  const profileMenuGroups = [
    {
      title: language === 'mn' ? 'Миний бараа ба хэтэвч' : 'My listings and wallet',
      items: [
        { key: 'myListings', label: t('profile.myProducts'), hint: t('profile.menu.listingsHint'), icon: 'tag' },
        { key: 'activity', label: t('profile.menu.activity'), hint: t('profile.menu.activityHint'), icon: 'activity' },
        { key: 'watchlist', label: t('profile.menu.saved'), hint: t('profile.menu.savedHint'), icon: 'heart' },
        { key: 'wallet', label: t('profile.wallet'), hint: t('profile.menu.walletHint'), icon: 'credit-card' },
      ],
    },
    {
      title: language === 'mn' ? 'Бүртгэл' : 'Account',
      items: [
        { key: 'personalInfo', label: t('profile.personalInfo'), hint: t('profile.menu.personalInfoHint'), icon: 'user' },
      ],
    },
    {
      title: language === 'mn' ? 'Апп' : 'App',
      items: [
        { key: 'settings', label: t('profile.menu.appearance'), hint: t('profile.menu.appearanceHint'), icon: 'sliders' },
      ],
    },
    {
      title: language === 'mn' ? 'Тусламж' : 'Help',
      items: [
        { key: 'guide', label: t('profile.menu.guide'), hint: t('profile.menu.guideHint'), icon: 'book-open' },
        { key: 'standards', label: t('profile.menu.safety'), hint: t('profile.menu.safetyHint'), icon: 'shield' },
        { key: 'legal', label: t('profile.menu.legal'), hint: t('profile.menu.legalHint'), icon: 'file-text' },
      ],
    },
  ];

  const copy = language === 'mn'
    ? {
        guestTitle: 'Нэвтрээгүй байна',
        guestBody: 'Хадгалсан бараа, санал, төлбөрийн боломжоо ашиглахын тулд нэвтэр.',
        login: 'Нэвтрэх',
        feedbackTitle: 'Санал хүсэлт / гомдол',
        feedbackPlaceholder: 'Санал хүсэлт эсвэл гомдлоо бичнэ үү...',
        send: 'Илгээх',
        suggestion: 'Санал хүсэлт',
        complaint: 'Гомдол',
        walletHistory: 'Сүүлийн гүйлгээ',
        noTx: 'Гүйлгээний түүх байхгүй.',
        notificationTitle: 'Мэдэгдэл',
        notificationEmpty: 'Шинэ мэдэгдэл алга.',
        viewAll: 'Бүгдийг харах',
        feedbackAction: 'Санал хүсэлт / гомдол',
        complaintAction: 'Гомдол илгээх',
        guideBadge: 'Хэрхэн оролцох вэ',
        guideTitle: 'Иргэн та дараах зөвлөмжийн дагуу дуудлага худалдаанд оролцоно уу.',
        guideSubtitle: 'Үүнд:',
        rulesBadge: 'Санамж',
        rulesTitle: 'Анхаарах зүйлс',
        rulesSubtitle: 'Дараах нөхцөл, хязгаарлалтыг мөрдөнө.',
      }
    : {
        guestTitle: 'Not signed in',
        guestBody: 'Sign in to save items, place bids, and make payments.',
        login: 'Sign in',
        feedbackTitle: 'Feedback',
        feedbackPlaceholder: 'Write your feedback...',
        send: 'Send',
        suggestion: 'Suggestion',
        complaint: 'Complaint',
        walletHistory: 'Recent transactions',
        noTx: 'No transaction history yet.',
        notificationTitle: 'Notifications',
        notificationEmpty: 'No new notifications.',
        viewAll: 'View all',
        feedbackAction: 'Feedback / complaint',
        complaintAction: 'Send complaint',
        guideBadge: 'How to participate',
        guideTitle: 'Please follow these recommendations when joining an auction.',
        guideSubtitle: 'In particular:',
        rulesBadge: 'Reminder',
        rulesTitle: 'Important reminders',
        rulesSubtitle: 'These expectations and limits apply during participation.',
      };

  const handleProtectedSectionPress = () => {
    navigateToLogin(navigation);
  };

  const handleSectionChange = nextSection => {
    const publicSections = ['settings', 'guide', 'standards', 'legal'];

    if (isGuest && nextSection && !publicSections.includes(nextSection)) {
      handleProtectedSectionPress();
      return;
    }

    const destinations = {
      personalInfo: { route: 'ProfileEdit', initialSection: 'personalInfo' },
      wallet: { route: 'Wallet', initialSection: 'wallet' },
      settings: { route: 'Settings', initialSection: 'settings' },
      legal: { route: 'Legal', initialSection: 'legal' },
      guide: { route: 'Guide', initialSection: 'guide' },
      standards: { route: 'Standards', initialSection: 'standards' },
      myListings: { route: 'MyListings' },
      activity: { route: 'Activity' },
      watchlist: { route: 'Watchlist' },
    };
    const destination = destinations[nextSection];
    if (destination && route?.name === 'Profile') {
      navigation.navigate(destination.route, destination.initialSection
        ? { initialSection: destination.initialSection }
        : undefined);
      return;
    }
    setSelectedSection(nextSection);
  };

  const updateField = (key, value) => {
    setForm(current => ({
      ...current,
      [key]: value,
    }));
    setProfileErrors(current => ({ ...current, [key]: '', form: '' }));
  };

  const handleSave = () => {
    const emailLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim());
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = language === 'mn' ? 'Нэрээ оруулна уу.' : 'Enter your name.';
    if (!form.email.trim()) nextErrors.email = language === 'mn' ? 'И-мэйлээ оруулна уу.' : 'Enter your email.';
    else if (!emailLooksValid) nextErrors.email = language === 'mn' ? 'И-мэйл хаягаа зөв оруулна уу.' : 'Enter a valid email address.';
    if (!form.phone.trim()) nextErrors.phone = language === 'mn' ? 'Утасны дугаараа оруулна уу.' : 'Enter your phone number.';
    if (!form.address.trim()) nextErrors.address = language === 'mn' ? 'Хаягаа оруулна уу.' : 'Enter your address.';

    if (Object.keys(nextErrors).length > 0) {
      setProfileErrors(nextErrors);
      return;
    }

    try {
      updateProfile({
        ...form,
        paymentProfile: {
          provider: form.paymentProvider,
          merchantCode: form.merchantCode,
          merchantName: form.merchantName,
          phone: form.paymentPhone,
          instructions: form.paymentInstructions,
        },
      });
      setProfileErrors({});
      Alert.alert(t('profile.updatedTitle'), t('profile.updatedText'));
    } catch (error) {
      const message = error.message || t('profile.updateError');
      const lower = message.toLowerCase();
      if (lower.includes('и-мэйл') || lower.includes('email')) {
        setProfileErrors({ email: message });
      } else {
        setProfileErrors({ form: message });
      }
    }
  };

  const handlePickAvatar = async () => {
    if (!currentUser) {
      navigateToLogin(navigation);
      return;
    }

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        language === 'mn' ? 'Зөвшөөрөл шаардлагатай' : 'Permission required',
        language === 'mn' ? 'Профайл зураг сонгохын тулд gallery access зөвшөөрнө үү.' : 'Please allow gallery access to choose a profile photo.'
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });

    if (result.canceled) return;

    const avatarUrl = result.assets?.[0]?.uri;
    if (!avatarUrl) return;

    try {
      updateProfile({
        name: currentUser.name,
        email: currentUser.email,
        phone: currentUser.phone,
        address: currentUser.address,
        avatarUrl,
        paymentProfile: currentUser.paymentProfile || {},
      });
    } catch (error) {
      Alert.alert(language === 'mn' ? 'Алдаа' : 'Error', error.message);
    }
  };

  const handleFeedbackSubmit = async () => {
    if (!feedbackMessage.trim() || feedbackSubmitting) return;

    setFeedbackSubmitting(true);
    try {
      await submitFeedback(feedbackType, feedbackMessage.trim());
      setFeedbackMessage('');
      setFeedbackVisible(false);
      Alert.alert(
        language === 'mn' ? 'Баярлалаа' : 'Thank you',
        language === 'mn'
          ? (feedbackType === 'complaint' ? 'Таны гомдол илгээгдлээ.' : 'Таны санал хүсэлт илгээгдлээ.')
          : (feedbackType === 'complaint' ? 'Your complaint has been sent.' : 'Your feedback has been sent.')
      );
    } catch (error) {
      Alert.alert(language === 'mn' ? 'Алдаа' : 'Error', error.message);
    } finally {
      setFeedbackSubmitting(false);
    }
  };

  const renderSectionContent = key => {
    if (key === 'wallet') {
      const txTypeLabel = type => {
        if (language === 'mn') {
          if (type === 'topup') return 'Цэнэглэлт';
          if (type === 'bid_payment') return 'Дуудлага төлбөр';
          if (type === 'sale_credit') return 'Борлуулалтын орлого';
          if (type === 'withdraw') return 'Гаргалт';
          if (type === 'deposit_forfeit') return 'Барьцаа хурааг';
          return type;
        }
        if (type === 'topup') return 'Top-up';
        if (type === 'bid_payment') return 'Bid payment';
        if (type === 'sale_credit') return 'Sale credit';
        if (type === 'withdraw') return 'Withdrawal';
        if (type === 'auction_deposit') return 'Auction deposit';
        if (type === 'auction_deposit_refund') return 'Deposit refund';
        if (type === 'deposit_forfeit') return 'Deposit forfeited';
        return type;
      };

      return (
        <SectionCard title={language === 'mn' ? 'Төлбөр' : 'Payment'}>
          <View style={[styles.walletHero, { backgroundColor: colors.primarySoft }]}>
            <Text style={[styles.walletHeroLabel, { color: colors.primary }]}>
              {language === 'mn' ? 'Ашиглах боломжтой үлдэгдэл' : 'Available balance'}
            </Text>
            <Text style={[styles.walletHeroValue, { color: colors.primary }]}>
              {formatCurrency(walletAvailable)}
            </Text>
            <Text style={[styles.walletHeroLabel, { color: colors.textMuted }]}>
              {language === 'mn'
                ? `Нийт үлдэгдэл: ${formatCurrency(Number(currentUser?.walletBalance || 0))}`
                : `Total balance: ${formatCurrency(Number(currentUser?.walletBalance || 0))}`}
            </Text>
          </View>

          <AppButton
            label={language === 'mn' ? 'Төлбөр төлөх' : 'Make payment'}
            icon="credit-card"
            size="lg"
            fullWidth
            onPress={() => setWalletOpen(true)}
          />

          {walletTxns.length > 0 ? (
            <View style={styles.walletHistory}>
              <Text style={[styles.walletHistoryTitle, { color: colors.textMuted }]}>{copy.walletHistory}</Text>
              {walletTxns.map(tx => (
                <View key={tx.id} style={[styles.walletHistoryCard, { backgroundColor: colors.surfaceAlt }]}>
                  <View style={styles.walletHistoryHeader}>
                    <Text style={[styles.walletHistoryLabel, { color: colors.text }]}>{txTypeLabel(tx.type)}</Text>
                    <Text style={[styles.walletHistoryAmount, { color: tx.direction === 'credit' ? colors.success : colors.danger }]}>
                      {tx.direction === 'credit' ? '+' : '-'}{formatCurrency(tx.amount)}
                    </Text>
                  </View>
                  <Text style={[styles.metaLine, { color: colors.textMuted }]}>{formatDateTime(tx.createdAt)}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={[styles.metaLine, { color: colors.textMuted }]}>{copy.noTx}</Text>
          )}
        </SectionCard>
      );
    }

    if (key === 'guide') {
      return (
        <NoticePanel
          badge={copy.guideBadge}
          title={copy.guideTitle}
          tone="info"
          icon="book-open"
          items={language === 'mn'
            ? [
                'Дуудлага худалдаа эхлэхээс 5-10 минутын өмнө системд нэвтэрч бэлэн байдлаа хангана.',
                'Өөрийн төхөөрөмж, интернэт сүлжээ болон төлбөрийн хэрэгслийн бэлэн байдлыг урьдчилан шалгана.',
                'Дараагийн доод үнээс багагүй, үнэхээр төлөх боломжтой үнээр үнэ санал өгнө.',
                'Ялагч болсон тохиолдолд төлбөрөө заасан хугацаанд хийж, профайлаасаа төлөвөө шалгана.',
                'Ялаагүй тохиолдолд мөнгө шууд суутгахгүй бөгөөд нээгдсэн төлбөрийн session хугацаа дуусмагц хүчингүй болно.',
              ]
            : [
                'Sign in 5-10 minutes before the auction starts and make sure you are ready.',
                'Check your device, internet connection, and payment method in advance.',
                'Place a bid at or above the next minimum amount only if you can actually pay it.',
                'If you win, complete payment within the stated deadline and monitor the status from your profile.',
                'If you do not win, no money is charged and any opened payment session expires automatically.',
              ]}
        />
      );
    }

    if (key === 'standards') {
      return (
        <View style={styles.infoStack}>
          <NoticePanel
            badge={copy.rulesBadge}
            title={copy.rulesTitle}
            tone="danger"
            icon="alert-triangle"
            items={language === 'mn'
              ? [
                  'Хуурамч үнийн санал, зохиомол өсөлт, холбоотой account ашиглахыг хориглоно.',
                  'Барааны зураг, тайлбар, гэмтэл болон хүргэлтийн мэдээллийг үнэн зөв байршуулна.',
                  'Ялсны дараа төлбөрөөс санаатай татгалзвал хэрэглэгчийн эрх хязгаарлагдана.',
                  'Нэг төхөөрөмжөөс богино хугацаанд хэт олон хүсэлт илгээвэл систем түр хамгаалалтын шүүлт идэвхжүүлж болно.',
              'Итгэлцлийн оноо 40-өөс эхэлнэ. Амжилттай төлөлт +5, төлөөгүй тохиолдолд -30 оноо. Онооноос хамаарч барьцаа 10%-100% байна.',
                ]
              : [
                  'Fake bids, artificial price inflation, and connected accounts are prohibited.',
                  'Images, descriptions, defects, and delivery details must be accurate.',
                  'Ignoring payment after winning may restrict account privileges.',
                  'Too many rapid requests from one device may trigger temporary rate protection.',
              'Trust Score starts at 40 (+5 for paid, -30 for unpaid). Deposit rates scale from 10% to 100% based on your score.',
                ]}
          />
          <AppButton
            label={copy.complaintAction}
            icon="message-square"
            variant="secondary"
            size="md"
            fullWidth
            onPress={() => {
              if (currentUser) {
                setFeedbackType('complaint');
                setFeedbackVisible(true);
              } else {
                navigateToLogin(navigation);
              }
            }}
          />
        </View>
      );
    }

    if (key === 'legal') {
      const LEGAL_ITEMS = [
        {
          key: 'auction_law',
          icon: 'book',
          title: 'Дуудлага худалдааны эрх зүйн зохицуулалт',
          body: 'МУ-д дуудлага худалдааг "Төрийн өмчийн хөрөнгөөр бараа худалдан авах тухай хууль" болон Сангийн сайдын 306 дугаар тушаалаар зохицуулдаг. Албадан болон үнэ хаялцуулах гэсэн 2 төрөл байна. Ялагч тодорхойлох алгоритм, санал авах механизм, хугацааны тооцоог эдгээр зохицуулалтад нийцүүлнэ.',
        },
        {
          key: 'privacy_law',
          icon: 'lock',
          title: 'Хүний хувийн мэдээлэл хамгаалах тухай хууль',
          body: 'Хэрэглэгчийн мэдээлэл цуглуулахад эзний зөвшөөрөл авах, зорилго болон хугацааг урьдчилан мэдэгдэх үүрэгтэй. Гадаад серверт дамжуулахад тусгай журам баримтална. Кибер аюулгүй байдал болон Цахим гарын үсгийн хуультай уялдан мэдээллийн нууцлалын цогц тогтолцоог бүрдүүлнэ.',
        },
        {
          key: 'ecommerce_law',
          icon: 'shopping-cart',
          title: 'Цахим худалдааны хууль, эрх зүйн орчин',
          body: 'Тусгай цахим худалдааны хууль одоогоор байхгүй ч идэвхтэй боловсруулагдаж байна. ADB-ийн 2023 тайланд олон улсын стандартад нийцүүлэх зөвлөмж боловсруулсан. МУ-ын 15+ насны иргэдийн 29.9% цахим худалдааг ашигладаг, 49% нь нийгмийн сүлжээгээр худалдан авалт хийдэг.',
        },
        {
          key: 'ethics',
          icon: 'shield',
          title: 'Ёс зүйн асуудлууд',
          body: 'Хуурамч санал оруулалт (shill bidding) — худалдагч нууцаар санал өгч үнийг зохиомлоор өсгөх — бусдад хохирол учруулдаг. Үүнээс хамгаалах техникийн механизм, хэрэглэгчийн мэдээллийн нууцлал, дуудлагын явцын ил тод байдал, ялагч тодорхойлох шударга алгоритм зэрэг нь аппын суурь зарчмуудыг бүрдүүлнэ.',
        },
      ];

      return (
        <SectionCard title={language === 'mn' ? 'Хууль эрх зүй' : 'Legal'}>
          <View style={styles.legalList}>
            {LEGAL_ITEMS.map(item => {
              const open = legalOpen === item.key;
              return (
                <View key={item.key} style={[styles.legalItem, { borderColor: colors.stroke }]}>
                  <ListRow
                    icon={item.icon}
                    title={item.title}
                    trailing={<Feather name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textMuted} />}
                    showChevron={false}
                    onPress={() => setLegalOpen(open ? null : item.key)}
                    accessibilityState={{ expanded: open }}
                  />
                  {open && (
                    <View style={[styles.legalBody, { backgroundColor: colors.surface, borderTopColor: colors.stroke }]}>
                      <Text style={[styles.legalBodyText, { color: colors.text }]}>{item.body}</Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        </SectionCard>
      );
    }

    if (key === 'personalInfo') {
      return (
        <SectionCard title={t('profile.personalInfo')}>
          <FormField label={t('auth.name')} value={form.name} onChangeText={value => updateField('name', value)} placeholder={t('auth.name')} errorText={profileErrors.name || ''} />
          <FormField label={t('auth.email')} value={form.email} onChangeText={value => updateField('email', value)} placeholder="name@example.com" keyboardType="email-address" errorText={profileErrors.email || ''} />
          <FormField label={t('auth.phone')} value={form.phone} onChangeText={value => updateField('phone', value)} placeholder="99112233" keyboardType="phone-pad" errorText={profileErrors.phone || ''} />
          <FormField label={t('auth.address')} value={form.address} onChangeText={value => updateField('address', value)} placeholder={t('auth.address')} multiline errorText={profileErrors.address || ''} />
          {profileErrors.form ? (
            <View style={styles.inlineErrorRow}>
              <Feather name="alert-circle" size={13} color={colors.danger} />
              <Text style={[styles.inlineErrorText, { color: colors.danger }]}>{profileErrors.form}</Text>
            </View>
          ) : null}
          <AppButton
            label={language === 'mn' ? 'Профайл хадгалах' : 'Save profile'}
            icon="save"
            size="lg"
            fullWidth
            onPress={handleSave}
          />
        </SectionCard>
      );
    }

    if (key === 'settings') {
      return (
        <View style={styles.settingsGroups}>
          <Text style={[styles.profileGroupTitle, { color: colors.textMuted }]}>{t('profile.themeLabel')}</Text>
          <View style={[styles.profileGroupCard, { backgroundColor: colors.surface, borderColor: colors.stroke }]}>
            {[
              { id: 'light', label: t('profile.themeLight'), icon: 'sun' },
              { id: 'dark', label: t('profile.themeDark'), icon: 'moon' },
              { id: 'system', label: t('profile.themeSystem'), subtitle: t('profile.themeSystemHint'), icon: 'smartphone' },
            ].map((option, index, options) => (
              <React.Fragment key={option.id}>
                <ListRow
                  icon={option.icon}
                  title={option.label}
                  subtitle={option.subtitle}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: modeChoice === option.id }}
                  onPress={() => setThemeMode(option.id)}
                  trailing={modeChoice === option.id ? <Feather name="check" size={20} color={colors.primary} /> : null}
                  showChevron={false}
                />
                {index < options.length - 1 ? <View style={[styles.rowDivider, { backgroundColor: colors.stroke }]} /> : null}
              </React.Fragment>
            ))}
          </View>
          <ListRow
            icon="globe"
            title={language === 'mn' ? 'Хэл' : 'Language'}
            subtitle={language === 'mn' ? 'Аппын хэл солих' : 'Switch app language'}
            trailing={<LanguageFlagSwitch />}
            showChevron={false}
          />
        </View>
      );
    }

    return null;
  };

  const initials = (currentUser?.name || 'G').slice(0, 2).toUpperCase();
  const totalWins = Number(currentUser?.totalWins || 0);
  const totalPaid = Number(currentUser?.totalPaid || 0);
  const totalUnpaid = Number(currentUser?.totalUnpaid || 0);
  
  // Итгэлцлийн онооны систем (0-100)
  // Оноо 40-өөс эхэлж, амжилттай төлбөр бүрт +5, төлбөр хийгээгүй тохиолдол бүрт -30 оноо хасагдана.
  let trustScore = 40 + (totalPaid * 5) - (totalUnpaid * 30); 
  if (trustScore > 100) trustScore = 100;
  if (trustScore < 0) trustScore = 0;

  let trustLabel;
  let trustColor;
  let depositRate;

  if (trustScore >= 80) {
    trustLabel = (language === 'mn' ? 'Найдвартай' : 'Trusted');
    trustColor = colors.success;
    depositRate = 10;
  } else if (trustScore >= 50) { // 50-79 оноо
    trustLabel = (language === 'mn' ? 'Энгийн' : 'Standard');
    trustColor = colors.warning;
    depositRate = 30;
  } else if (trustScore >= 20) { // 20-49 оноо
    trustLabel = (language === 'mn' ? 'Анхааруулга' : 'Warning');
    trustColor = colors.warning; // Same color as Standard, but higher deposit
    depositRate = 50;
  } else if (trustScore >= 10) { // 10-19 оноо
    trustLabel = (language === 'mn' ? 'Хязгаарлагдсан' : 'Restricted');
    trustColor = colors.danger;
    depositRate = 80;
  } else { // 0-9 оноо
    trustLabel = (language === 'mn' ? 'Маш хязгаарлагдсан' : 'Highly Restricted');
    trustColor = colors.danger;
    depositRate = 100;
    // Мөн энд totalUnpaid >= 2-3 тохиолдолд санал өгөх эрхийг хаах логикийг нэмж болно.
    // Жишээ нь: if (totalUnpaid >= 2) return <Text>Санал өгөх эрхгүй.</Text>;
  }

  const isProfileSubpage = route?.name && route.name !== 'Profile';
  if (isProfileSubpage) {
    const sectionTitle = profileSections.find(item => item.key === selectedSection)?.label || t('profile.title');
    return (
      <AppShell
        title={sectionTitle}
        hideTopBar
        showBack
      >
        {renderSectionContent(selectedSection)}
      </AppShell>
    );
  }

  return (
    <AppShell title={t('profile.title')}>
      <View style={[styles.profileHero, { backgroundColor: colors.surface, borderColor: colors.stroke }]}>
        <View style={styles.profileMain}>
          <PressableSurface
            style={[styles.avatar, { backgroundColor: isGuest ? colors.surfaceAlt : colors.primarySoft, borderColor: colors.surface }]}
            onPress={handlePickAvatar}
            accessibilityLabel={language === 'mn' ? 'Профайл зураг солих' : 'Change profile photo'}
          >
            {currentUser?.avatarUrl ? (
              <Image source={{ uri: currentUser.avatarUrl }} style={styles.avatarImage} />
            ) : (
              <Text style={[styles.avatarText, { color: isGuest ? colors.textMuted : colors.primary }]}>{initials}</Text>
            )}
            {!isGuest ? (
              <View style={[styles.avatarEditBadge, { backgroundColor: colors.primary, borderColor: colors.surface }]}>
                <Feather name="camera" size={13} color={colors.background} />
              </View>
            ) : null}
          </PressableSurface>
          <View style={styles.profileCopy}>
            <Text numberOfLines={2} style={[styles.profileName, { color: colors.text }]}>{isGuest ? copy.guestTitle : currentUser.name}</Text>
            <Text numberOfLines={2} style={[styles.profileSub, { color: colors.textMuted }]}>
              {isGuest
                ? (language === 'mn' ? 'Дуудлага худалдаанд оролцохын тулд нэвтэрнэ үү.' : 'Sign in to participate in auctions.')
                : currentUser?.email}
            </Text>
          </View>
        </View>

        {isGuest ? (
          <View style={styles.profileActions}>
            <AppButton
              label={copy.login}
              icon="log-in"
              size="lg"
              fullWidth
              onPress={() => navigateToLogin(navigation)}
            />
          </View>
        ) : (
          <AppButton
            label={language === 'mn' ? 'Мэдээлэл засах' : 'Edit profile'}
            variant="outline"
            size="sm"
            fullWidth
            onPress={() => handleSectionChange('personalInfo')}
          />
        )}
      </View>

      {!isGuest ? (
        <SectionCard
          title={language === 'mn' ? 'Auction оноо' : 'Trust score'}
          tone={trustSectionOpen ? (trustScore >= 80 ? 'success' : trustScore >= 50 ? 'warning' : 'danger') : 'default'}
        >
          <ListRow
            icon="award"
            title={`${trustScore}/100 · ${trustLabel}`}
            subtitle={language === 'mn'
              ? `Барьцаа ${depositRate}% · ${trustSectionOpen ? 'Хаах' : 'Дэлгэрэнгүй харах'}`
              : `Deposit ${depositRate}% · ${trustSectionOpen ? 'Collapse' : 'View details'}`}
            accessibilityState={{ expanded: trustSectionOpen }}
            trailing={<Feather name={trustSectionOpen ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textMuted} />}
            showChevron={false}
            onPress={() => setTrustSectionOpen(current => !current)}
          />

          {trustSectionOpen ? (
            <>
              <View style={[styles.levelCard, styles.levelSectionCard, { backgroundColor: colors.surface, borderColor: trustColor }]}>
                <View style={styles.levelHeader}>
                  <View style={[styles.levelBadge, { backgroundColor: trustColor }]}>
                    <Feather name={trustScore >= 80 ? 'shield' : trustScore >= 50 ? 'alert-triangle' : 'alert-circle'} size={18} color={colors.background} />
                  </View>
                  <View style={styles.levelCopy}>
                    <Text style={[styles.levelTitle, styles.levelSectionTitle, { color: colors.text }]}>
                      {trustScore}/100
                    </Text>
                    <Text style={[styles.levelMeta, { color: trustColor }]}>
                      {trustLabel} · {language === 'mn' ? `Барьцаа ${depositRate}%` : `Deposit ${depositRate}%`}
                    </Text>
                  </View>
                </View>
                <View style={styles.levelStatRow}>
                  <View style={styles.levelStat}>
                    <Text style={[styles.levelStatValue, { color: colors.text }]}>{totalWins}</Text>
                    <Text style={[styles.levelStatLabel, { color: colors.textMuted }]}>
                      {language === 'mn' ? 'Нийт ялсан' : 'Total wins'}
                    </Text>
                  </View>
                  <View style={[styles.levelStatDivider, { backgroundColor: colors.stroke }]} />
                  <View style={styles.levelStat}>
                    <Text style={[styles.levelStatValue, { color: colors.success }]}>{totalPaid}</Text>
                    <Text style={[styles.levelStatLabel, { color: colors.textMuted }]}>
                      {language === 'mn' ? 'Төлсөн' : 'Paid'}
                    </Text>
                  </View>
                  <View style={[styles.levelStatDivider, { backgroundColor: colors.stroke }]} />
                  <View style={styles.levelStat}>
                    <Text style={[styles.levelStatValue, { color: totalUnpaid > 0 ? colors.danger : colors.text }]}>{totalUnpaid}</Text>
                    <Text style={[styles.levelStatLabel, { color: colors.textMuted }]}>
                      {language === 'mn' ? 'Төлөөгүй' : 'Unpaid'}
                    </Text>
                  </View>
                </View>
              </View>

              <AppButton
                label={language === 'mn' ? 'Оноо хэрхэн тооцогдох вэ?' : 'How is this score calculated?'}
                icon="info"
                variant="secondary"
                size="md"
                fullWidth
                onPress={() => setTrustDetailsOpen(current => !current)}
              />

              {trustDetailsOpen ? (
                <View style={[styles.trustDetailsPanel, { backgroundColor: colors.surfaceAlt, borderColor: colors.stroke }]}>
                  {(language === 'mn'
                    ? [
                        'Эхлэх оноо: 40/100.',
                        'Амжилттай төлсөн дуудлага бүрт +5 оноо нэмэгдэнэ.',
                        'Ялсан мөртлөө төлбөр төлөөгүй тохиолдол бүрт -30 оноо хасагдана.',
                        'Оноо өндөр байх тусам дуудлагад оролцох барьцааны хувь багасна.',
                      ]
                    : [
                        'Starting score: 40/100.',
                        'Each successfully paid auction adds +5 points.',
                        'Each unpaid winning auction subtracts -30 points.',
                        'Higher scores reduce the deposit required for bidding.',
                      ]).map(item => (
                    <View key={item} style={styles.trustDetailRow}>
                      <Feather name="check-circle" size={14} color={trustColor} />
                      <Text style={[styles.trustDetailText, { color: colors.text }]}>{item}</Text>
                    </View>
                  ))}
                  <View style={[styles.trustRangeTable, { borderColor: colors.stroke }]}>
                    {[
                      { range: '80-100', rate: '10%', tone: colors.success },
                      { range: '50-79', rate: '30%', tone: colors.warning },
                      { range: '20-49', rate: '50%', tone: colors.warning },
                      { range: '10-19', rate: '80%', tone: colors.danger },
                      { range: '0-9', rate: '100%', tone: colors.danger },
                    ].map(row => (
                      <View key={row.range} style={[styles.trustRangeRow, { borderTopColor: colors.stroke }]}>
                        <Text style={[styles.trustRangeScore, { color: colors.text }]}>{row.range}</Text>
                        <Text style={[styles.trustRangeRate, { color: row.tone }]}>
                          {language === 'mn' ? `Барьцаа ${row.rate}` : `Deposit ${row.rate}`}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
            </>
          ) : null}
        </SectionCard>
      ) : null}

      <View style={styles.profileGroups}>
        {profileMenuGroups
          .filter(group => !isGuest || group.items.every(item => ['settings', 'guide', 'standards', 'legal'].includes(item.key)))
          .map(group => (
            <View key={group.title} style={styles.profileGroup}>
              <Text style={[styles.profileGroupTitle, { color: colors.textMuted }]}>{group.title}</Text>
              <View style={[styles.profileGroupCard, { backgroundColor: colors.surface, borderColor: colors.stroke }]}>
                {group.items.map((item, index) => (
                  <React.Fragment key={item.key}>
                    <ListRow
                      icon={item.icon}
                      title={item.label}
                      subtitle={item.hint}
                      accessibilityLabel={`${item.label}, ${item.hint}`}
                      onPress={() => handleSectionChange(item.key)}
                    />
                    {index < group.items.length - 1 ? <View style={[styles.rowDivider, { backgroundColor: colors.stroke }]} /> : null}
                  </React.Fragment>
                ))}
              </View>
            </View>
          ))}
      </View>

      {currentUser?.role === 'admin' ? (
        <AppButton
          label={t('navigation.admin')}
          icon="shield"
          variant="outline"
          size="md"
          fullWidth
          onPress={() => navigation.getParent()?.getParent()?.navigate('Admin')}
        />
      ) : null}
      <View style={styles.bottomRow}>
        <AppButton
          label={language === 'mn' ? 'Санал хүсэлт илгээх' : 'Send feedback'}
          icon="message-circle"
          variant="secondary"
          size="md"
          fullWidth
          onPress={() => {
            if (currentUser) {
              setFeedbackVisible(true);
            } else {
              navigateToLogin(navigation);
            }
          }}
        />
        {currentUser ? (
          <AppButton
            label={language === 'mn' ? 'Бүртгэлээс гарах' : 'Log out'}
            icon="log-out"
            variant="dangerOutline"
            size="md"
            fullWidth
            onPress={() => Alert.alert(t('navigation.logoutTitle'), t('navigation.logoutConfirm'), [
              { text: t('navigation.cancel'), style: 'cancel' },
              { text: t('common.logout'), style: 'destructive', onPress: () => { clearReturnTo(); logout(); } },
            ])}
          />
        ) : null}
      </View>

      <WalletModal visible={walletOpen} onClose={() => setWalletOpen(false)} />

      <Modal visible={feedbackVisible} transparent animationType="fade" onRequestClose={() => setFeedbackVisible(false)}>
        <DismissibleBackdrop
          onPress={() => setFeedbackVisible(false)}
          accessibilityLabel={language === 'mn' ? 'Санал хүсэлтийн цонх хаах' : 'Close feedback dialog'}
          style={styles.modalOverlay}
        >
              <View style={[styles.modalCard, getShadow(colors), { backgroundColor: colors.surface }]}>
                <View style={styles.modalHeader}>
                  <Text style={[styles.modalTitle, { color: colors.text }]}>{copy.feedbackTitle}</Text>
                  <IconButton
                    accessibilityLabel={language === 'mn' ? 'Хаах' : 'Close'}
                    variant="outline"
                    onPress={() => setFeedbackVisible(false)}
                    icon="x"
                    style={styles.modalClose}
                  />
                </View>
                <View style={styles.typeRow}>
                  {[{ key: 'suggestion', label: copy.suggestion, icon: 'message-circle' }, { key: 'complaint', label: copy.complaint, icon: 'alert-circle' }].map(option => (
                    <AppButton
                      key={option.key}
                      label={option.label}
                      icon={option.icon}
                      variant={feedbackType === option.key ? 'secondary' : 'outline'}
                      size="md"
                      style={styles.typeChip}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: feedbackType === option.key }}
                      onPress={() => setFeedbackType(option.key)}
                    />
                  ))}
                </View>
                <TextInput
                  style={[styles.messageInput, { backgroundColor: colors.surfaceAlt, color: colors.text, borderColor: colors.stroke }]}
                  placeholder={copy.feedbackPlaceholder}
                  placeholderTextColor={colors.textMuted}
                  value={feedbackMessage}
                  onChangeText={setFeedbackMessage}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />
                <AppButton
                  label={copy.send}
                  size="lg"
                  fullWidth
                  onPress={handleFeedbackSubmit}
                  loading={feedbackSubmitting}
                  disabled={!feedbackMessage.trim()}
                />
              </View>
        </DismissibleBackdrop>
      </Modal>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  profileHero: {
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: 'hidden',
    padding: spacing.s4,
    gap: spacing.s4,
  },
  profileMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
  },
  avatar: {
    width: sizes.avatarProfile,
    height: sizes.avatarProfile,
    borderRadius: radii.pill,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: radii.pill,
  },
  avatarEditBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: radii.lg,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    ...typography.bodyStrong,
    fontSize: typography.display.fontSize,
  },
  profileCopy: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-start',
    gap: spacing.s2,
  },
  profileName: {
    ...typography.title,
    fontSize: typography.heading.fontSize,
    textAlign: 'left',
    flexShrink: 1,
  },
  profileSub: {
    ...typography.caption,
    fontWeight: '400',
    textAlign: 'left',
    flexShrink: 1,
  },
  levelCard: {
    width: '100%',
    maxWidth: 320,
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.s3,
    gap: spacing.s2,
    marginTop: spacing.s2,
  },
  levelSectionCard: {
    maxWidth: '100%',
    marginTop: 0,
    padding: spacing.s4,
  },
  levelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
  },
  levelBadge: {
    width: 34,
    height: 34,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelBadgeText: {
    ...typography.bodyStrong,
    fontSize: typography.body.fontSize,
  },
  levelCopy: {
    flex: 1,
    gap: spacing.s1,
  },
  levelTitle: {
    ...typography.bodyStrong,
    fontSize: typography.caption.fontSize,
  },
  levelSectionTitle: {
    ...typography.heading,
    fontSize: typography.display.fontSize,
  },
  levelMeta: {
    ...typography.caption,
    fontWeight: '700',
    fontSize: typography.caption.fontSize,
  },
  levelStatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: spacing.s2,
  },
  levelStat: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.s1,
  },
  levelStatValue: {
    ...typography.bodyStrong,
    fontSize: typography.body.fontSize,
  },
  levelStatLabel: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
    textAlign: 'center',
  },
  levelStatDivider: {
    width: 1,
    height: 28,
  },
  trustDetailsPanel: {
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.s4,
    gap: spacing.s3,
  },
  trustDetailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.s3,
  },
  trustDetailText: {
    ...typography.body,
    flex: 1,
    lineHeight: 20,
  },
  trustRangeTable: {
    borderWidth: 1,
    borderRadius: radii.lg,
    overflow: 'hidden',
    marginTop: spacing.s2,
  },
  trustRangeRow: {
    minHeight: 42,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.s4,
    paddingHorizontal: spacing.s4,
  },
  trustRangeScore: {
    ...typography.bodyStrong,
  },
  trustRangeRate: {
    ...typography.bodyStrong,
  },
  profileActions: {
    width: '100%',
  },
  bidPreviewList: {
    gap: spacing.s3,
  },
  bidPreviewCard: {
    borderRadius: radii.lg,
    padding: spacing.s4,
    gap: spacing.s2,
  },
  bidPreviewTitle: {
    ...typography.bodyStrong,
  },
  bidAmount: {
    ...typography.bodyStrong,
  },
  savedPreviewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s3,
  },
  savedPreviewItem: {
    width: '47%',
  },
  infoStack: {
    gap: spacing.s4,
  },
  emptyInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
  },
  notificationList: {
    gap: spacing.s3,
  },
  notificationPreview: {
    minHeight: 70,
    borderRadius: radii.lg,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
    padding: spacing.s4,
  },
  notificationDot: {
    width: 9,
    height: 9,
    borderRadius: radii.sm,
  },
  notificationCopy: {
    flex: 1,
    gap: spacing.s1,
  },
  notificationTitle: {
    ...typography.bodyStrong,
  },
  notificationMessage: {
    ...typography.caption,
  },
  bottomRow: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: spacing.s3,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: spacing.s4,
  },
  modalCard: {
    borderRadius: radii.lg,
    padding: spacing.s4,
    gap: spacing.s4,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    ...typography.title,
  },
  modalClose: {
    width: 44,
    height: 44,
  },
  typeRow: {
    flexDirection: 'row',
    gap: spacing.s3,
  },
  typeChip: {
    flex: 1,
    minWidth: 0,
  },
  messageInput: {
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.s4,
    minHeight: 100,
    ...typography.body,
  },
  legalList: {
    gap: spacing.s3,
  },
  legalItem: {
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  legalBody: {
    padding: spacing.s4,
    paddingTop: spacing.s3,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  legalBodyText: {
    ...typography.body,
    lineHeight: 22,
    fontWeight: '400',
  },
  metaLine: {
    ...typography.body,
  },
  walletHero: {
    borderRadius: radii.lg,
    padding: spacing.s4,
    gap: spacing.s2,
  },
  walletHeroLabel: {
    ...typography.caption,
  },
  walletHeroValue: {
    ...typography.heading,
  },
  walletHistory: {
    gap: spacing.s3,
  },
  walletHistoryTitle: {
    ...typography.bodyStrong,
  },
  walletHistoryCard: {
    borderRadius: radii.lg,
    padding: spacing.s4,
    gap: spacing.s2,
  },
  walletHistoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.s4,
  },
  walletHistoryLabel: {
    ...typography.bodyStrong,
    flex: 1,
  },
  walletHistoryAmount: {
    ...typography.bodyStrong,
  },
  settingsGroups: { gap: spacing.s3 },
  profileGroups: { gap: spacing.s5 },
  profileGroup: { gap: spacing.s2 },
  profileGroupTitle: { ...typography.caption, fontSize: 13, fontWeight: '500' },
  profileGroupCard: { borderWidth: 1, borderRadius: radii.lg, overflow: 'hidden' },
  rowDivider: { height: 1, marginLeft: spacing.s4 },
  inlineErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
    marginTop: -spacing.s2,
  },
  inlineErrorText: {
    ...typography.caption,
    flex: 1,
  },
});
