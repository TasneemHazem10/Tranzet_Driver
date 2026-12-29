import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, FlatList, Pressable, RefreshControl, View, Vibration } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { MaterialIcons } from '@expo/vector-icons';
import AppHeader from '../../src/components/AppHeader';
import BottomNav from '../../src/components/BottomNav';
import OnlineToggle from '../../src/components/OnlineToggle';
import RequestCard from '../../src/components/RequestCard';
import StatusPill from '../../src/components/StatusPill';
import { authApi, earningsApi, jobsApi, type EarningsSummary } from '../../src/api/endpoints';
import { ApiError } from '../../src/api/client';
import { useAuth } from '../../src/store/auth';
import { useJobBoard } from '../../src/hooks/useJobBoard';
import { useLocationHeartbeat } from '../../src/hooks/useLocationHeartbeat';
import { colors, fonts, radius, STATUS_COLOR, STATUS_TEXT } from '../../src/theme';
import { money } from '../../src/utils/format';
import { Text, directional, tr } from '../../src/i18n';

/** Radar & requests tab — light emerald palette from driver_app.html. */
export default function Home() {
  const router = useRouter();
  const { driver, token, activeShipment, setDriver, setActiveShipment } = useAuth();

  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [togglingOnline, setTogglingOnline] = useState(false);
  const [summary, setSummary] = useState<EarningsSummary | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const isOnline = driver?.is_online ?? false;

  const board = useJobBoard(token, isOnline && !activeShipment);
  useLocationHeartbeat(token, isOnline);

  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;
        await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      } catch {}
    })();
  }, []);

  const loadSummary = useCallback(async () => {
    if (!token) return;
    try {
      setSummary(await earningsApi.summary(token));
    } catch {}
  }, [token]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary, activeShipment?.status]);

  /* ---------------- ring on a brand new request ---------------- */

  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (board.freshIds.length === 0) return;
    Vibration.vibrate([0, 220, 120, 220]);
    pulse.setValue(0);
    Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 260, useNativeDriver: false }),
      Animated.timing(pulse, { toValue: 0, duration: 420, useNativeDriver: false }),
      Animated.timing(pulse, { toValue: 1, duration: 260, useNativeDriver: false }),
      Animated.timing(pulse, { toValue: 0, duration: 420, useNativeDriver: false }),
    ]).start();
  }, [board.freshIds, pulse]);

  const headerFlash = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: ['#F0FDF4', '#DCFCE7'],
  });

  /* ---------------- actions ---------------- */

  const goOnline = useCallback(
    async (next: boolean) => {
      if (!token) return;
      setTogglingOnline(true);
      setActionError(null);
      try {
        const res = await authApi.setAvailability(token, next);
        setDriver(res.driver);
      } catch (e) {
        setActionError(e instanceof ApiError ? e.message : 'تعذر تغيير حالة الاتصال.');
      } finally {
        setTogglingOnline(false);
      }
    },
    [token, setDriver],
  );

  const accept = useCallback(
    async (code: string) => {
      if (!token) return;
      setBusyCode(code);
      setActionError(null);
      try {
        const res = await jobsApi.accept(token, code);
        setActiveShipment(res.shipment);
        board.removeLocal(code);
        const me = await authApi.me(token);
        setDriver(me.driver);
        router.replace('/ride');
      } catch (e) {
        setActionError(e instanceof ApiError ? e.message : 'تعذر قبول الطلب.');
        board.removeLocal(code);
      } finally {
        setBusyCode(null);
      }
    },
    [token, setActiveShipment, setDriver, board, router],
  );

  const decline = useCallback(
    async (code: string) => {
      if (!token) return;
      board.removeLocal(code);
      try {
        await jobsApi.decline(token, code);
      } catch {
        await board.refresh();
      }
    },
    [token, board],
  );

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <AppHeader
          balance={driver?.balance ?? summary?.balance ?? 245}
          profileImage={driver?.photo_url}
        />
      </SafeAreaView>

      <Animated.View style={[styles.radarBanner, { backgroundColor: headerFlash }]}>
        <View style={styles.radarTitleRow}>
          <View style={styles.radarIconBox}>
            <MaterialIcons name="radar" size={26} color={colors.greenDark} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.radarTitle}>الرادار والطلبات</Text>
            <Text style={styles.radarSub}>
              {activeShipment
                ? 'لديك رحلة نشطة، تابع تفاصيلها من تبويب الرحلة'
                : isOnline
                  ? `${board.requests.length} ${tr('طلب متاح قريب منك', 'requests available near you')}`
                  : 'فعّل الاتصال لاستقبال الطلبات'}
            </Text>
          </View>
          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>{isOnline ? 'مباشر' : 'متوقف'}</Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <Stat icon="payments" label="أرباح اليوم" value={money(summary?.today ?? 0)} />
          <View style={styles.statDivider} />
          <Stat icon="task-alt" label="رحلاتك" value={String(summary?.total_trips ?? driver?.total_trips ?? 0)} />
          <View style={styles.statDivider} />
          <Stat icon="star" label="تقييمك" value={(summary?.rating_avg ?? driver?.rating_avg ?? 5).toFixed(1)} />
        </View>

        <View style={styles.onlineCard}>
          <Text style={styles.onlineLabel}>حالة الاستقبال</Text>
          <OnlineToggle
            value={isOnline}
            onChange={goOnline}
            busy={togglingOnline}
            disabled={!!activeShipment}
          />
        </View>
      </Animated.View>

      {!!actionError && (
        <Pressable style={styles.actionError} onPress={() => setActionError(null)}>
          <MaterialIcons name="error" size={16} color={colors.rose600} />
          <Text style={styles.actionErrorText}>{actionError}</Text>
        </Pressable>
      )}

      <FlatList
        data={activeShipment ? [] : board.requests}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={() => void board.refresh()}
            tintColor={colors.greenDark}
          />
        }
        ListHeaderComponent={
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              {activeShipment ? 'رحلتك الحالية' : 'الطلبات المتاحة'}
            </Text>
            {!activeShipment && !board.loading && (
              <Pressable style={styles.refreshBtn} onPress={() => void board.refresh()}>
                <MaterialIcons name="refresh" size={17} color={colors.greenDark} />
              </Pressable>
            )}
          </View>
        }
        ListEmptyComponent={
          activeShipment ? (
            <ActiveTripPanel
              shipment={activeShipment}
              onOpen={() => router.replace('/ride')}
            />
          ) : board.loading ? (
            <View style={styles.center}>
              <ActivityIndicator color={colors.greenDark} />
            </View>
          ) : (
            <EmptyState
              icon={isOnline ? 'hourglass-empty' : 'power-settings-new'}
              title={isOnline ? 'لا توجد طلبات الآن' : 'أنت غير متصل'}
              body={
                isOnline
                  ? 'سيظهر هنا كل طلب شحن جديد في منطقتك خلال ثوانٍ من إنشائه.'
                  : 'فعّل حالة الاتصال بالأعلى لكي تصلك طلبات الشحن القريبة منك فوراً.'
              }
            />
          )
        }
        renderItem={({ item }) => (
          <RequestCard
            shipment={item}
            isNew={board.freshIds.includes(item.id)}
            busy={busyCode === item.tracking_code}
            onAccept={() => void accept(item.tracking_code)}
            onDecline={() => void decline(item.tracking_code)}
            onPress={() => router.push(`/request/${item.tracking_code}`)}
          />
        )}
      />

      <BottomNav active="radar" />
    </View>
  );
}

function Stat({ icon, label, value }: { icon: keyof typeof MaterialIcons.glyphMap; label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <MaterialIcons name={icon} size={17} color={colors.greenDark} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function EmptyState({ icon, title, body }: { icon: keyof typeof MaterialIcons.glyphMap; title: string; body: string }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <MaterialIcons name={icon} size={34} color={colors.slate400} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
    </View>
  );
}

function ActiveTripPanel({
  shipment,
  onOpen,
}: {
  shipment: {
    tracking_code: string;
    status: string;
    pickup_address: string;
    dropoff_address: string;
    customer: { name: string };
    earnings: number;
  };
  onOpen: () => void;
}) {
  return (
    <View style={styles.activePanel}>
      <View style={styles.activeHeader}>
        <Text style={styles.activeTitle}>رحلتك الحالية</Text>
        <StatusPill
          label={STATUS_TEXT[shipment.status] ?? shipment.status}
          color={STATUS_COLOR[shipment.status] ?? colors.greenDark}
          small
        />
      </View>
      <View style={styles.activeCodeRow}>
        <Text style={styles.activeCode}>#{shipment.tracking_code}</Text>
        <Text style={styles.activeEarnings}>{money(shipment.earnings)}</Text>
      </View>
      <View style={styles.activeRow}>
        <MaterialIcons name="inventory-2" size={16} color={colors.greenDark} />
        <Text style={styles.activeAddress} numberOfLines={2}>
          {shipment.pickup_address}
        </Text>
      </View>
      <View style={styles.activeRow}>
        <MaterialIcons name="warehouse" size={16} color={colors.slate500} />
        <Text style={styles.activeAddress} numberOfLines={2}>
          {shipment.dropoff_address}
        </Text>
      </View>
      <View style={styles.activeRow}>
        <MaterialIcons name="person" size={16} color={colors.slate500} />
        <Text style={styles.activeAddress} numberOfLines={1}>
          {shipment.customer.name}
        </Text>
      </View>
      <Pressable style={styles.activeCta} onPress={onOpen}>
        <MaterialIcons name="navigation" size={18} color={colors.white} />
        <Text style={styles.activeCtaText}>فتح الرحلة النشطة</Text>
      </Pressable>
    </View>
  );
}

const styles = directional({
  root: { flex: 1, backgroundColor: colors.background },
  safe: { backgroundColor: 'rgba(255,255,255,0.96)', borderBottomWidth: 1, borderBottomColor: colors.border },
  radarBanner: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.emerald200,
    gap: 12,
  },
  radarTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  radarIconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.emerald200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarTitle: { fontFamily: fonts.extraBold, fontSize: 17, color: colors.slate900, textAlign: 'right' },
  radarSub: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.slate600, textAlign: 'right', marginTop: 2 },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.emerald200,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.green },
  liveText: { fontFamily: fonts.bold, fontSize: 11, color: colors.greenDark },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: 10,
  },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontFamily: fonts.extraBold, fontSize: 14.5, color: colors.slate900 },
  statLabel: { fontFamily: fonts.medium, fontSize: 10.5, color: colors.slate500 },
  statDivider: { width: 1, height: 28, backgroundColor: colors.border },
  onlineCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  onlineLabel: { fontFamily: fonts.bold, fontSize: 13, color: colors.slate900 },
  actionError: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.rose50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.rose200,
    padding: 10,
    marginHorizontal: 14,
    marginTop: 10,
  },
  actionErrorText: { flex: 1, fontFamily: fonts.medium, fontSize: 12, color: colors.rose600, textAlign: 'right' },
  list: { paddingHorizontal: 14, paddingTop: 14, paddingBottom: 18 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: { fontFamily: fonts.extraBold, fontSize: 16, color: colors.slate900 },
  refreshBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { paddingVertical: 40, alignItems: 'center' },
  empty: { alignItems: 'center', paddingVertical: 48, gap: 8, paddingHorizontal: 24 },
  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.slate900, textAlign: 'center', marginTop: 8 },
  emptyBody: { fontFamily: fonts.medium, fontSize: 12, color: colors.slate500, textAlign: 'center', lineHeight: 20 },
  activePanel: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  activeHeader: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' },
  activeTitle: { fontFamily: fonts.extraBold, fontSize: 16, color: colors.slate900 },
  activeCodeRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' },
  activeCode: { fontFamily: fonts.bold, fontSize: 14, color: colors.slate500 },
  activeEarnings: { fontFamily: fonts.black, fontSize: 22, color: colors.greenDark },
  activeRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  activeAddress: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.slate900,
    textAlign: 'right',
    lineHeight: 20,
  },
  activeCta: {
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.brand,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  activeCtaText: { fontFamily: fonts.bold, fontSize: 14, color: colors.white },
});
