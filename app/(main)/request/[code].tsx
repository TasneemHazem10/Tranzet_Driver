import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker, PROVIDER_GOOGLE } from '../../../src/components/AppMap';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AppButton from '../../../src/components/AppButton';
import ScreenHeader from '../../../src/components/ScreenHeader';
import StatusPill from '../../../src/components/StatusPill';
import { jobsApi, type Shipment } from '../../../src/api/endpoints';
import { ApiError } from '../../../src/api/client';
import { useAuth } from '../../../src/store/auth';
import {
  colors,
  fonts,
  radius,
  PACKAGE_LABELS,
  PAYMENT_METHODS,
  STATUS_COLOR,
  STATUS_TEXT,
} from '../../../src/theme';
import { distance, money, regionFor, scheduledAt } from '../../../src/utils/format';
import { Text, directional } from '../../../src/i18n';

/** Full job detail, shown before the driver commits to accepting. */
export default function RequestDetail() {
  const router = useRouter();
  const { code } = useLocalSearchParams<{ code: string }>();
  const { token, setActiveShipment } = useAuth();

  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enter = useRef(new Animated.Value(0)).current;

  const load = useCallback(async () => {
    if (!token || !code) return;
    try {
      const res = await jobsApi.get(token, code);
      setShipment(res.shipment);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'تعذر تحميل الطلب.');
    } finally {
      setLoading(false);
    }
  }, [token, code]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 380, useNativeDriver: true }).start();
  }, [enter]);

  const accept = async () => {
    if (!token || !shipment) return;
    setActionLoading(true);
    setError(null);

    try {
      const res = await jobsApi.accept(token, shipment.tracking_code);
      setActiveShipment(res.shipment);
      router.replace(`/trip/${shipment.tracking_code}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'تعذر قبول الطلب.');
    } finally {
      setActionLoading(false);
    }
  };

  const decline = async () => {
    if (!token || !shipment) return;
    setActionLoading(true);

    try {
      await jobsApi.decline(token, shipment.tracking_code);
      if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'تعذر رفض الطلب.');
      setActionLoading(false);
    }
  };

  const callCustomer = () => {
    const phone = shipment?.customer.phone;
    if (phone) void Linking.openURL(`tel:${phone}`);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="تفاصيل الطلب" />
        <View style={styles.center}>
          <ActivityIndicator color={colors.dark} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  if (!shipment) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="تفاصيل الطلب" />
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.border} />
          <Text style={styles.emptyText}>{error ?? 'الطلب غير موجود'}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const pickup = {
    latitude: shipment.pickup_lat ?? 30.0444,
    longitude: shipment.pickup_lng ?? 31.2357,
  };
  const dropoff = {
    latitude: shipment.dropoff_lat ?? pickup.latitude,
    longitude: shipment.dropoff_lng ?? pickup.longitude,
  };

  const region = regionFor(
    [
      ...(shipment.pickup_lat != null ? [pickup] : []),
      ...(shipment.dropoff_lat != null ? [dropoff] : []),
    ],
    { ...pickup, latitudeDelta: 0.05, longitudeDelta: 0.05 },
  );

  const km = distance(shipment.distance_km);
  const when = scheduledAt(shipment.scheduled_at);
  const isPending = shipment.status === 'pending';

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="تفاصيل الطلب"
        subtitle={`#${shipment.tracking_code}`}
        right={
          <Pressable style={styles.callBtn} onPress={callCustomer} disabled={!shipment.customer.phone}>
            <Ionicons
              name="call-outline"
              size={18}
              color={shipment.customer.phone ? colors.dark : colors.textLight}
            />
          </Pressable>
        }
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}>
        <Animated.View
          style={{
            opacity: enter,
            transform: [
              { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) },
            ],
          }}>
          <View style={styles.mapWrap}>
            <MapView
              provider={PROVIDER_GOOGLE}
              style={StyleSheet.absoluteFill}
              region={region}
              scrollEnabled={false}
              zoomEnabled={false}
              pitchEnabled={false}
              rotateEnabled={false}
              toolbarEnabled={false}>
              <Marker coordinate={pickup}>
                <View style={[styles.marker, { backgroundColor: colors.orange }]}>
                  <Ionicons name="cube" size={14} color={colors.white} />
                </View>
              </Marker>
              <Marker coordinate={dropoff}>
                <View style={[styles.marker, { backgroundColor: colors.green }]}>
                  <Ionicons name="flag" size={14} color={colors.white} />
                </View>
              </Marker>
            </MapView>

            <View style={styles.mapOverlay}>
              <StatusPill
                label={STATUS_TEXT[shipment.status] ?? shipment.status}
                color={STATUS_COLOR[shipment.status] ?? colors.dark}
              />
            </View>
          </View>

          <View style={styles.card}>
            <View style={styles.routeRow}>
              <View style={styles.rail}>
                <View style={[styles.railDot, { backgroundColor: colors.orange }]} />
                <View style={styles.railLine} />
                <View style={[styles.railDot, { backgroundColor: colors.dark }]} />
              </View>
              <View style={styles.routeTexts}>
                <View>
                  <Text style={styles.routeLabel}>نقطة الاستلام</Text>
                  <Text style={styles.routeAddress}>{shipment.pickup_address}</Text>
                </View>
                <View style={{ marginTop: 16 }}>
                  <Text style={styles.routeLabel}>نقطة التسليم</Text>
                  <Text style={styles.routeAddress}>{shipment.dropoff_address}</Text>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>تفاصيل الشحنة</Text>
            <Detail icon="cube-outline" label="حجم الشحنة" value={PACKAGE_LABELS[shipment.package_type] ?? '—'} />
            <Detail icon="cash-outline" label="طريقة الدفع" value={PAYMENT_METHODS[shipment.payment_method] ?? '—'} />
            {when && <Detail icon="time-outline" label="موعد الاستلام" value={when} />}
            {km && <Detail icon="navigate-outline" label="المسافة إليها" value={km} />}
            <Detail
              icon="person-outline"
              label="العميل"
              value={shipment.customer.name}
            />
          </View>

          {!!shipment.notes && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>ملاحظات العميل</Text>
              <Text style={styles.notes}>{shipment.notes}</Text>
            </View>
          )}

          <View style={styles.earningsCard}>
            <Text style={styles.earningsLabel}>أرباحك من هذه الرحلة</Text>
            <Text style={styles.earningsValue}>{money(shipment.earnings)}</Text>
            <Text style={styles.earningsHint}>
              الدفع نقدي عند التسليم · سعر الرحلة {money(shipment.price)}
            </Text>
          </View>

          {!!error && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color={colors.red} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}
        </Animated.View>
      </ScrollView>

      {isPending ? (
        <View style={styles.footer}>
          <Pressable
            style={[styles.declineBtn, actionLoading && { opacity: 0.5 }]}
            onPress={decline}
            disabled={actionLoading}>
            <Text style={styles.declineText}>رفض</Text>
          </Pressable>
          <View style={{ flex: 2 }}>
            <AppButton title="قبول الطلب" onPress={accept} loading={actionLoading} />
          </View>
        </View>
      ) : (
        <View style={styles.footer}>
          <AppButton
            title="الذهاب إلى الرحلة"
            onPress={() => router.replace(`/trip/${shipment.tracking_code}`)}
          />
        </View>
      )}
    </SafeAreaView>
  );
}

function Detail({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.detailRow}>
      <View style={styles.detailIcon}>
        <Ionicons name={icon} size={16} color={colors.dark} />
      </View>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const styles = directional({
  safe: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  emptyText: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    color: colors.textGray,
  },
  callBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.divider,
  },
  scroll: { paddingHorizontal: 16, paddingBottom: 24 },
  mapWrap: {
    height: 190,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.card,
    marginBottom: 14,
  },
  mapOverlay: {
    position: 'absolute',
    top: 10,
    right: 10,
  },
  marker: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.white,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  cardTitle: {
    fontFamily: fonts.bold,
    fontSize: 14.5,
    color: colors.dark,
    textAlign: 'right',
    marginBottom: 12,
  },
  routeRow: { flexDirection: 'row-reverse', gap: 12 },
  rail: { alignItems: 'center', paddingTop: 6 },
  railDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.white,
  },
  railLine: {
    width: 2,
    flex: 1,
    minHeight: 26,
    backgroundColor: colors.border,
    marginVertical: 3,
  },
  routeTexts: { flex: 1 },
  routeLabel: {
    fontFamily: fonts.medium,
    fontSize: 11,
    color: colors.textLight,
    textAlign: 'right',
  },
  routeAddress: {
    fontFamily: fonts.semiBold,
    fontSize: 13.5,
    color: colors.dark,
    textAlign: 'right',
    lineHeight: 21,
    marginTop: 2,
  },
  detailRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 7,
  },
  detailIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailLabel: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 12.5,
    color: colors.textGray,
    textAlign: 'right',
  },
  detailValue: {
    fontFamily: fonts.bold,
    fontSize: 14.5,
    color: colors.dark,
    textAlign: 'left',
    maxWidth: '55%',
  },
  notes: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textGray,
    textAlign: 'right',
    lineHeight: 22,
  },
  earningsCard: {
    backgroundColor: colors.dark,
    borderRadius: radius.xl,
    padding: 24,
    alignItems: 'center',
    marginBottom: 12,
  },
  earningsLabel: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: 'rgba(255,255,255,0.7)',
  },
  earningsValue: {
    fontFamily: fonts.black,
    fontSize: 30,
    color: colors.white,
    marginVertical: 4,
  },
  earningsHint: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.orange,
    textAlign: 'center',
  },
  errorBox: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.red + '14',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.red + '33',
    padding: 11,
  },
  errorText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 12.5,
    color: colors.red,
    textAlign: 'right',
  },
  footer: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 18,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  declineBtn: {
    flex: 1,
    height: 54,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineText: {
    fontFamily: fonts.bold,
    fontSize: 16,
    color: colors.textGray,
  },
});
