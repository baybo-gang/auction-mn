import React, { useRef, useState } from 'react';
import { Alert, Modal, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import AppShell from '../../components/AppShell';
import SectionCard from '../../components/SectionCard';
import { AppButton, DismissibleBackdrop, IconButton, PressableSurface } from '../../components/ui';
import { radii, spacing, typography } from '../../constants/theme';
import { useAuctionApp } from '../../context/AuctionContext';
import { useUi } from '../../context/UiContext';
import { navigateToLogin } from '../../utils/authPrompt';
import { formatRelativeTime } from '../../utils/format';

export default function NotificationsScreen({ navigation }) {
  const { colors, language, t } = useUi();
  const {
    currentUser,
    getNotificationsForUser,
    markNotificationRead,
    markNotificationUnread,
    deleteNotification,
  } = useAuctionApp();

  const [menuId, setMenuId] = useState(null);
  const [menuPos, setMenuPos] = useState({ x: 0, y: 0 });
  const dotRefs = useRef({});
  const title = language === 'mn' ? 'Мэдэгдэл' : 'Notifications';

  if (!currentUser) {
    return (
      <AppShell title={title} subtitle={t('auth.loginRequiredTabBody')}>
        <SectionCard>
          <AppButton
            label={t('auth.goToLogin')}
            size="lg"
            fullWidth
            onPress={() => navigateToLogin(navigation)}
            style={styles.loginButton}
          />
        </SectionCard>
      </AppShell>
    );
  }

  const notifications = getNotificationsForUser(currentUser.id);

  const openMenu = id => {
    const ref = dotRefs.current[id];
    if (ref) {
      ref.measure((_fx, _fy, _w, _h, px, py) => {
        setMenuPos({ x: px, y: py });
        setMenuId(id);
      });
    }
  };

  const closeMenu = () => setMenuId(null);
  const activeNotification = notifications.find(notification => notification.id === menuId);

  return (
    <AppShell
      title={title}
      subtitle={language === 'mn' ? 'Шинэ мэдэгдэл, системийн мэдээлэл, төлөвийн шинэчлэлүүд.' : 'Status changes, system notices, and new updates.'}
    >
      {notifications.length === 0 ? (
        <SectionCard>
          <View style={styles.empty}>
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>{t('activity.noNotifications')}</Text>
          </View>
        </SectionCard>
      ) : (
        <View style={styles.list}>
          {notifications.map(notification => {
            const isUnread = !notification.read;
            return (
              <PressableSurface
                key={notification.id}
                onPress={() => {
                  if (isUnread) markNotificationRead(notification.id);
                }}
                accessibilityLabel={`${notification.title}, ${notification.message}`}
                style={[
                  styles.item,
                  {
                    backgroundColor: isUnread ? colors.primarySoft : colors.surface,
                    borderColor: isUnread ? colors.primary : colors.stroke,
                  },
                ]}
              >
                <View style={styles.itemInner}>
                  <View style={[styles.dot, { backgroundColor: isUnread ? colors.primary : colors.surfaceAlt }]} />
                  <View style={styles.textBlock}>
                    <Text style={[styles.itemTitle, { color: colors.text }]}>{notification.title}</Text>
                    <Text style={[styles.itemMessage, { color: isUnread ? colors.text : colors.textMuted }]}>{notification.message}</Text>
                    <Text style={[styles.itemTime, { color: colors.textMuted }]}>{formatRelativeTime(notification.createdAt)}</Text>
                  </View>
                  <View ref={ref => { dotRefs.current[notification.id] = ref; }} collapsable={false}>
                    <IconButton
                      accessibilityLabel={language === 'mn' ? 'Мэдэгдлийн үйлдлүүд' : 'Notification actions'}
                      icon="more-horizontal"
                      variant="outline"
                      onPress={event => {
                        event?.stopPropagation?.();
                        openMenu(notification.id);
                      }}
                      style={styles.menuButton}
                    />
                  </View>
                </View>
              </PressableSurface>
            );
          })}
        </View>
      )}

      <Modal
        visible={menuId !== null}
        transparent
        animationType="none"
        onRequestClose={closeMenu}
      >
        <DismissibleBackdrop
          onPress={closeMenu}
          accessibilityLabel={language === 'mn' ? 'Үйлдлийн цэс хаах' : 'Close actions menu'}
          style={styles.overlay}
        >
              <View
                style={[
                  styles.menu,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.stroke,
                    top: menuPos.y + 24,
                    right: 20,
                  },
                ]}
              >
                {activeNotification ? (
                  <>
                    <AppButton
                      label={activeNotification.read
                        ? language === 'mn' ? 'Уншаагүй болгох' : 'Mark as unread'
                        : language === 'mn' ? 'Уншсан болгох' : 'Mark as read'}
                      icon={activeNotification.read ? 'eye-off' : 'eye'}
                      variant="ghost"
                      size="md"
                      fullWidth
                      onPress={() => {
                        if (activeNotification.read) {
                          markNotificationUnread(menuId);
                        } else {
                          markNotificationRead(menuId);
                        }
                        closeMenu();
                      }}
                    />
                    <View style={[styles.menuDivider, { backgroundColor: colors.stroke }]} />
                    <AppButton
                      label={language === 'mn' ? 'Устгах' : 'Delete'}
                      icon="trash-2"
                      variant="dangerOutline"
                      size="md"
                      fullWidth
                      onPress={() => {
                        Alert.alert(
                          language === 'mn' ? 'Мэдэгдэл устгах уу?' : 'Delete notification?',
                          language === 'mn' ? 'Энэ үйлдлийг буцаах боломжгүй.' : 'This action cannot be undone.',
                          [
                            { text: language === 'mn' ? 'Болих' : 'Cancel', style: 'cancel' },
                            {
                              text: language === 'mn' ? 'Устгах' : 'Delete',
                              style: 'destructive',
                              onPress: () => deleteNotification(menuId),
                            },
                          ],
                        );
                        closeMenu();
                      }}
                    />
                  </>
                ) : null}
              </View>
        </DismissibleBackdrop>
      </Modal>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.s3,
  },
  item: {
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.s4,
  },
  itemInner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.s3,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: radii.sm,
    marginTop: spacing.s1,
    flexShrink: 0,
  },
  textBlock: {
    flex: 1,
    gap: spacing.s1,
  },
  itemTitle: {
    ...typography.bodyStrong,
  },
  itemMessage: {
    ...typography.body,
  },
  itemTime: {
    ...typography.caption,
  },
  menuButton: { width: 44, height: 44 },
  empty: {
    paddingHorizontal: spacing.s5,
    paddingTop: spacing.s5,
    alignItems: 'center',
  },
  emptyText: {
    ...typography.body,
  },
  loginButton: { width: '100%', maxWidth: 320 },
  overlay: {
    flex: 1,
  },
  menu: {
    position: 'absolute',
    borderRadius: radii.lg,
    borderWidth: 1,
    minWidth: 190,
    overflow: 'hidden',
  },
  menuDivider: {
    height: 1,
  },
});
