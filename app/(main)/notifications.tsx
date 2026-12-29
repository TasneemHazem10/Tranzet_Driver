import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import BottomNav from '../../src/components/BottomNav';
import ScreenHeader from '../../src/components/ScreenHeader';
import { notificationsApi, type DriverNotification } from '../../src/api/endpoints';
import { ApiError } from '../../src/api/client';
import { useAuth } from '../../src/store/auth';
import { colors, fonts, radius } from '../../src/theme';
import { relativeTime } from '../../src/utils/format';
import { Text, directional } from '../../src/i18n';

const ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  shipment: 'cube-outline',
  payment: 'wallet-outline',
  account: 'person-outline',
  rating: 'star-outline',
};

export default function Notifications() {
  const router = useRouter();
  const { token, setUnreadNotifications } = useAuth();

  const [notifications, setNotifications] = useState<DriverNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      if (!token) return;
      if (mode === 'initial') setLoading(true);
      else setRefreshing(true);

      try {
        const res = await notificationsApi.list(token);
        setNotifications(res.notifications);
        setUnreadNotifications(res.unread);
        setError(null);
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'تعذر تحميل الإشعارات.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, setUnreadNotifications],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const open = useCallback(
    async (item: DriverNotification) => {
      if (!token) return;

      if (!item.is_read) {
        setNotifications(prev =>
          prev.map(n => (n.id === item.id ? { ...n, is_read: true } : n)),
        );
        setUnreadNotifications(notifications.filter(n => !n.is_read && n.id !== item.id).length);
        await notificationsApi.markRead(token, item.id).catch(() => {});
      }

      const code = item.data?.tracking_code;
      if (item.type === 'message' && item.data?.user_id) router.push(`/chat/${item.data.user_id}`);
      else if (code) router.push(`/trip/${code}`);
    },
    [token, notifications, setUnreadNotifications, router],
  );

  const markAll = useCallback(async () => {
    if (!token) return;
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    setUnreadNotifications(0);
    await notificationsApi.markAllRead(token).catch(() => void load('refresh'));
  }, [token, setUnreadNotifications, load]);

  const unread = notifications.filter(n => !n.is_read).length;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader
        title="الإشعارات"
        back={false}
        right={
          unread > 0 ? (
            <Pressable style={styles.readAll} onPress={() => void markAll()}>
              <Text style={styles.readAllText}>قراءة الكل</Text>
            </Pressable>
          ) : null
        }
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.dark} size="large" />
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={item => String(item.id)}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void load('refresh')}
              tintColor={colors.dark}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="notifications-off-outline" size={46} color={colors.border} />
              <Text style={styles.emptyTitle}>لا توجد إشعارات</Text>
              <Text style={styles.emptyBody}>
                {error ?? 'ستصلك تنبيهات الرحلات والأرباح والتقييمات هنا.'}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <NotificationRow notification={item} onPress={() => void open(item)} />
          )}
        />
      )}

      <View style={styles.navWrap}>
        <BottomNav active="notifications" />
      </View>
    </SafeAreaView>
  );
}

function NotificationRow({
  notification,
  onPress,
}: {
  notification: DriverNotification;
  onPress: () => void;
}) {
  const icon = ICONS[notification.type] ?? 'notifications-outline';
  const accent = notification.type === 'payment' ? colors.green : colors.dark;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        !notification.is_read && styles.cardUnread,
        pressed && { opacity: 0.85 },
      ]}>
      <View style={[styles.icon, { backgroundColor: `${accent}1A` }]}>
        <Ionicons name={icon} size={19} color={accent} />
      </View>

      <View style={{ flex: 1 }}>
        <Text style={styles.title} numberOfLines={2}>
          {notification.title}
        </Text>
        {!!notification.body && (
          <Text style={styles.body} numberOfLines={3}>
            {notification.body}
          </Text>
        )}
        <Text style={styles.time}>{relativeTime(notification.created_at)}</Text>
      </View>

      {!notification.is_read && <View style={styles.unreadDot} />}
    </Pressable>
  );
}

const styles = directional({
  safe: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  readAll: {
    paddingHorizontal: 10,
    height: 38,
    justifyContent: 'center',
    borderRadius: radius.full,
    backgroundColor: colors.card,
  },
  readAllText: { fontFamily: fonts.semiBold, fontSize: 11.5, color: colors.dark },
  listContent: { paddingHorizontal: 16, paddingBottom: 16 },
  card: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    padding: 14,
    marginBottom: 8,
  },
  cardUnread: { borderColor: colors.orange + '55', backgroundColor: colors.orange + '0A' },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: fonts.bold, fontSize: 14, color: colors.dark, textAlign: 'right' },
  body: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    color: colors.textGray,
    textAlign: 'right',
    lineHeight: 20,
    marginTop: 3,
  },
  time: { fontFamily: fonts.regular, fontSize: 11, color: colors.textLight, textAlign: 'right', marginTop: 6 },
  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.orange,
    marginTop: 6,
  },
  empty: { alignItems: 'center', paddingVertical: 70, paddingHorizontal: 24 },
  emptyTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.dark, marginTop: 12 },
  emptyBody: {
    fontFamily: fonts.medium,
    fontSize: 12.5,
    color: colors.textGray,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 21,
  },
  navWrap: { paddingHorizontal: 16 },
});
