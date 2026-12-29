import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import BottomNav from '../../src/components/BottomNav';
import StatusPill from '../../src/components/StatusPill';
import ScreenHeader from '../../src/components/ScreenHeader';
import { tripsApi, type Shipment, type TripStatus } from '../../src/api/endpoints';
import { ApiError } from '../../src/api/client';
import { useAuth } from '../../src/store/auth';
import { colors, fonts, radius, STATUS_COLOR, STATUS_TEXT } from '../../src/theme';
import { money, relativeTime } from '../../src/utils/format';
import { Text, directional } from '../../src/i18n';

type Filter = 'all' | 'active' | 'delivered' | 'canceled';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'الكل' },
  { key: 'active', label: 'الجارية' },
  { key: 'delivered', label: 'المكتملة' },
  { key: 'canceled', label: 'الملغاة' },
];

const ACTIVE_STATUSES: TripStatus[] = ['assigned', 'picked_up', 'in_transit'];

export default function Trips() {
  const router = useRouter();
  const { token, activeShipment, setActiveShipment } = useAuth();

  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      if (!token) return;
      if (mode === 'initial') setLoading(true);
      else setRefreshing(true);

      try {
        const res = await tripsApi.list(token);
        setShipments(res.shipments);
        setActiveShipment(res.active_shipment);
        setError(null);
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'تعذر تحميل الرحلات.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, setActiveShipment],
  );

  useEffect(() => {
    void load();
  }, [load, activeShipment?.status]);

  const visible = useMemo(() => {
    if (filter === 'all') return shipments;
    if (filter === 'active') return shipments.filter(s => ACTIVE_STATUSES.includes(s.status));
    if (filter === 'delivered') return shipments.filter(s => s.status === 'delivered');
    return shipments.filter(s => s.status === 'canceled');
  }, [shipments, filter]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title="رحلاتي" back={false} />

      <View style={styles.filterRow}>
        {FILTERS.map(item => {
          const isActive = item.key === filter;
          return (
            <Pressable
              key={item.key}
              onPress={() => setFilter(item.key)}
              style={[styles.chip, isActive && styles.chipActive]}>
              <Text style={[styles.chipText, isActive && styles.chipTextActive]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.dark} size="large" />
        </View>
      ) : (
        <FlatList
          data={visible}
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
              <Ionicons name="cube-outline" size={48} color={colors.border} />
              <Text style={styles.emptyTitle}>لا توجد رحلات</Text>
              <Text style={styles.emptyBody}>
                {error ?? 'ستظهر هنا كل الرحلات التي تقبلتها أو أكملتها.'}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <TripCard
              shipment={item}
              onPress={() => {
                if (item.status === 'pending') router.push(`/request/${item.tracking_code}`);
                else if (item.status === 'canceled') return;
                else router.push(`/trip/${item.tracking_code}`);
              }}
            />
          )}
        />
      )}

      <View style={styles.navWrap}>
        <BottomNav active="trips" />
      </View>
    </SafeAreaView>
  );
}

function TripCard({ shipment, onPress }: { shipment: Shipment; onPress: () => void }) {
  const isActive = ACTIVE_STATUSES.includes(shipment.status);

  return (
    <Pressable
      onPress={onPress}
      disabled={shipment.status === 'canceled'}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
      <View style={styles.cardTop}>
        <StatusPill
          label={STATUS_TEXT[shipment.status] ?? shipment.status}
          color={STATUS_COLOR[shipment.status] ?? colors.dark}
          small
        />
        <Text style={styles.code}>#{shipment.tracking_code}</Text>
      </View>

      <View style={styles.routeRow}>
        <Ionicons name="cube-outline" size={15} color={colors.orange} />
        <Text style={styles.address} numberOfLines={1}>
          {shipment.pickup_address}
        </Text>
      </View>
      <View style={styles.routeRow}>
        <Ionicons name="flag-outline" size={15} color={colors.green} />
        <Text style={styles.address} numberOfLines={1}>
          {shipment.dropoff_address}
        </Text>
      </View>

      <View style={styles.cardBottom}>
        <Text style={styles.time}>{relativeTime(shipment.created_at)}</Text>
        {isActive ? (
          <View style={styles.openRow}>
            <Text style={styles.openText}>متابعة</Text>
            <Ionicons name="chevron-back" size={14} color={colors.dark} />
          </View>
        ) : (
          <Text
            style={[
              styles.earnings,
              shipment.status === 'delivered' ? styles.earningsGreen : styles.earningsMuted,
            ]}>
            {shipment.status === 'delivered' ? `+ ${money(shipment.earnings)}` : '—'}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = directional({
  safe: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  filterRow: {
    flexDirection: 'row-reverse',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.full,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  chipActive: { backgroundColor: colors.dark, borderColor: colors.dark },
  chipText: { fontFamily: fonts.semiBold, fontSize: 12.5, color: colors.textGray },
  chipTextActive: { color: colors.white },
  listContent: { paddingHorizontal: 16, paddingBottom: 16 },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.divider,
    gap: 8,
  },
  cardTop: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  code: { fontFamily: fonts.bold, fontSize: 13, color: colors.textGray },
  routeRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  address: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.dark,
    textAlign: 'right',
  },
  cardBottom: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  time: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.textLight },
  openRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 2 },
  openText: { fontFamily: fonts.bold, fontSize: 13, color: colors.dark },
  earnings: { fontFamily: fonts.extraBold, fontSize: 15 },
  earningsGreen: { color: colors.green },
  earningsMuted: { color: colors.textLight },
  empty: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 24 },
  emptyTitle: {
    fontFamily: fonts.bold,
    fontSize: 16,
    color: colors.dark,
    marginTop: 12,
  },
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
