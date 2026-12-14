import React, { useEffect, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import AppShell from '../../components/AppShell';
import NoticePanel from '../../components/NoticePanel';
import ProductCard from '../../components/ProductCard';
import SectionCard from '../../components/SectionCard';
import { AppButton, ListRow, PressableSurface } from '../../components/ui';
import SegmentedControl from '../../components/SegmentedControl';
import { radii, spacing, typography } from '../../constants/theme';
import { useAuctionApp } from '../../context/AuctionContext';
import { useUi } from '../../context/UiContext';
import useNow from '../../hooks/useNow';
import { navigateToLogin } from '../../utils/authPrompt';
import { formatCurrency, formatDateTime } from '../../utils/format';

export default function ActivityScreen({ navigation, route }) {
  const { colors, language } = useUi();
  const { currentUser, state, getProductById, getUserById } = useAuctionApp();
  const now = useNow();
  const [tab, setTab] = useState(route?.params?.initialSection ? 'info' : 'bids');
  const [expandedFaq, setExpandedFaq] = useState(null);
  const isGuest = !currentUser;

  useEffect(() => {
    if (route?.params?.initialSection) {
      setTab('info');
    }
  }, [route?.params?.initialSection]);

  const myBids = isGuest
    ? []
    : state.bids
        .filter(bid => bid.userId === currentUser.id)
        .sort((left, right) => right.createdAt - left.createdAt);

  const activeBids = myBids.filter(bid => {
    const product = getProductById(bid.productId);
    return product?.status === 'approved';
  });

  const wonProducts = isGuest
    ? []
    : state.products.filter(product => product.winnerId === currentUser.id && ['ended', 'sold'].includes(product.status));

  const soldProducts = isGuest
    ? []
    : state.products.filter(product => product.ownerId === currentUser.id && product.status === 'sold');

  const copy = language === 'mn'
    ? {
        title: 'Мэдээ',
        subtitle: 'Үнийн санал, ялалт, борлуулалт, дүрэм журмын мэдээллийг нэг дороос харна.',
        bids: 'Миний үнийн санал',
        won: 'Ялалт',
        sold: 'Борлуулалт',
        info: 'Мэдээлэл',
        signInTitle: 'Нэвтэрч өөрийн явцаа хар',
        signInBody: 'Үнийн саналын түүх, ялсан бараа, борлуулалтын мэдээлэл энд төвлөрнө.',
        login: 'Нэвтрэх',
        emptyBids: 'Одоогоор үнийн саналын түүх алга.',
        emptyWon: 'Ялсан бараа алга.',
        emptySold: 'Зарагдсан бараа алга.',
        leading: 'Тэргүүлж байна',
        bidLedger: 'Үнийн саналын түүх',
        wonItems: 'Ялсан бараа',
        soldItems: 'Зарагдсан бараа',
        guideBadge: 'Хэрхэн оролцох вэ',
        guideTitle: 'Иргэн та дараах зөвлөмжийн дагуу дуудлага худалдаанд оролцоно уу.',
        guideSubtitle: 'Үүнд:',
        rulesBadge: 'Санамж',
        rulesTitle: 'Анхаарах зүйлс',
        rulesSubtitle: 'Дараах нөхцөл, хязгаарлалтыг мөрдөнө.',
      }
    : {
        title: 'Info',
        subtitle: 'Review bids, wins, sales, and auction guidance in one place.',
        bids: 'My bids',
        won: 'Wins',
        sold: 'Sales',
        info: 'Info',
        signInTitle: 'Sign in to view your activity',
        signInBody: 'Your bid history, won items, and sales updates live here.',
        login: 'Sign in',
        emptyBids: 'No bid activity yet.',
        emptyWon: 'No winning items yet.',
        emptySold: 'No sold items yet.',
        leading: 'Leading',
        bidLedger: 'Bid history',
        wonItems: 'Won items',
        soldItems: 'Sold items',
        guideBadge: 'How to participate',
        guideTitle: 'Please follow these recommendations when joining an auction.',
        guideSubtitle: 'In particular:',
        rulesBadge: 'Reminder',
        rulesTitle: 'Important reminders',
        rulesSubtitle: 'These expectations and limits apply during participation.',
      };

  const tabs = [
    { key: 'bids', label: copy.bids, icon: 'trending-up', count: activeBids.length },
    { key: 'won', label: copy.won, icon: 'award', count: wonProducts.length },
    { key: 'sold', label: copy.sold, icon: 'tag', count: soldProducts.length },
    { key: 'info', label: copy.info, icon: 'book-open', count: null },
  ];

  const summaryCards = [
    { label: copy.bids, value: `${activeBids.length}` },
    { label: copy.won, value: `${wonProducts.length}` },
    { label: copy.sold, value: `${soldProducts.length}` },
  ];

  const faqs = language === 'mn' ? [
    {
      q: 'Дуудлага худалдаа хэзээ, хэрхэн зохион байгуулагддаг вэ?',
      a: 'Auction.mn аппликэйшнээр дамжуулан иргэн, аж ахуйн нэгжүүд өөрсдийн бараа, дугаарыг нээлттэй дуудлага худалдаанд оруулах бөгөөд хугацаа болон эхлэх үнэ тухайн зарын мэдээлэлд тодорхой тусгагдсан байдаг.'
    },
    {
      q: 'Хэрхэн дуудлага худалдаанд оролцох вэ?',
      a: '1. Системд бүртгүүлж, нэвтэрнэ.\n2. Өөрийн хэтэвч (Wallet)-ээ цэнэглэж шаардлагатай үлдэгдлийг байршуулна.\n3. Зарлагдсан хугацаанд системд нэвтэрч, заасан өсөлтийн алхмын дагуу "Үнэ санал өгөх" товчийг дарж оролцоно.'
    },
    {
      q: 'Дуудлага худалдааны дэнчин болон төлбөр',
      a: 'Үнэ санал өгөхийн тулд таны хэтэвчинд тодорхой хэмжээний үлдэгдэл шаардаж болно. Ялагч болсон тохиолдолд дуудлага худалдаа дууссанаас хойш заасан хугацаанд (жишээ нь 24 цагийн дотор) төлбөрийг бүрэн төлөх үүрэгтэй.'
    },
    {
      q: 'Дуудлага худалдааг дахин явуулах тохиолдол',
      a: 'Ялагч хугацаандаа төлбөрөө бүрэн төлөөгүй, гэрээ байгуулахаас татгалзсан, эсвэл зөрчил гаргасан тохиолдолд тухайн дуудлага худалдааг дахин явуулах, эсвэл дараагийн өндөр санал өгсөн оролцогчид эрхийг шилжүүлэх арга хэмжээ авна.'
    },
    {
      q: 'Ялагч болж төлбөрөө төлсөн ч хугацаандаа авч чадаагүй бол яах вэ?',
      a: 'Та төлбөрөө төлсөн ч эзэмшигчээс бараа болон дугаараа шилжүүлэн авч чадаагүй бол админд хандан "Гомдол" хэсгээр мэдээлнэ үү. Бүрдүүлэх мэдээлэл:\n• Асуудлын дэлгэрэнгүй тайлбар\n• Төлбөр шилжүүлсэн баримтын зураг (screenshot)\n• Холбогдох утасны дугаар'
    },
    {
      q: 'Олсон орлогыг юунд зарцуулдаг вэ?',
      a: 'Системийн үйлчилгээний хураамжаас бусад бүх орлого тухайн бараа, дугаарыг борлуулж буй эзэмшигчид (худалдагчид) шууд шилжинэ. Харин тусгай сайн үйлсийн дуудлага худалдааны хувьд орлогыг заасан хандивын санд төвлөрүүлдэг.'
    },
    {
      q: 'Итгэлцлийн оноо болон барьцаа хэрхэн тооцогддог вэ?',
      a: 'Шинэ хэрэглэгч 40 онооноос эхэлнэ. Ялсан барааныхаа төлбөрийг амжилттай төлбөл +5 оноо нэмэгдэж, төлөөгүй тохиолдолд -30 оноо хасагдана.\n\nОнооноос хамаарч барьцааны хувь өөрчлөгдөнө:\n• 80-100 оноо: 10% барьцаа\n• 50-79 оноо: 30% барьцаа\n• 20-49 оноо: 50% барьцаа\n• 10-19 оноо: 80% барьцаа\n• 0-9 оноо: 100% барьцаа'
    }
  ] : [
    {
      q: 'When and how are auctions organized?',
      a: 'Through the Auction.mn app, individuals and businesses can list their items or numbers for open auction. The duration and starting price are clearly stated in each listing.'
    },
    {
      q: 'How to participate?',
      a: '1. Register and log into the system.\n2. Top up your Wallet to ensure sufficient funds.\n3. Place bids according to the required minimum increments during the active auction period.'
    },
    {
      q: 'Deposits and payments',
      a: 'A minimum wallet balance may be required to place a bid. If you win, you must complete the full payment within the specified time (e.g., 24 hours) after the auction ends.'
    },
    {
      q: 'When is an auction restarted?',
      a: 'If the winner fails to pay on time, refuses to complete the purchase, or violates the rules, the auction may be restarted or the right to purchase may be offered to the next highest bidder.'
    },
    {
      q: 'What if I paid but didn\'t receive the item?',
      a: 'If you made the payment but the seller failed to transfer the item within the specified timeframe, you can submit a "Complaint" to the admin. Please provide: an explanation, your payment receipt, and a contact number.'
    },
    {
      q: 'Where does the revenue go?',
      a: 'Excluding platform service fees, all revenue goes directly to the seller of the item or number. Special charity auctions may direct funds to designated causes.'
    },
    {
      q: 'How are Trust Score and deposits calculated?',
      a: 'New users start with 40 points. Successful payments grant +5 points, while unpaid wins deduct -30 points.\n\nDeposit rates by score:\n• 80-100: 10% deposit\n• 50-79: 30% deposit\n• 20-49: 50% deposit\n• 10-19: 80% deposit\n• 0-9: 100% deposit'
    }
  ];

  const toggleFaq = (index) => {
    setExpandedFaq(expandedFaq === index ? null : index);
  };

  const renderGuestCard = () => (
    <SectionCard tone="primary">
      <View style={styles.emptyState}>
        <View style={[styles.emptyIconWrap, { backgroundColor: colors.surfaceRaised || colors.surface }]}>
          <Feather name="file-text" size={32} color={colors.primary} />
        </View>
        <Text style={[styles.emptyTitle, { color: colors.text }]}>{copy.signInTitle}</Text>
        <AppButton
          label={copy.login}
          variant="primary"
          size="lg"
          fullWidth
          onPress={() => navigateToLogin(navigation)}
        />
      </View>
    </SectionCard>
  );

  const renderBidsTab = () => {
    if (isGuest) return renderGuestCard();
    if (myBids.length === 0) {
      return (
        <SectionCard>
          <View style={styles.emptyState}>
            <Feather name="trending-up" size={36} color={colors.stroke} />
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>{copy.emptyBids}</Text>
          </View>
        </SectionCard>
      );
    }

    return (
      <SectionCard title={copy.bidLedger}>
        <View style={styles.bidList}>
          {myBids.map(bid => {
            const product = getProductById(bid.productId);
            const isHighest = product?.currentPrice === bid.amount;
            const isActive = product?.status === 'approved';

            return (
              <PressableSurface
                key={bid.id}
                style={[styles.bidRow, { backgroundColor: colors.surfaceAlt, borderColor: isHighest && isActive ? colors.primary : colors.stroke }]}
                onPress={() => product && navigation.navigate('ProductDetail', { productId: product.id })}
                accessibilityLabel={product?.title || (language === 'mn' ? 'Устсан бараа' : 'Deleted item')}
              >
                <View style={styles.bidRowLeft}>
                  <Text numberOfLines={1} style={[styles.bidTitle, { color: colors.text }]}>
                    {product?.title || (language === 'mn' ? 'Устсан бараа' : 'Deleted item')}
                  </Text>
                  <Text style={[styles.bidMeta, { color: colors.textMuted }]}>{formatDateTime(bid.createdAt)}</Text>
                </View>
                <View style={styles.bidRowRight}>
                  <Text style={[styles.bidAmount, { color: isHighest && isActive ? colors.primary : colors.text }]}>
                    {formatCurrency(bid.amount)}
                  </Text>
                  {isHighest && isActive ? (
                    <View style={[styles.leadingBadge, { backgroundColor: colors.primarySoft }]}>
                      <Text style={[styles.leadingText, { color: colors.primary }]}>{copy.leading}</Text>
                    </View>
                  ) : null}
                </View>
              </PressableSurface>
            );
          })}
        </View>
      </SectionCard>
    );
  };

  const renderWonTab = () => {
    if (isGuest) return renderGuestCard();
    if (wonProducts.length === 0) {
      return (
        <SectionCard>
          <View style={styles.emptyState}>
            <Feather name="award" size={36} color={colors.stroke} />
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>{copy.emptyWon}</Text>
          </View>
        </SectionCard>
      );
    }

    return (
      <SectionCard title={copy.wonItems}>
        <View style={styles.grid}>
          {wonProducts.map(product => (
            <View key={product.id} style={styles.gridItem}>
              <ProductCard
                item={product}
                ownerName={getUserById(product.ownerId)?.name}
                now={now}
                compact
                onPress={() => navigation.navigate('ProductDetail', { productId: product.id })}
              />
            </View>
          ))}
        </View>
      </SectionCard>
    );
  };

  const renderSoldTab = () => {
    if (isGuest) return renderGuestCard();
    if (soldProducts.length === 0) {
      return (
        <SectionCard>
          <View style={styles.emptyState}>
            <Feather name="tag" size={36} color={colors.stroke} />
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>{copy.emptySold}</Text>
          </View>
        </SectionCard>
      );
    }

    return (
      <SectionCard title={copy.soldItems}>
        <View style={styles.grid}>
          {soldProducts.map(product => (
            <View key={product.id} style={styles.gridItem}>
              <ProductCard
                item={product}
                ownerName={getUserById(product.ownerId)?.name}
                now={now}
                compact
                onPress={() => navigation.navigate('ProductDetail', { productId: product.id })}
              />
            </View>
          ))}
        </View>
      </SectionCard>
    );
  };

  const renderInfoTab = () => (
    <SectionCard title={language === 'mn' ? 'Түгээмэл асуулт, хариулт' : 'Frequently Asked Questions'}>
      <View style={styles.faqList}>
        {faqs.map((faq, index) => {
          const isOpen = expandedFaq === index;
          return (
            <View key={index} style={[styles.faqCard, { borderColor: colors.stroke, backgroundColor: isOpen ? colors.surfaceAlt : colors.surface }]}>
              <ListRow
                title={faq.q}
                onPress={() => toggleFaq(index)}
                accessibilityState={{ expanded: isOpen }}
                trailing={<Feather name={isOpen ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textMuted} />}
                showChevron={false}
              />
              {isOpen && (
                <View style={styles.faqBody}>
                  <Text style={[styles.faqAnswer, { color: colors.textMuted }]}>{faq.a}</Text>
                </View>
              )}
            </View>
          );
        })}
      </View>
    </SectionCard>
  );

  return (
    <AppShell title={copy.title} showBack hideTopBar>
      <View style={[styles.heroCard, { backgroundColor: colors.surface, borderColor: colors.stroke }]}>
        <View style={styles.heroMetricRow}>
          {summaryCards.map(card => (
            <View key={card.label} style={[styles.heroMetric, { backgroundColor: colors.surfaceAlt }]}>
              <Text style={[styles.heroMetricValue, { color: colors.text }]}>{card.value}</Text>
              <Text style={[styles.heroMetricLabel, { color: colors.textMuted }]}>{card.label}</Text>
            </View>
          ))}
        </View>
      </View>

      <SegmentedControl items={tabs} value={tab} onChange={setTab} />

      {tab === 'bids' && renderBidsTab()}
      {tab === 'won' && renderWonTab()}
      {tab === 'sold' && renderSoldTab()}
      {tab === 'info' && renderInfoTab()}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.s4,
  },
  heroMetricRow: {
    flexDirection: 'row',
    gap: spacing.s3,
  },
  heroMetric: {
    flex: 1,
    borderRadius: radii.lg,
    padding: spacing.s4,
    gap: spacing.s1,
  },
  heroMetricValue: {
    ...typography.heading,
  },
  heroMetricLabel: {
    ...typography.caption,
  },
  tabBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s3,
  },
  tabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.s4,
    paddingVertical: spacing.s2,
  },
  tabLabel: {
    ...typography.caption,
  },
  tabBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.s1,
  },
  tabBadgeText: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
  emptyState: {
    alignItems: 'center',
    gap: spacing.s4,
    paddingVertical: spacing.s6,
  },
  emptyIconWrap: {
    width: 72,
    height: 72,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    ...typography.title,
    textAlign: 'center',
  },
  emptyText: {
    ...typography.body,
    textAlign: 'center',
  },
  loginBtn: {
    minHeight: 48,
    minWidth: 160,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.s5,
  },
  loginBtnText: {
    ...typography.bodyStrong,
  },
  bidList: {
    gap: spacing.s3,
  },
  bidRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.s4,
    gap: spacing.s4,
  },
  bidRowLeft: {
    flex: 1,
    gap: spacing.s1,
  },
  bidTitle: {
    ...typography.bodyStrong,
  },
  bidMeta: {
    ...typography.caption,
  },
  bidRowRight: {
    alignItems: 'flex-end',
    gap: spacing.s1,
  },
  bidAmount: {
    ...typography.bodyStrong,
  },
  leadingBadge: {
    borderRadius: radii.pill,
    paddingHorizontal: spacing.s3,
    paddingVertical: spacing.s1,
  },
  leadingText: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s4,
  },
  gridItem: {
    width: '47%',
  },
  infoStack: {
    gap: spacing.s4,
  },
  faqList: {
    gap: spacing.s3,
  },
  faqCard: {
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.s4,
    gap: spacing.s3,
  },
  faqQuestion: {
    ...typography.bodyStrong,
    flex: 1,
  },
  faqBody: {
    paddingHorizontal: spacing.s4,
    paddingBottom: spacing.s4,
  },
  faqAnswer: {
    ...typography.body,
    lineHeight: 22,
  },
});
