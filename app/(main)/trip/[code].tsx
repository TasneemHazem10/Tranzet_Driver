import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Image, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker, PROVIDER_GOOGLE } from '../../../src/components/AppMap';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import AppButton from '../../../src/components/AppButton';
import ScreenHeader from '../../../src/components/ScreenHeader';
import StatusPill from '../../../src/components/StatusPill';
import TripTimeline from '../../../src/components/TripTimeline';
import SignaturePad from '../../../src/components/SignaturePad';
import { authApi, tripsApi, type Shipment, type TripStatus } from '../../../src/api/endpoints';
import { ApiError } from '../../../src/api/client';
import { useAuth } from '../../../src/store/auth';
import { appendDataUrlFile, appendFile } from '../../../src/utils/uploads';
import {
  colors,
  fonts,
  radius,
  PACKAGE_LABELS,
  PAYMENT_METHODS,
  STATUS_COLOR,
  STATUS_TEXT,
} from '../../../src/theme';
import { money, regionFor, scheduledAt } from '../../../src/utils/format';
import { Text, directional } from '../../../src/i18n';

const TRIP_POLL_MS = 10000;
const MAX_PROOF_BYTES = 5 * 1024 * 1024;

type Step = {
  key: TripStatus;
  title: string;
  subtitle: string;
  cta: string;
  icon: keyof typeof Ionicons.glyphMap;
  /** Status the trip must be in for this button to be the live action. */
  from: TripStatus[];
};

const STEPS: Step[] = [
  {
    key: 'picked_up',
    title: 'استلام الشحنة',
    subtitle: 'وصلت لنقطة الاستلام واستلمت الشحنة من العميل',
    cta: 'تأكيد استلام الشحنة',
    icon: 'cube-outline',
    from: ['assigned'],
  },
  {
    key: 'in_transit',
    title: 'بدء التوصيل',
    subtitle: 'الشحنة معك الآن، ابدأ التوجه لنقطة التسليم',
    cta: 'بدء التوصيل',
    icon: 'navigate-outline',
    from: ['picked_up'],
  },
];

export default function TripScreen() {
  const router = useRouter();
  const { code } = useLocalSearchParams<{ code: string }>();
  const { token, setActiveShipment, setDriver } = useAuth();

  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [proof, setProof] = useState<{ uri: string; type: string; name: string } | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [signatureOpen, setSignatureOpen] = useState(false);
  const [completionEarnings, setCompletionEarnings] = useState<number | null>(null);

  const enter = useRef(new Animated.Value(0)).current;

  const load = useCallback(
    async (silent = false) => {
      if (!token || !code) return;
      if (!silent) setLoading(true);

      try {
        const res = await tripsApi.get(token, code);
        setShipment(res.shipment);
        setError(null);
        return res.shipment;
      } catch (e) {
        if (!silent) setError(e instanceof ApiError ? e.message : 'تعذر تحميل الرحلة.');
        return null;
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [token, code],
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 380, useNativeDriver: true }).start();
  }, [enter]);

  // Keep the timeline fresh while the driver has the screen open. Silent so a
  // transient network blip does not replace a working screen with an error.
  useEffect(() => {
    const id = setInterval(() => void load(true), TRIP_POLL_MS);
    return () => clearInterval(id);
  }, [load]);

  const advance = async (step: Step) => {
    if (!token || !shipment) return;
    setActionLoading(true);
    setError(null);

    try {
      const res =
        step.key === 'picked_up'
          ? await tripsApi.pickup(token, shipment.tracking_code)
          : await tripsApi.start(token, shipment.tracking_code);

      setShipment(res.shipment);
      setActiveShipment(res.shipment);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'تعذر تحديث حالة الرحلة.');
    } finally {
      setActionLoading(false);
    }
  };

  const pickProof = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setError('نحتاج إذن الكاميرا لالتقاط إثبات التسليم.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.6,
      allowsEditing: false,
    });

    if (result.canceled || !result.assets[0]) return;

    const asset = result.assets[0];

    if (asset.fileSize && asset.fileSize > MAX_PROOF_BYTES) {
      setError('الصورة كبيرة جداً، الحد الأقصى ٥ ميجابايت.');
      return;
    }

    setProof({
      uri: asset.uri,
      type: asset.mimeType ?? 'image/jpeg',
      name: asset.fileName ?? `proof-${Date.now()}.jpg`,
    });
  };

  const complete = async () => {
    if (!token || !shipment) return;
    setActionLoading(true);
    setError(null);

    try {
      const form = new FormData();

      if (proof) {
        await appendFile(form, 'proof_photo', proof);
      }

      if (signature) {
        // react-native-signature-canvas hands back a base64 data url; the
        // backend stores it via the same signature_image slot the customer
        // app uses, so both sides end up with identical evidence.
        await appendDataUrlFile(
          form,
          'signature_image',
          signature,
          `signature-${Date.now()}.png`,
          'image/png',
        );
      }

      const res = await tripsApi.complete(
        token,
        shipment.tracking_code,
        form,
      );

      setShipment(res.shipment);
      setActiveShipment(null);
      setCompletionEarnings(res.earnings ?? 0);

      const me = await authApi.me(token);
      setDriver(me.driver);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'تعذر إتمام التسليم.');
    } finally {
      setActionLoading(false);
    }
  };

  const callCustomer = () => {
    if (shipment?.customer.phone) void Linking.openURL(`tel:${shipment.customer.phone}`);
  };

  const openMaps = (lat: number | null, lng: number | null, label: string) => {
    if (lat == null || lng == null) return;
    void Linking.openURL(
      `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`,
    );
    void label;
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="الرحلة" />
        <View style={styles.center}>
          <ActivityIndicator color={colors.dark} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  if (!shipment) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="الرحلة" />
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.border} />
          <Text style={styles.emptyText}>{error ?? 'الرحلة غير موجودة'}</Text>
          <AppButton title="العودة للرئيسية" onPress={() => router.replace('/')} style={{ marginTop: 16 }} />
        </View>
      </SafeAreaView>
    );
  }

  /* ---------------- delivered: success state ---------------- */

  if (shipment.status === 'delivered') {
    return (
      <SuccessState
        shipment={shipment}
        earnings={completionEarnings}
        onHome={() => router.replace('/')}
      />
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

  const currentStep = STEPS.find(s => s.from.includes(shipment.status));
  const canDeliver = ['assigned', 'picked_up', 'in_transit'].includes(shipment.status);
  const when = scheduledAt(shipment.scheduled_at);

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title={STATUS_TEXT[shipment.status] ?? 'الرحلة'}
        subtitle={`#${shipment.tracking_code}`}
        right={
          <Pressable
            style={styles.callBtn}
            onPress={callCustomer}
            disabled={!shipment.customer.phone}>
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
          <View style={styles.statusRow}>
            <StatusPill
              label={STATUS_TEXT[shipment.status] ?? shipment.status}
              color={STATUS_COLOR[shipment.status] ?? colors.dark}
            />
            <Text style={styles.price}>{money(shipment.price)}</Text>
          </View>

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
          </View>

          <View style={styles.card}>
            <StopRow
              color={colors.orange}
              label="نقطة الاستلام"
              address={shipment.pickup_address}
              onNavigate={() => openMaps(shipment.pickup_lat, shipment.pickup_lng, 'pickup')}
            />
            <View style={styles.stopDivider} />
            <StopRow
              color={colors.green}
              label="نقطة التسليم"
              address={shipment.dropoff_address}
              onNavigate={() => openMaps(shipment.dropoff_lat, shipment.dropoff_lng, 'dropoff')}
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>بيانات العميل</Text>
            <View style={styles.customerRow}>
              <View style={styles.customerAvatar}>
                <Text style={styles.customerInitial}>
                  {shipment.customer.name.trim().charAt(0) || '?'}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.customerName}>{shipment.customer.name}</Text>
                <Text style={styles.customerPhone}>{shipment.customer.phone ?? '—'}</Text>
              </View>
              <Pressable style={styles.chatBtn} onPress={() => router.push(`/chat/${shipment.customer.id}`)}>
                <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.dark} />
              </Pressable>
              <Pressable style={styles.chatBtn} onPress={callCustomer}>
                <Ionicons name="call-outline" size={18} color={colors.dark} />
              </Pressable>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>تفاصيل الشحنة</Text>
            <Detail icon="cube-outline" label="الحجم" value={PACKAGE_LABELS[shipment.package_type] ?? '—'} />
            <Detail icon="cash-outline" label="الدفع" value={PAYMENT_METHODS[shipment.payment_method] ?? '—'} />
            {when && <Detail icon="time-outline" label="الموعد" value={when} />}
            <Detail icon="wallet-outline" label="أرباحك" value={money(shipment.earnings)} />
          </View>

          {!!shipment.notes && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>ملاحظات</Text>
              <Text style={styles.notes}>{shipment.notes}</Text>
            </View>
          )}

          {currentStep && (
            <View style={styles.stepCard}>
              <View style={styles.stepHeader}>
                <View style={styles.stepIcon}>
                  <Ionicons name={currentStep.icon} size={22} color={colors.white} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.stepTitle}>{currentStep.title}</Text>
                  <Text style={styles.stepSubtitle}>{currentStep.subtitle}</Text>
                </View>
              </View>

              <AppButton
                title={currentStep.cta}
                onPress={() => advance(currentStep)}
                loading={actionLoading}
                style={{ marginTop: 12 }}
              />
            </View>
          )}

          {canDeliver && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>إثبات التسليم</Text>
              <Text style={styles.helperText}>
                صوّر الشحنة عند التسليم واطلب توقيع العميل. البيانات الاختيارية
                لكنها تحمي من النزاعات.
              </Text>

              <Pressable style={styles.dropBox} onPress={pickProof}>
                {proof ? (
                  <Image source={{ uri: proof.uri }} style={[StyleSheet.absoluteFill, styles.preview]} />
                ) : (
                  <>
                    <Ionicons name="camera-outline" size={34} color={colors.textLight} />
                    <Text style={styles.dropText}>اضغط لتصوير الشحنة المُسلَّمة</Text>
                  </>
                )}
                {proof && (
                  <View style={styles.checkBadge}>
                    <Ionicons name="checkmark" size={16} color="#fff" />
                  </View>
                )}
              </Pressable>

              <Text style={styles.proofSection}>الحصول على توقيع</Text>
              <Pressable style={styles.dropBox} onPress={() => setSignatureOpen(true)}>
                {signature ? (
                  <>
                    <Image source={{ uri: signature }} style={styles.sigPreview} resizeMode="contain" />
                    <View style={styles.checkBadge}>
                      <Ionicons name="checkmark" size={16} color="#fff" />
                    </View>
                  </>
                ) : (
                  <>
                    <Ionicons name="create-outline" size={34} color={colors.textLight} />
                    <Text style={styles.dropText}>اضغط للحصول على توقيع المستلم</Text>
                  </>
                )}
              </Pressable>
            </View>
          )}

          {!!error && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color={colors.red} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {canDeliver && (
            <AppButton
              title="إتمام التسليم"
              variant="success"
              onPress={complete}
              loading={actionLoading}
              style={{ marginBottom: 12 }}
            />
          )}

          <View style={styles.card}>
            <Text style={styles.cardTitle}>سجل الرحلة</Text>
            <TripTimeline statuses={shipment.statuses} />
          </View>
        </Animated.View>
      </ScrollView>

      <SignaturePad
        visible={signatureOpen}
        onClose={() => setSignatureOpen(false)}
        onSigned={(data: string) => {
          setSignature(data);
          setSignatureOpen(false);
        }}
      />
    </SafeAreaView>
  );
}

/* ------------------------------------------------------------------ */

function StopRow({
  color,
  label,
  address,
  onNavigate,
}: {
  color: string;
  label: string;
  address: string;
  onNavigate: () => void;
}) {
  return (
    <View style={styles.stopRow}>
      <View style={[styles.stopDot, { backgroundColor: color }]} />
      <View style={{ flex: 1 }}>
        <Text style={styles.stopLabel}>{label}</Text>
        <Text style={styles.stopAddress}>{address}</Text>
      </View>
      <Pressable style={styles.navigateBtn} onPress={onNavigate}>
        <Ionicons name="navigate" size={16} color={colors.white} />
        <Text style={styles.navigateText}>التوجيه</Text>
      </Pressable>
    </View>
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

function SuccessState({
  shipment,
  earnings,
  onHome,
}: {
  shipment: Shipment;
  earnings: number | null;
  onHome: () => void;
}) {
  const scale = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 8, bounciness: 12 }),
      Animated.timing(fade, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();
  }, [scale, fade]);

  return (
    <LinearGradient colors={['#E9F4EA', '#FFFFFF']} locations={[0, 0.5]} style={{ flex: 1 }}>
      <SafeAreaView style={styles.successSafe}>
        <View style={styles.successWrap}>
          <Animated.View style={[styles.checkOuter, { transform: [{ scale }] }]}>
            <View style={styles.checkInner}>
              <Ionicons name="checkmark" size={54} color={colors.white} />
            </View>
          </Animated.View>

          <Animated.View style={{ opacity: fade, alignItems: 'center', width: '100%' }}>
            <Text style={styles.successTitle}>تم تسليم الشحنة</Text>
            <Text style={styles.successSub}>#{shipment.tracking_code}</Text>

            <View style={styles.successEarnings}>
              <Text style={styles.successEarningsLabel}>أرباحك من الرحلة</Text>
              <Text style={styles.successEarningsValue}>{money(earnings ?? shipment.earnings)}</Text>
              <Text style={styles.successHint}>الدفع نقدي من العميل</Text>
            </View>

            <AppButton title="العودة للرئيسية" onPress={onHome} style={{ marginTop: 8, width: '100%' }} />
          </Animated.View>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = directional({
  safe: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 32 },
  emptyText: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.textGray, textAlign: 'center' },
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
  scroll: { paddingHorizontal: 16, paddingBottom: 28 },
  statusRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  price: { fontFamily: fonts.extraBold, fontSize: 16, color: colors.dark },
  mapWrap: {
    height: 170,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.card,
    marginBottom: 14,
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
    marginBottom: 10,
  },
  stopRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  stopDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: colors.white },
  stopLabel: { fontFamily: fonts.medium, fontSize: 11, color: colors.textLight, textAlign: 'right' },
  stopAddress: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.dark,
    textAlign: 'right',
    lineHeight: 20,
    marginTop: 1,
  },
  stopDivider: {
    height: 1,
    backgroundColor: colors.divider,
    marginVertical: 12,
    marginRight: 22,
  },
  navigateBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.dark,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  navigateText: { fontFamily: fonts.semiBold, fontSize: 11.5, color: colors.white },
  customerRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  customerAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerInitial: { fontFamily: fonts.extraBold, fontSize: 17, color: colors.dark },
  customerName: { fontFamily: fonts.bold, fontSize: 14, color: colors.dark, textAlign: 'right' },
  customerPhone: { fontFamily: fonts.medium, fontSize: 12, color: colors.textGray, textAlign: 'right' },
  chatBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.divider,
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
  detailLabel: { flex: 1, fontFamily: fonts.medium, fontSize: 12.5, color: colors.textGray, textAlign: 'right' },
  detailValue: { fontFamily: fonts.bold, fontSize: 14.5, color: colors.dark, textAlign: 'left', maxWidth: '55%' },
  notes: { fontFamily: fonts.regular, fontSize: 13, color: colors.textGray, textAlign: 'right', lineHeight: 22 },
  stepCard: {
    backgroundColor: colors.dark,
    borderRadius: radius.lg,
    padding: 16,
    marginBottom: 12,
  },
  stepHeader: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
  stepIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepTitle: { fontFamily: fonts.extraBold, fontSize: 16, color: colors.white, textAlign: 'right' },
  stepSubtitle: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'right',
    lineHeight: 19,
    marginTop: 2,
  },
  helperText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textGray,
    textAlign: 'right',
    lineHeight: 20,
    marginBottom: 12,
  },
  proofSection: {
    fontFamily: fonts.bold,
    fontSize: 15,
    color: colors.dark,
    marginTop: 18,
    marginBottom: 10,
    textAlign: 'right',
  },
  dropBox: {
    height: 150,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    overflow: 'hidden',
  },
  dropText: { fontFamily: fonts.medium, fontSize: 13, color: colors.textLight },
  preview: { borderRadius: radius.lg - 2 },
  checkBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sigPreview: { width: '100%', height: 130 },
  errorBox: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.red + '14',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.red + '33',
    padding: 11,
    marginBottom: 12,
  },
  errorText: { flex: 1, fontFamily: fonts.medium, fontSize: 12.5, color: colors.red, textAlign: 'right' },
  successSafe: { flex: 1, paddingHorizontal: 24 },
  successWrap: { flex: 1, alignItems: 'center', paddingTop: 34 },
  checkOuter: {
    width: 108,
    height: 108,
    borderRadius: 54,
    backgroundColor: '#DFF2E0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkInner: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: { fontFamily: fonts.extraBold, fontSize: 23, color: colors.dark, marginTop: 16 },
  successSub: { fontFamily: fonts.medium, fontSize: 14, color: colors.textGray, marginTop: 4 },
  successEarnings: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: 18,
    alignItems: 'center',
    width: '100%',
    marginTop: 26,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  successEarningsLabel: { fontFamily: fonts.medium, fontSize: 13, color: colors.textGray },
  successEarningsValue: {
    fontFamily: fonts.black,
    fontSize: 32,
    color: colors.green,
    marginVertical: 6,
  },
  successHint: { fontFamily: fonts.medium, fontSize: 12, color: colors.textLight },
});
