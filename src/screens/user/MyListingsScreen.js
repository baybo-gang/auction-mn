import React, { useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import AppShell from '../../components/AppShell';
import NoticePanel from '../../components/NoticePanel';
import ProductCard from '../../components/ProductCard';
import SectionCard from '../../components/SectionCard';
import SectionSelector from '../../components/SectionSelector';
import StatusBadge from '../../components/StatusBadge';
import { PRODUCT_STATUS_LABELS } from '../../constants/options';
import { radii, spacing, typography } from '../../constants/theme';
import { AppButton, IconButton, ListRow, PressableSurface } from '../../components/ui';
import { useAuctionApp } from '../../context/AuctionContext';
import { useUi } from '../../context/UiContext';
import useNow from '../../hooks/useNow';
import { navigateToLogin } from '../../utils/authPrompt';
import { formatCurrency, formatDateTime, formatCountdown } from '../../utils/format';

const STATUS_FILTERS = [
  { key: 'approved', icon: 'activity', labelMn: 'Идэвхтэй', labelEn: 'Active' },
  { key: 'scheduled', icon: 'calendar', labelMn: 'Төлөвлөсөн', labelEn: 'Scheduled' },
  { key: 'pending', icon: 'clock', labelMn: 'Хүлээгдэж буй', labelEn: 'Pending' },
  { key: 'ended', icon: 'flag', labelMn: 'Дууссан', labelEn: 'Ended' },
  { key: 'sold', icon: 'check-circle', labelMn: 'Зарагдсан', labelEn: 'Sold' },
  { key: 'expired', icon: 'x-circle', labelMn: 'Саналгүй', labelEn: 'Expired' },
  { key: 'rejected', icon: 'slash', labelMn: 'Татгалзсан', labelEn: 'Rejected' },
];

const SORT_OPTIONS = [
  { key: 'newest', icon: 'calendar', labelMn: 'Шинэ эхэнд', labelEn: 'Newest first' },
  { key: 'bids_desc', icon: 'trending-up', labelMn: 'Санал ихтэй', labelEn: 'Most bids' },
  { key: 'price_desc', icon: 'arrow-down', labelMn: 'Үнэ өндөр', labelEn: 'Highest price' },
  { key: 'ending_soon', icon: 'clock', labelMn: 'Дуусах дарааллаар', labelEn: 'Ending soon' },
];

export default function MyListingsScreen({ navigation }) {
  const { colors, language, t } = useUi();
  const {
    currentUser,
    state,
    deleteProduct,
    getBidsForProduct,
    getProductById,
    getQuestionsForProduct,
    getWatchlistForUser,
    getUserById,
  } = useAuctionApp();
  const now = useNow();
  const isMn = language === 'mn';

  const [view, setView] = useState('listings');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortKey, setSortKey] = useState('newest');
  const [showSortPicker, setShowSortPicker] = useState(false);
  const [expandedProductId, setExpandedProductId] = useState(null);
  const [tipsOpen, setTipsOpen] = useState(false);

  const isGuest = !currentUser;

  const savedItems = currentUser ? getWatchlistForUser(currentUser.id) : [];
  const myBids = currentUser
    ? state.bids
        .filter(bid => bid.userId === currentUser.id)
        .sort((a, b) => b.createdAt - a.createdAt)
    : [];

  const myProducts = currentUser
    ? state.products.filter(p => p.ownerId === currentUser.id)
    : [];

  const activeProducts = myProducts.filter(p => p.status === 'approved');
  const scheduledProducts = myProducts.filter(p => p.status === 'scheduled');
  const pendingProducts = myProducts.filter(p => p.status === 'pending');
  const endedProducts = myProducts.filter(p => p.status === 'ended');
  const soldProducts = myProducts.filter(p => p.status === 'sold');
  const expiredProducts = myProducts.filter(p => p.status === 'expired' || p.status === 'payment_expired');
  const rejectedProducts = myProducts.filter(p => p.status === 'rejected');

  const unansweredQuestions = myProducts.flatMap(p => {
    const qs = getQuestionsForProduct(p.id);
    return qs.filter(q => !q.answer);
  });

  const filterCounts = {
    all: myProducts.length,
    approved: activeProducts.length,
    scheduled: scheduledProducts.length,
    pending: pendingProducts.length,
    ended: endedProducts.length,
    sold: soldProducts.length,
    expired: expiredProducts.length,
    rejected: rejectedProducts.length,
  };

  const getFilteredProducts = () => {
    let list = statusFilter === 'all'
      ? myProducts
      : myProducts.filter(p =>
          statusFilter === 'expired'
            ? p.status === 'expired' || p.status === 'payment_expired'
            : p.status === statusFilter
        );
    if (sortKey === 'bids_desc') list = [...list].sort((a, b) => getBidsForProduct(b.id).length - getBidsForProduct(a.id).length);
    else if (sortKey === 'price_desc') list = [...list].sort((a, b) => b.currentPrice - a.currentPrice);
    else if (sortKey === 'ending_soon') list = [...list].filter(p => p.endAt).sort((a, b) => a.endAt - b.endAt);
    else list = [...list].sort((a, b) => b.createdAt - a.createdAt);
    return list;
  };

  const filteredProducts = getFilteredProducts();

  const handleDelete = productId => {
    Alert.alert(
      isMn ? 'Барааг устгах уу?' : 'Delete listing?',
      isMn ? 'Устгасны дараа буцаах боломжгүй.' : 'This cannot be undone.',
      [
        { text: isMn ? 'Болих' : 'Cancel', style: 'cancel' },
        {
          text: isMn ? 'Устгах' : 'Delete',
          style: 'destructive',
          onPress: () => {
            try {
              deleteProduct(productId);
            } catch (err) {
              Alert.alert(t('listings.deleteError'), err.message);
            }
          },
        },
      ]
    );
  };

  if (isGuest) {
    return (
      <AppShell
        title={isMn ? 'Миний бараа' : 'My listings'}
        showBack
        hideTopBar
      >
        <SectionCard>
          <View style={styles.guestBox}>
            <View style={[styles.guestIconWrap, { backgroundColor: colors.primarySoft }]}>
              <Feather name="package" size={32} color={colors.primary} />
            </View>
            <Text style={[styles.guestTitle, { color: colors.text }]}>
              {isMn ? 'Нэвтрээгүй байна' : 'Not logged in'}
            </Text>
            <Text style={[styles.guestBody, { color: colors.textMuted }]}>
              {isMn
                ? 'Бараа байршуулж аукцион эхлүүлэхийн тулд нэвтрэнэ үү.'
                : 'Log in to create listings and start your auctions.'}
            </Text>
            <AppButton
              label={t('auth.goToLogin')}
              size="lg"
              fullWidth
              onPress={() => navigateToLogin(navigation)}
            />
          </View>
        </SectionCard>
      </AppShell>
    );
  }

  return (
    <AppShell
      title={isMn ? 'Миний бараа' : 'My listings'}
      showBack
      hideTopBar
    >
      <SectionSelector
        items={[
          { key: 'listings', icon: 'package', label: isMn ? 'Миний бараа' : 'My listings', count: myProducts.length },
          { key: 'saved', icon: 'heart', label: isMn ? 'Хадгалсан' : 'Saved', count: savedItems.length },
          { key: 'bids', icon: 'dollar-sign', label: isMn ? 'Миний санал' : 'My bids', count: myBids.length },
        ]}
        value={view}
        onChange={setView}
        compact
        stacked
      />

      {view === 'saved' && (
        savedItems.length === 0 ? (
          <SectionCard>
            <View style={styles.emptyBox}>
              <Feather name="heart" size={40} color={colors.stroke} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {isMn ? 'Хадгалсан бараа алга' : 'No saved items'}
              </Text>
              <Text style={[styles.emptyBody, { color: colors.textMuted }]}>
                {isMn ? 'Барааны дэлгэрэнгүй хуудаснаас хадгална уу.' : 'Save items from a product page.'}
              </Text>
            </View>
          </SectionCard>
        ) : (
          <View style={styles.savedGrid}>
            {savedItems.map(product => (
              <View key={product.id} style={styles.savedGridItem}>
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
        )
      )}

      {view === 'bids' && (
        myBids.length === 0 ? (
          <SectionCard>
            <View style={styles.emptyBox}>
              <Feather name="dollar-sign" size={40} color={colors.stroke} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {isMn ? 'Санал өгөөгүй байна' : 'No bids placed'}
              </Text>
              <Text style={[styles.emptyBody, { color: colors.textMuted }]}>
                {isMn ? 'Та бараанд үнийн санал өгөөгүй байна.' : 'You have not placed any bids yet.'}
              </Text>
            </View>
          </SectionCard>
        ) : (
          <View style={styles.productList}>
            {myBids.map(bid => (
              <PressableSurface
                key={bid.id}
                style={[styles.bidCard, { backgroundColor: colors.surface, borderColor: colors.stroke }]}
                onPress={() => navigation.navigate('ProductDetail', { productId: bid.productId })}
                accessibilityLabel={getProductById(bid.productId)?.title || (isMn ? 'Бараа олдсонгүй' : 'Item not found')}
              >
                <Text style={[styles.bidCardTitle, { color: colors.text }]} numberOfLines={1}>
                  {getProductById(bid.productId)?.title || (isMn ? 'Бараа олдсонгүй' : 'Item not found')}
                </Text>
                <Text style={[styles.metaLine, { color: colors.textMuted }]}>{formatDateTime(bid.createdAt)}</Text>
                <Text style={[styles.bidCardAmount, { color: colors.primary }]}>{formatCurrency(bid.amount)}</Text>
              </PressableSurface>
            ))}
          </View>
        )
      )}

      {view === 'listings' && (<>
      {unansweredQuestions.length > 0 && (
        <PressableSurface
          style={[styles.alertBanner, { backgroundColor: colors.warningSoft, borderColor: colors.warning }]}
          onPress={() => {
            const firstQuestion = unansweredQuestions[0];
            if (firstQuestion?.productId) {
              setStatusFilter('all');
              setExpandedProductId(firstQuestion.productId);
              setShowSortPicker(false);
            }
          }}
          accessibilityLabel={isMn ? 'Хариулаагүй асуулт харах' : 'View unanswered questions'}
        >
          <Feather name="message-circle" size={16} color={colors.warning} />
          <Text style={[styles.alertText, { color: colors.warning }]}>
            {unansweredQuestions.length} {isMn ? 'хариулаагүй асуулт байна' : 'unanswered question(s)'}
          </Text>
          <Feather name="arrow-right" size={14} color={colors.warning} />
        </PressableSurface>
      )}

      <View style={styles.filterSection}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {STATUS_FILTERS.map(f => {
            const active = statusFilter === f.key;
            const count = filterCounts[f.key] || 0;
            if (count === 0 && f.key !== 'all') return null;
            return (
              <AppButton
                key={f.key}
                label={`${isMn ? f.labelMn : f.labelEn}${count > 0 ? ` (${count})` : ''}`}
                icon={f.icon}
                variant={active ? 'secondary' : 'outline'}
                size="sm"
                style={styles.filterChip}
                accessibilityState={{ selected: active }}
                onPress={() => setStatusFilter(f.key)}
              />
            );
          })}
        </ScrollView>

        <AppButton
          label={SORT_OPTIONS.find(s => s.key === sortKey)?.[isMn ? 'labelMn' : 'labelEn'] || ''}
          icon="sliders"
          variant="outline"
          size="sm"
          accessibilityState={{ expanded: showSortPicker }}
          onPress={() => setShowSortPicker(!showSortPicker)}
          style={styles.sortButton}
        />

        {showSortPicker && (
          <View style={[styles.sortDropdown, { backgroundColor: colors.surface, borderColor: colors.stroke }]}>
            {SORT_OPTIONS.map(opt => (
              <AppButton
                key={opt.key}
                label={isMn ? opt.labelMn : opt.labelEn}
                icon={opt.icon}
                variant={sortKey === opt.key ? 'secondary' : 'ghost'}
                size="sm"
                fullWidth
                accessibilityState={{ selected: sortKey === opt.key }}
                onPress={() => { setSortKey(opt.key); setShowSortPicker(false); }}
              />
            ))}
          </View>
        )}
      </View>

      {filteredProducts.length === 0 ? (
        <SectionCard>
          <View style={styles.emptyBox}>
            <Feather name="inbox" size={40} color={colors.stroke} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {isMn ? 'Бараа олдсонгүй' : 'No items found'}
            </Text>
            <Text style={[styles.emptyBody, { color: colors.textMuted }]}>
              {statusFilter !== 'all'
                ? (isMn ? 'Энэ шүүлтэд тохирох бараа алга.' : 'No items match this filter.')
                : (isMn ? 'Бараа байршуулаагүй байна.' : 'You have not listed any items yet.')}
            </Text>
            {statusFilter === 'all' && myProducts.length === 0 ? (
              <Text style={[styles.emptyHint, { color: colors.textFaint }]}>
                {isMn ? 'Доод талын + товчоор шинэ бараа нэмнэ.' : 'Use the center + button to add a listing.'}
              </Text>
            ) : null}
          </View>
        </SectionCard>
      ) : (
        <View style={styles.productList}>
          {filteredProducts.map(product => {
            const bids = getBidsForProduct(product.id);
            const canEdit = bids.length === 0 && !['sold', 'ended', 'expired', 'rejected'].includes(product.status);
            const canDelete = bids.length === 0 && product.status !== 'sold';
            const timeLeft = product.endAt && product.status === 'approved' ? product.endAt - now : null;
            const isExpanded = expandedProductId === product.id;
            const questions = getQuestionsForProduct(product.id);
            const unanswered = questions.filter(q => !q.answer).length;
            const viewCount = product.viewCount || 0;

            return (
              <View key={product.id} style={[styles.listingCard, { backgroundColor: colors.surface, borderColor: colors.stroke }]}>
                <PressableSurface
                  accessibilityLabel={product.title}
                  onPress={() => navigation.navigate('ProductDetail', { productId: product.id })}
                  style={styles.listingMain}
                >
                  <View style={styles.listingHeader}>
                    <View style={styles.listingTitleRow}>
                      <Text style={[styles.listingTitle, { color: colors.text }]} numberOfLines={1}>
                        {product.title}
                      </Text>
                      <StatusBadge status={product.status} labels={PRODUCT_STATUS_LABELS} language={language} />
                    </View>
                    <Text style={[styles.listingPrice, { color: colors.primary }]}>
                      {formatCurrency(product.currentPrice)}
                    </Text>
                  </View>

                  <View style={styles.listingMetrics}>
                    <MetricPill icon="eye" value={viewCount} color={colors.textMuted} colors={colors} />
                    <MetricPill icon="zap" value={`${bids.length}`} color={bids.length > 0 ? colors.success : colors.textMuted} colors={colors} />
                    {questions.length > 0 && (
                      <MetricPill
                        icon="message-circle"
                        value={`${questions.length}${unanswered > 0 ? ` (${unanswered} new)` : ''}`}
                        color={unanswered > 0 ? colors.warning : colors.textMuted}
                        colors={colors}
                      />
                    )}
                    {timeLeft !== null && timeLeft > 0 && (
                      <MetricPill
                        icon="clock"
                        value={formatCountdown(product.endAt, now)}
                        color={timeLeft < 60 * 60 * 1000 ? colors.danger : colors.textMuted}
                        colors={colors}
                      />
                    )}
                    {product.buyNowPrice && (
                      <MetricPill icon="shopping-bag" value={formatCurrency(product.buyNowPrice)} color={colors.accent} colors={colors} />
                    )}
                  </View>
                </PressableSurface>

                <View style={[styles.listingDivider, { backgroundColor: colors.stroke }]} />

                <View style={styles.listingActions}>
                  <AppButton
                    label={isMn ? 'Засах' : 'Edit'}
                    icon="edit-2"
                    variant="outline"
                    size="sm"
                    disabled={!canEdit}
                    style={styles.actionButton}
                    onPress={() => canEdit && navigation.navigate('ListingEditor', { productId: product.id })}
                  />

                  <AppButton
                    label={isMn ? 'Харах' : 'View'}
                    icon="eye"
                    variant="ghost"
                    size="sm"
                    style={styles.actionButton}
                    onPress={() => navigation.navigate('ProductDetail', { productId: product.id })}
                  />

                  <AppButton
                    label={isMn ? 'Устгах' : 'Delete'}
                    icon="trash-2"
                    variant="dangerOutline"
                    size="sm"
                    disabled={!canDelete}
                    style={styles.actionButton}
                    onPress={() => canDelete && handleDelete(product.id)}
                  />

                  <IconButton
                    accessibilityLabel={isMn ? (isExpanded ? 'Дэлгэрэнгүй хаах' : 'Дэлгэрэнгүй харах') : (isExpanded ? 'Collapse details' : 'Expand details')}
                    icon={isExpanded ? 'chevron-up' : 'chevron-down'}
                    variant="outline"
                    style={styles.actionIconButton}
                    onPress={() => setExpandedProductId(isExpanded ? null : product.id)}
                  />
                </View>

                {isExpanded && (
                  <View style={[styles.expandedSection, { borderTopColor: colors.stroke }]}>
                    <InfoRow label={isMn ? 'Эхлэх үнэ' : 'Start price'} value={formatCurrency(product.startPrice)} colors={colors} />
                    <InfoRow label={isMn ? 'Одоогийн үнэ' : 'Current price'} value={formatCurrency(product.currentPrice)} colors={colors} />
                    {product.reservePrice && (
                      <InfoRow
                        label={isMn ? 'Нөөц үнэ' : 'Reserve price'}
                        value={`${formatCurrency(product.reservePrice)} ${product.currentPrice >= product.reservePrice ? (isMn ? '✓ Хүрсэн' : '✓ Met') : (isMn ? '✗ Хүрсэнгүй' : '✗ Not met')}`}
                        colors={colors}
                        valueColor={product.currentPrice >= product.reservePrice ? colors.success : colors.warning}
                      />
                    )}
                    {product.buyNowPrice && (
                      <InfoRow label={isMn ? 'Шууд авах үнэ' : 'Buy Now price'} value={formatCurrency(product.buyNowPrice)} colors={colors} valueColor={colors.accent} />
                    )}
                    <InfoRow label={isMn ? 'Хугацаа' : 'Duration'} value={`${product.durationHours} ${isMn ? 'цаг' : 'hours'}`} colors={colors} />
                    <InfoRow label={isMn ? 'Үүсгэсэн' : 'Created'} value={formatDateTime(product.createdAt)} colors={colors} />
                    {product.startAt && (
                      <InfoRow label={isMn ? 'Эхэлсэн' : 'Started'} value={formatDateTime(product.startAt)} colors={colors} />
                    )}
                    {product.endAt && (
                      <InfoRow
                        label={isMn ? 'Дуусах цаг' : 'Ends at'}
                        value={formatDateTime(product.endAt)}
                        colors={colors}
                        valueColor={timeLeft && timeLeft < 60 * 60 * 1000 ? colors.danger : undefined}
                      />
                    )}
                    {product.location ? (
                      <InfoRow label={isMn ? 'Байршил' : 'Location'} value={product.location} colors={colors} />
                    ) : null}
                    {product.shippingType && (
                      <InfoRow
                        label={isMn ? 'Хүргэлт' : 'Shipping'}
                        value={product.shippingType === 'pickup'
                          ? (isMn ? 'Биечлэн авах' : 'Pickup only')
                          : product.shippingType === 'delivery'
                          ? (isMn ? 'Хүргэлттэй' : 'Delivery')
                          : (isMn ? 'Аль аль нь' : 'Both options')}
                        colors={colors}
                      />
                    )}
                    {product.tags && product.tags.length > 0 && (
                      <View style={styles.expandedTagRow}>
                        <Text style={[styles.expandedLabel, { color: colors.textMuted }]}>
                          {isMn ? 'Тагнууд' : 'Tags'}
                        </Text>
                        <View style={styles.tagWrap}>
                          {product.tags.map(tag => (
                            <View key={tag} style={[styles.tagChip, { backgroundColor: colors.primarySoft }]}>
                              <Text style={[styles.tagText, { color: colors.primary }]}>#{tag}</Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    )}

                    {bids.length > 0 && (
                      <View style={styles.bidPreview}>
                        <Text style={[styles.expandedLabel, { color: colors.textMuted }]}>
                          {isMn ? 'Сүүлийн саналууд' : 'Recent bids'}
                        </Text>
                        {bids.slice(0, 3).map(bid => (
                          <View key={bid.id} style={[styles.bidRow, { borderBottomColor: colors.stroke }]}>
                            <Text style={[styles.bidAmount, { color: colors.text }]}>{formatCurrency(bid.amount)}</Text>
                            <Text style={[styles.bidTime, { color: colors.textFaint }]}>{formatDateTime(bid.createdAt)}</Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}

      {!isGuest && (
        <View style={styles.tipsWrap}>
          <ListRow
            icon="trending-up"
            title={isMn ? 'Борлуулалтаа сайжруулах зөвлөмж' : 'Listing improvement tips'}
            accessibilityState={{ expanded: tipsOpen }}
            trailing={<Feather name={tipsOpen ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textMuted} />}
            showChevron={false}
            onPress={() => setTipsOpen(value => !value)}
          />

          {tipsOpen ? (
            <NoticePanel
              badge={isMn ? 'Зөвлөмж' : 'Tips'}
              title={isMn ? 'Илүү итгэлтэй бараа байршуулах' : 'Create a more trustworthy listing'}
              tone="info"
              icon="trending-up"
              items={isMn
                ? [
                    'Эхний зураг барааг бүтнээр нь тод, гэрэлтэй харуулсан байх.',
                    'Эвдрэл, сэв, ашигласан хугацааг тайлбар дээр нуухгүй бичих.',
                    'Шууд авах үнэ болон хүргэлтийн нөхцөлийг тодорхой болгох.',
                    'Асуултад хурдан хариулбал үнэ санал өгөх итгэл нэмэгдэнэ.',
                  ]
                : [
                    'Use a clear, bright cover photo that shows the full item.',
                    'Disclose defects, wear, and usage history in the description.',
                    'Make Buy Now and delivery terms clear.',
                    'Fast answers to questions increase bidder trust.',
                  ]}
            />
          ) : null}
        </View>
      )}
      </>)}

    </AppShell>
  );
}

function MetricPill({ icon, value, color, colors }) {
  return (
    <View style={[styles.metricPill, { backgroundColor: colors.surfaceAlt }]}>
      <Feather name={icon} size={11} color={color} />
      <Text style={[styles.metricPillText, { color }]}>{value}</Text>
    </View>
  );
}

function InfoRow({ label, value, colors, valueColor }) {
  return (
    <View style={styles.infoRow}>
      <Text style={[styles.infoLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: valueColor || colors.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  savedGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s3,
  },
  savedGridItem: {
    width: '47%',
  },
  bidCard: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.s4,
    gap: spacing.s2,
  },
  bidCardTitle: {
    ...typography.bodyStrong,
  },
  bidCardAmount: {
    ...typography.title,
    fontSize: typography.body.fontSize,
  },
  metaLine: {
    ...typography.body,
  },
  guestBox: {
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
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.s4,
  },
  alertText: {
    ...typography.caption,
    fontWeight: '700',
    flex: 1,
  },
  filterSection: {
    gap: spacing.s3,
  },
  filterRow: {
    gap: spacing.s3,
    paddingVertical: spacing.s2,
  },
  filterChip: {
    maxWidth: 180,
  },
  sortButton: { alignSelf: 'flex-start', maxWidth: '100%' },
  sortDropdown: {
    borderWidth: 1,
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  productList: {
    gap: spacing.s3,
  },
  listingCard: {
    borderWidth: 1,
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  listingMain: {
    padding: spacing.s4,
    gap: spacing.s3,
  },
  listingHeader: {
    gap: spacing.s1,
  },
  listingTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.s3,
  },
  listingTitle: {
    ...typography.bodyStrong,
    flex: 1,
  },
  listingPrice: {
    ...typography.title,
    fontSize: typography.body.fontSize,
  },
  listingMetrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s2,
  },
  metricPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.s3,
    paddingVertical: spacing.s1,
  },
  metricPillText: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
  listingDivider: {
    height: 1,
  },
  listingActions: {
    flexDirection: 'row',
    padding: spacing.s3,
    gap: spacing.s2,
  },
  actionButton: {
    flex: 1,
    minWidth: 0,
  },
  actionIconButton: { width: 44, height: 44 },
  expandedSection: {
    padding: spacing.s4,
    borderTopWidth: 1,
    gap: spacing.s2,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.s1,
  },
  infoLabel: {
    ...typography.caption,
    flex: 1,
  },
  infoValue: {
    ...typography.caption,
    fontWeight: '700',
    flex: 1,
    textAlign: 'right',
  },
  expandedLabel: {
    ...typography.caption,
    marginTop: spacing.s2,
    marginBottom: spacing.s1,
  },
  expandedTagRow: {
    gap: spacing.s1,
  },
  tagWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s1,
  },
  tagChip: {
    borderRadius: radii.pill,
    paddingHorizontal: spacing.s3,
    paddingVertical: spacing.s1,
  },
  tagText: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
  bidPreview: {
    gap: spacing.s1,
  },
  bidRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.s1,
    borderBottomWidth: 1,
  },
  bidAmount: {
    ...typography.caption,
    fontWeight: '700',
  },
  bidTime: {
    ...typography.caption,
  },
  tipsWrap: {
    gap: spacing.s3,
  },
  emptyBox: {
    alignItems: 'center',
    gap: spacing.s4,
    paddingVertical: spacing.s5,
  },
  emptyTitle: {
    ...typography.title,
  },
  emptyBody: {
    ...typography.body,
    textAlign: 'center',
  },
  emptyHint: {
    ...typography.caption,
    textAlign: 'center',
  },
});
