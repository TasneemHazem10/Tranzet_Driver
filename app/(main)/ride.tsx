import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import Svg, { Path } from 'react-native-svg';
import AppHeader from '../../src/components/AppHeader';
import BottomNav from '../../src/components/BottomNav';
import SignaturePad from '../../src/components/SignaturePad';
import SpeedGauge from '../../src/components/SpeedGauge';
import Symbol from '../../src/components/Symbol';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from '../../src/components/AppMap';
import { authApi, routeApi, tripsApi, type RouteResponse, type RouteStep, type Shipment } from '../../src/api/endpoints';
import { ApiError } from '../../src/api/client';
import { useAuth } from '../../src/store/auth';
import { useLocationHeartbeat } from '../../src/hooks/useLocationHeartbeat';
import { appendDataUrlFile, appendFile, type UploadFile } from '../../src/utils/uploads';
import { Alert } from '../../src/utils/rn';
import { colors, fonts, PACKAGE_LABELS, radius, VEHICLE_TYPES } from '../../src/theme';
import { haversineKm, money } from '../../src/utils/format';
import { Text, directional, tr, getLanguage } from '../../src/i18n';

const MAP_IMAGE = require('../../assets/images/design-map.png');

const POLL_MS = 10000;
const ROUTE_REFRESH_MS = 20000;
const MAX_PROOF_BYTES = 5 * 1024 * 1024;
const GAUGE_MAX_KMH = 80;

const SHIPPING_VEHICLES: Record<string, string> = {
  trike: 'تروسيكل',
  small_car: 'سيارة صغيرة',
  van: 'فان',
  truck: 'شاحنة',
};

const arInt = (n: number) => new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 0 }).format(n);
const arDecimal = (n: number) =>
  new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(n);

function arClock(date: Date): string {
  const parts = new Intl.DateTimeFormat('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(date);
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '٠٤';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '١٥';
  const dayPeriod = parts.find((p) => p.type === 'dayPeriod')?.value ?? 'م';
  return `${hour}:${minute} ${dayPeriod}`;
}

const TURNS: Record<string, [icon: string, text: string]> = {
  'sharp right': ['turn_sharp_right', 'انعطف بحدة يميناً'],
  right: ['turn_right', 'انعطف يميناً'],
  'slight right': ['turn_slight_right', 'الزم اليمين'],
  straight: ['straight', 'استمر للأمام'],
  'slight left': ['turn_slight_left', 'الزم اليسار'],
  left: ['turn_left', 'انعطف يساراً'],
  'sharp left': ['turn_sharp_left', 'انعطف بحدة يساراً'],
  uturn: ['u_turn_left', 'استدر للخلف'],
};

function describeStep(step: RouteStep | null | undefined): [icon: string, text: string] {
  if (!step) return ['straight', 'اتبع الطريق نحو وجهتك'];
  if (step.type === 'arrive') return ['location_on', 'أنت على وشك الوصول'];
  const [icon, text] = TURNS[step.modifier] ?? TURNS.straight;
  return [icon, step.road ? `${text} ${tr('نحو', 'toward')} ${step.road}` : text];
}

/** "مخازن B3، العاشر من رمضان" -> headline + the rest of the address. */
function splitAddress(address: string): [string, string] {
  const [first, ...rest] = address.split(/[,،]/);
  return [first.trim(), rest.map((part) => part.trim()).join('، ')];
}

type Coords = { latitude: number; longitude: number; speed?: number | null };

/**
 * Active ride screen matching driver_app.html: guidance banner, live map,
 * waybill, destination gate pass, consignee comms, cash settlement, and
 * delivery proof — all connected to the shared Laravel API.
 */
export default function RideScreen() {
  const router = useRouter();
  const { token, driver, activeShipment, setActiveShipment, setDriver } = useAuth();

  const [shipment, setShipment] = useState<Shipment | null>(activeShipment);
  const [coords, setCoords] = useState<Coords | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [proof, setProof] = useState<UploadFile | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [signatureOpen, setSignatureOpen] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [mapKey, setMapKey] = useState(0);
  const [route, setRoute] = useState<RouteResponse | null>(null);
  const [arrivalClock, setArrivalClock] = useState('—');
  const pagerRef = useRef<ScrollView>(null);

  useLocationHeartbeat(token, !!shipment);

  const syncShipment = useCallback(async (silent = true) => {
    if (!token) return;
    try {
      const res = await tripsApi.list(token, 'active');
      const current = res.active_shipment ?? null;
      setShipment(current);
      setActiveShipment(current);
      setError(null);
    } catch (e) {
      if (!silent) setError(e instanceof ApiError ? e.message : 'تعذر تحديث حالة الرحلة.');
    }
  }, [token, setActiveShipment]);

  useEffect(() => {
    setShipment(activeShipment);
  }, [activeShipment]);

  useEffect(() => {
    void syncShipment(false);
    const id = setInterval(() => void syncShipment(true), POLL_MS);
    return () => clearInterval(id);
  }, [syncShipment]);

  /* ---------------- live GPS ---------------- */

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;
        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (alive) {
          setCoords({
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
            speed: loc.coords.speed,
          });
        }
      } catch {
        /* GPS unavailable: keep the static guidance telemetry */
      }
    };
    void tick();
    const id = setInterval(() => void tick(), 10000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  /* ---------------- telemetry derived from real GPS ---------------- */

  // Head to the pickup point until the cargo is on board, then to the dropoff.
  const toPickup = shipment?.status === 'assigned';
  const destination = useMemo<Coords | null>(() => {
    if (!shipment) return null;
    const lat = toPickup ? shipment.pickup_lat : shipment.dropoff_lat;
    const lng = toPickup ? shipment.pickup_lng : shipment.dropoff_lng;
    return lat != null && lng != null ? { latitude: lat, longitude: lng } : null;
  }, [shipment, toPickup]);

  const coordsRef = useRef(coords);
  useEffect(() => {
    coordsRef.current = coords;
  }, [coords]);

  const hasFix = coords != null;
  useEffect(() => {
    setRoute(null);
    if (!destination || !hasFix) return;
    let alive = true;
    const load = async () => {
      const from = coordsRef.current;
      if (!from) return;
      try {
        const next = await routeApi.get(from, destination);
        if (alive) setRoute(next);
      } catch {
        /* keep the last route; the straight-line distance still shows */
      }
    };
    void load();
    const id = setInterval(() => void load(), ROUTE_REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [destination, hasFix]);

  const remainingKm =
    route?.distance_km ??
    (coords && destination ? haversineKm(coords, destination) : (shipment?.trip_km ?? null));
  const etaMinutes =
    route?.duration_min != null
      ? Math.max(1, Math.round(route.duration_min))
      : remainingKm != null
        ? Math.max(1, Math.round((remainingKm / 50) * 60))
        : null;
  const speedKmh = coords?.speed != null && coords.speed > 0 ? Math.round(coords.speed * 3.6) : 0;
  const [turnIcon, turnText] = describeStep(route?.next_step);
  const nextStepKm = route?.next_step ? route.next_step.distance_m / 1000 : remainingKm;

  useEffect(() => {
    setArrivalClock(etaMinutes == null ? '—' : arClock(new Date(Date.now() + etaMinutes * 60000)));
  }, [etaMinutes]);

  const price = shipment?.price ?? 0;
  // Already paid online or from the wallet: nothing to collect at the door.
  const amount = shipment?.payment_status === 'paid' ? 0 : price;
  const commission = price - (shipment?.earnings ?? 0);
  const commissionPct = price > 0 ? Math.round((commission / price) * 100) : 0;

  const statusText =
    shipment?.status === 'assigned'
      ? 'في الطريق لنقطة التحميل'
      : shipment?.status === 'picked_up'
        ? 'الحمولة معك • بدء التوصيل'
        : 'الحمولة على الطريق • شاحنة محملة';

  const vehicleName =
    driver?.vehicle_model || VEHICLE_TYPES[driver?.vehicle_type ?? ''] || driver?.vehicle_type;
  const vehicleLabel = vehicleName ? `${tr('شاحنتك', 'Your Truck')} (${vehicleName})` : 'شاحنتك';

  const [placeTitle, placeRest] = splitAddress(shipment?.dropoff_address ?? '');
  const customerName = shipment?.customer.name ?? '';

  /* ---------------- maps & comms ---------------- */

  const openGoogleMaps = () => {
    if (!destination) return;
    const { latitude: lat, longitude: lng } = destination;
    const url = coords
      ? `https://www.google.com/maps/dir/?api=1&origin=${coords.latitude},${coords.longitude}&destination=${lat},${lng}&travelmode=driving`
      : `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    void Linking.openURL(url);
  };

  const recenter = () => {
    setMapKey((k) => k + 1);
    pagerRef.current?.scrollTo({ y: 0, animated: true });
  };

  const callConsignee = () => {
    const phone = shipment?.customer.phone;
    if (phone) {
      void Linking.openURL(`tel:${phone}`);
      return;
    }
    Alert.alert('اتصال', 'لا يوجد رقم هاتف مسجل لهذا العميل.');
  };

  const chatConsignee = () => {
    if (shipment?.customer.id) router.push(`/chat/${shipment.customer.id}`);
  };

  const emergency = () => {
    Alert.alert('طوارئ / عطل طريق', 'اختر الإجراء المناسب:', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'اتصال بالإسعاف (١٢٣)', onPress: () => void Linking.openURL('tel:123') },
      { text: 'اتصال بالشرطة (١٢٢)', onPress: () => void Linking.openURL('tel:122') },
    ]);
  };

  /* ---------------- proof / delivery actions ---------------- */

  const pickProof = async () => {
    if (!shipment) {
      Alert.alert('إرفاق إذن الاستلام', 'لا توجد رحلة نشطة حالياً لإرفاق الإذن بها.');
      return;
    }
    Alert.alert('إرفاق إذن الاستلام', 'اختر طريقة إضافة صورة الإذن:', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'التقاط صورة', onPress: () => void captureProof('camera') },
      { text: 'رفع من المعرض', onPress: () => void captureProof('library') },
    ]);
  };

  const captureProof = async (source: 'camera' | 'library') => {
    try {
      const permission =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError('نحتاج إذن الكاميرا/المعرض لإرفاق إذن الاستلام.');
        return;
      }
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.6 })
          : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
      if (result.canceled || !result.assets[0]) return;

      const asset = result.assets[0];
      if (asset.fileSize && asset.fileSize > MAX_PROOF_BYTES) {
        setError('الصورة كبيرة جداً، الحد الأقصى ٥ ميجابايت.');
        return;
      }
      setProof({
        uri: asset.uri,
        name: asset.fileName ?? `gate-pass-${Date.now()}.jpg`,
        type: asset.mimeType ?? 'image/jpeg',
      });
      setError(null);
    } catch {
      setError('تعذر التقاط أو رفع صورة الإذن.');
    }
  };

  const advance = async () => {
    if (!token || !shipment) {
      Alert.alert('لا توجد رحلة نشطة', 'انتقل إلى الرادار والطلبات لقبول طلب شحن أولاً.', [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'الرادار والطلبات', onPress: () => router.replace('/') },
      ]);
      return;
    }

    if (shipment.status === 'in_transit') {
      setCompleteOpen(true);
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const res =
        shipment.status === 'assigned'
          ? await tripsApi.pickup(token, shipment.tracking_code)
          : await tripsApi.start(token, shipment.tracking_code);
      setShipment(res.shipment);
      setActiveShipment(res.shipment);
    } catch (e) {
      const message = e instanceof ApiError ? e.message : 'تعذر تحديث حالة الرحلة.';
      setError(message);
      Alert.alert('الرحلة', message);
    } finally {
      setBusy(false);
    }
  };

  const complete = async () => {
    if (!token || !shipment) return;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      if (proof) await appendFile(form, 'proof_photo', proof);
      if (signature) {
        await appendDataUrlFile(
          form,
          'signature_image',
          signature,
          `signature-${Date.now()}.png`,
          'image/png',
        );
      }

      const res = await tripsApi.complete(token, shipment.tracking_code, form);
      setCompleteOpen(false);
      setShipment(null);
      setActiveShipment(null);
      setProof(null);
      setSignature(null);

      const me = await authApi.me(token);
      setDriver(me.driver);

      Alert.alert(
        'تم تأكيد الوصول والتسليم',
        `${tr('أحسنت! أرباحك من الرحلة', 'Well done! You earned')} ${money(res.earnings ?? shipment.earnings)}.`,
        [{ text: 'حسناً', onPress: () => router.replace('/') }],
      );
    } catch (e) {
      const message = e instanceof ApiError ? e.message : 'تعذر إتمام التسليم.';
      setError(message);
      Alert.alert('إتمام التسليم', message);
    } finally {
      setBusy(false);
    }
  };

  const primaryCta =
    shipment?.status === 'assigned'
      ? 'تأكيد استلام الشحنة'
      : shipment?.status === 'picked_up'
        ? 'بدء التوصيل'
        : 'تأكيد الوصول لموقع التفريغ';

  const mapRegion = useMemo(() => {
    const points: Coords[] = [];
    if (coords) points.push(coords);
    if (destination) points.push(destination);
    if (shipment?.pickup_lat != null && shipment?.pickup_lng != null) {
      points.push({ latitude: shipment.pickup_lat, longitude: shipment.pickup_lng });
    }
    if (points.length === 0) {
      return { latitude: 30.0444, longitude: 31.2357, latitudeDelta: 0.15, longitudeDelta: 0.12 };
    }
    const lats = points.map((p) => p.latitude);
    const lngs = points.map((p) => p.longitude);
    return {
      latitude: (Math.min(...lats) + Math.max(...lats)) / 2,
      longitude: (Math.min(...lngs) + Math.max(...lngs)) / 2,
      latitudeDelta: Math.max((Math.max(...lats) - Math.min(...lats)) * 2.2, 0.04),
      longitudeDelta: Math.max((Math.max(...lngs) - Math.min(...lngs)) * 2.2, 0.04),
    };
  }, [coords, destination, shipment]);

  const showNativeMap = Platform.OS !== 'web' && !!shipment;

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <AppHeader
          balance={driver?.balance}
          profileImage={driver?.photo_url}
        />
      </SafeAreaView>

      {!shipment ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Symbol name="navigation" size={34} color={colors.greenDark} />
          </View>
          <Text style={styles.emptyTitle}>لا توجد رحلة نشطة</Text>
          <Text style={styles.emptySub}>اقبل طلباً من الرادار لتظهر تفاصيل الرحلة هنا.</Text>
          {!!error && <Text style={styles.errorText}>{error}</Text>}
          <Pressable style={[styles.primaryBtn, styles.emptyBtn]} onPress={() => router.replace('/')}>
            <Symbol name="radar" size={24} color={colors.white} />
            <Text style={styles.primaryText}>الرادار والطلبات</Text>
          </Pressable>
        </View>
      ) : (
      <ScrollView
        ref={pagerRef}
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        {/* 1. Guidance banner (inDrive light telemetry) */}
        <View style={styles.guidanceWrap}>
          <View style={styles.guidanceCard}>
            <View style={styles.guidanceTop}>
              <View style={styles.maneuverIconBox}>
                <Symbol
                  name={route?.next_step ? turnIcon : 'turn_sharp_right'}
                  size={30}
                  color={colors.white}
                  style={route?.next_step ? undefined : styles.maneuverIcon}
                />
              </View>
              <View style={styles.guidanceText}>
                <View style={styles.guidanceTitleRow}>
                  <Text style={styles.maneuverDistance}>{nextStepKm == null ? '—' : arDecimal(nextStepKm)} كم</Text>
                  <View style={styles.maneuverBadge}>
                    <Text style={styles.maneuverBadgeText}>المناورة القادمة</Text>
                  </View>
                </View>
                <Text style={styles.maneuverInstruction} numberOfLines={1}>
                  {turnText}
                </Text>
              </View>

              <View style={styles.gauge}>
                <SpeedGauge value={arInt(speedKmh)} percent={(speedKmh / GAUGE_MAX_KMH) * 100} />
                <Text style={styles.gaugeLabel} numberOfLines={1}>كم/س (محدد)</Text>
              </View>
            </View>

            <View style={styles.etaStrip}>
              <View style={styles.etaItem}>
                <Symbol name="timer" size={18} color={colors.green700} />
                <Text style={styles.etaBold}>{etaMinutes == null ? '—' : arInt(etaMinutes)} دقيقة</Text>
              </View>
              <View style={styles.etaDot} />
              <View style={styles.etaItem}>
                <Symbol name="distance" size={18} color={colors.slate400} />
                <Text style={styles.etaRegular}>{remainingKm == null ? '—' : arDecimal(remainingKm)} كم متبقية</Text>
              </View>
              <View style={styles.etaDot} />
              <View style={styles.etaItem}>
                <Symbol name="schedule" size={18} color="#0284C7" />
                <Text style={styles.etaBold}>وصول {arrivalClock}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* 2. Map navigation area */}
        <View style={styles.mapArea} key={mapKey}>
          {showNativeMap ? (
            <MapView
              provider={PROVIDER_GOOGLE}
              style={StyleSheet.absoluteFill}
              region={mapRegion}
              showsUserLocation
              showsMyLocationButton={false}
              toolbarEnabled={false}
              scrollEnabled={false}
              zoomEnabled={false}>
              {shipment?.pickup_lat != null && shipment?.pickup_lng != null && (
                <Marker
                  coordinate={{
                    latitude: shipment.pickup_lat,
                    longitude: shipment.pickup_lng,
                  }}>
                  <View style={styles.mapMarker}>
                    <Symbol name="inventory_2" size={16} color={colors.white} />
                  </View>
                </Marker>
              )}
              {destination && (
                <Marker coordinate={destination}>
                  <View style={[styles.mapMarker, { backgroundColor: colors.greenDark }]}>
                    <Symbol name="warehouse" size={16} color={colors.white} />
                  </View>
                </Marker>
              )}
              {coords && destination && (
                <Polyline
                  coordinates={route?.polyline ?? [coords, destination]}
                  strokeColor={colors.green700}
                  strokeWidth={5}
                />
              )}
            </MapView>
          ) : (
            <Image source={MAP_IMAGE} style={StyleSheet.absoluteFill} resizeMode="cover" />
          )}

          <View style={styles.mapOverlay} pointerEvents="box-none">
            <View style={styles.mapTopRow}>
              <View style={styles.mapPill}>
                <View style={styles.livePing}>
                  <View style={styles.livePingInner} />
                </View>
                <Text style={styles.mapPillText}>تتبع GPS حي ومباشر</Text>
              </View>
              <View style={styles.mapPill}>
                <Text style={styles.mapPillMuted} numberOfLines={1}>{route?.next_step?.road || placeTitle}</Text>
              </View>
            </View>

            <View style={styles.truckPin}>
              <View style={styles.truckPinLabel}>
                <Symbol name="local_shipping" size={18} color={colors.white} />
                <Text style={styles.truckPinText} numberOfLines={1}>
                  {vehicleLabel}
                </Text>
              </View>
              <View style={styles.truckPinArrow} />
            </View>

            <View style={styles.mapBottomRow}>
              <Pressable style={styles.recenterFab} onPress={recenter}>
                <Symbol name="my_location" size={20} color={colors.green700} />
              </Pressable>
              <Pressable style={styles.mapsFab} onPress={openGoogleMaps}>
                <GoogleG />
                <Text style={styles.mapsFabText}>خرائط Google</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* 3. White bottom sheet */}
        <View style={styles.sheet}>
          <View style={styles.dragHandle} />

          <View style={styles.statusRow}>
            <View style={styles.statusBadge}>
              <View style={styles.statusDotOuter}>
                <View style={styles.statusDotInner} />
              </View>
              <Text style={styles.statusBadgeText} numberOfLines={1}>
                {statusText}
              </Text>
            </View>
            <View style={styles.otpBadge}>
              <Symbol name="lock" size={18} color={colors.slate500} />
              <View style={styles.otpTexts}>
                <Text style={styles.otpLabel}>رمز التسليم</Text>
                <Text style={styles.otpCode}>{shipment.delivery_code ?? '—'}</Text>
              </View>
            </View>
          </View>

          {/* Waybill & cargo manifest */}
          <View style={styles.infoCard}>
            <View style={styles.infoCardHead}>
              <View style={styles.waybillRow}>
                <Text style={styles.waybillCode}>
                  #{shipment.tracking_code}
                </Text>
                <Text style={styles.waybillSub}>بوليصة شحن رقمية</Text>
              </View>
              <View style={styles.insuredBadge}>
                <Symbol name="verified" size={15} color={colors.green700} />
                <Text style={styles.insuredText}>{shipment.payment_status === 'paid' ? 'مدفوع مسبقاً' : 'الدفع عند التسليم'}</Text>
              </View>
            </View>
            <View style={styles.cargoRow}>
              <View style={styles.cargoIconBox}>
                <Symbol name="inventory_2" size={22} color={colors.slate700} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cargoTitle} numberOfLines={2}>
                  {shipment.notes || getLanguage() === 'en' ? `${tr(PACKAGE_LABELS[shipment.package_type] ?? 'متوسطة')} Shipment` : `شحنة ${PACKAGE_LABELS[shipment.package_type] ?? 'متوسطة'}`}
                </Text>
                <View style={styles.cargoMetaRow}>
                  <Text style={styles.cargoMeta}>
                    {shipment.weight_kg
                      ? `${tr('الوزن الصافي:', 'Net weight:')} ${arInt(shipment.weight_kg)} ${tr('كجم', 'kg')}`
                      : `${tr('الحجم:', 'Size:')} ${tr(PACKAGE_LABELS[shipment.package_type] ?? 'متوسطة')}`}
                  </Text>
                  <View style={styles.metaDot} />
                  <Text style={styles.cargoMeta}>
                    {SHIPPING_VEHICLES[shipment.vehicle_type ?? ''] ?? customerName}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Delivery destination */}
          <View style={styles.infoCard}>
            <View style={styles.cargoRow}>
              <View style={styles.warehouseIconBox}>
                <Symbol name="warehouse" size={22} color={colors.green700} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardEyebrow}>موقع التفريغ والتسليم</Text>
                <Text style={styles.cardMainText} numberOfLines={2}>
                  {placeTitle}
                </Text>
                <Text style={styles.cardSubText} numberOfLines={2}>
                  {placeRest || shipment.dropoff_address}
                </Text>
              </View>
            </View>
            <View style={styles.gatePassRow}>
              <View style={styles.gatePassLeft}>
                <Symbol name="badge" size={18} color={colors.green700} />
                <Text style={styles.gatePassText} numberOfLines={1}>
                  نقطة الاستلام: {shipment.pickup_address}
                </Text>
              </View>
              <View style={styles.gatePassBadge}>
                <Text style={styles.gatePassBadgeText}>{toPickup ? 'بانتظار التحميل' : 'تم التحميل'}</Text>
              </View>
            </View>
          </View>

          {/* Consignee */}
          <View style={styles.consigneeCard}>
            <View style={styles.consigneeInfo}>
              <View style={[styles.consigneeAvatar, styles.avatarInitial]}>
                <Text style={styles.avatarInitialText}>{customerName.trim().charAt(0)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardEyebrow}>صاحب الطلب</Text>
                <Text style={styles.consigneeName} numberOfLines={1}>
                  {customerName}
                </Text>
                <Text style={styles.cardSubText} numberOfLines={1}>
                  {shipment.customer.phone ?? 'لا يوجد رقم هاتف'}
                </Text>
              </View>
            </View>
            <View style={styles.consigneeActions}>
              <Pressable style={styles.roundBtn} onPress={callConsignee}>
                <Symbol name="phone" size={19} color={colors.slate700} />
              </Pressable>
              <Pressable style={[styles.roundBtn, styles.chatBtn]} onPress={chatConsignee}>
                <Symbol name="chat" size={19} color={colors.white} />
              </Pressable>
            </View>
          </View>

          {/* Cash collection & commission */}
          <View style={styles.infoCard}>
            <View style={styles.settlementRow}>
              <View style={styles.settlementTitle}>
                <Symbol name="payments" size={22} color={colors.green700} />
                <Text style={styles.settlementLabel}>المبلغ المطلوب تحصيله كاش</Text>
              </View>
              <View style={styles.settlementAmount}>
                <Text style={styles.settlementValue}>{arInt(amount)}</Text>
                <Text style={styles.settlementCurrency}>ج.م</Text>
              </View>
            </View>
            <View style={styles.commissionRow}>
              <View style={styles.commissionLeft}>
                <Text style={styles.commissionText}>عمولة ترانزيت المستحقة ({arInt(commissionPct)}٪)</Text>
                <Symbol name="info" size={15} color={colors.slate400} />
              </View>
              <Text style={styles.commissionValue}>{arInt(commission)} ج.م (تُضاف للمديونية)</Text>
            </View>
          </View>

          {!!error && (
            <View style={styles.errorBox}>
              <Symbol name="error" size={16} color={colors.rose600} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* Primary & secondary controls */}
          <View style={styles.controls}>
            <Pressable style={styles.primaryBtn} onPress={advance} disabled={busy}>
              {busy ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <>
                  <Symbol name="task_alt" size={26} color={colors.white} />
                  <Text style={styles.primaryText}>{primaryCta}</Text>
                </>
              )}
            </Pressable>
            <View style={styles.secondaryRow}>
              <Pressable style={styles.secondaryBtn} onPress={pickProof}>
                <Symbol name="photo_camera" size={19} color={colors.slate700} />
                <Text style={styles.secondaryText}>
                  {proof ? 'إذن الاستلام مرفق ✓' : 'إرفاق إذن الاستلام'}
                </Text>
              </Pressable>
              <Pressable style={styles.emergencyBtn} onPress={emergency}>
                <Symbol name="emergency_home" size={19} color={colors.rose600} />
                <Text style={styles.emergencyText}>طوارئ / عطل طريق</Text>
              </Pressable>
            </View>
          </View>

          {proof && (
            <View style={styles.proofAttached}>
              <Image source={{ uri: proof.uri }} style={styles.proofThumb} />
              <View style={{ flex: 1 }}>
                <Text style={styles.proofTitle}>إذن الاستلام جاهز للإرسال</Text>
                <Text style={styles.proofSub}>سيُرفق عند تأكيد الوصول لموقع التفريغ</Text>
              </View>
              <Pressable onPress={() => setProof(null)} hitSlop={6}>
                <Symbol name="close" size={18} color={colors.rose600} />
              </Pressable>
            </View>
          )}
        </View>
      </ScrollView>
      )}

      <BottomNav active="ride" />

      {/* Completion confirmation */}
      <Modal visible={completeOpen} transparent animationType="fade" onRequestClose={() => setCompleteOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalIcon}>
              <Symbol name="task_alt" size={28} color={colors.greenDark} />
            </View>
            <Text style={styles.modalTitle}>تأكيد الوصول والتسليم</Text>
            <Text style={styles.modalSub}>
              تأكد من استلام المبلغ نقداً ({arInt(amount)} ج.م) من مسؤول الاستلام قبل إتمام الرحلة.
            </Text>
            <View style={styles.modalActions}>
              <Pressable style={styles.modalProofBtn} onPress={pickProof}>
                <Symbol name="photo_camera" size={18} color={colors.greenDark} />
                <Text style={styles.modalProofText}>{proof ? 'تغيير إذن الاستلام' : 'إرفاق إذن الاستلام'}</Text>
              </Pressable>
              <Pressable style={styles.modalProofBtn} onPress={() => setSignatureOpen(true)}>
                <Symbol name="draw" size={18} color={colors.greenDark} />
                <Text style={styles.modalProofText}>{signature ? 'توقيع المستلم ✓' : 'توقيع المستلم'}</Text>
              </Pressable>
            </View>
            <View style={styles.modalButtons}>
              <Pressable
                style={styles.modalCancel}
                onPress={() => setCompleteOpen(false)}
                disabled={busy}>
                <Text style={styles.modalCancelText}>رجوع</Text>
              </Pressable>
              <Pressable style={styles.modalConfirm} onPress={complete} disabled={busy}>
                {busy ? (
                  <ActivityIndicator color={colors.white} size="small" />
                ) : (
                  <Text style={styles.modalConfirmText}>تأكيد التسليم</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <SignaturePad
        visible={signatureOpen}
        onClose={() => setSignatureOpen(false)}
        onSigned={(data: string) => {
          setSignature(data);
          setSignatureOpen(false);
        }}
      />
    </View>
  );
}

/** The four-colour Google mark, same paths as the design's SVG. */
function GoogleG() {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24">
      <Path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <Path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <Path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
      <Path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
    </Svg>
  );
}

const styles = directional({
  root: { flex: 1, backgroundColor: colors.bodyBg },
  safe: { backgroundColor: 'rgba(255,255,255,0.96)', borderBottomWidth: 1, borderBottomColor: colors.border },
  content: { backgroundColor: colors.background, paddingBottom: 12 },
  guidanceWrap: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 8 },
  guidanceCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 14,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  guidanceTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  maneuverIconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.green,
    shadowOpacity: 0.3,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  maneuverIcon: { transform: [{ rotate: '45deg' }] },
  guidanceText: { flex: 1, minWidth: 0 },
  guidanceTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  maneuverDistance: { fontFamily: fonts.black, fontSize: 20, lineHeight: 28, color: colors.slate900 },
  maneuverBadge: {
    backgroundColor: colors.emerald50,
    borderWidth: 1,
    borderColor: colors.emerald200,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  maneuverBadgeText: { fontFamily: fonts.bold, fontSize: 10.5, lineHeight: 15, color: colors.green700 },
  maneuverInstruction: {
    fontFamily: fonts.semiBold,
    fontSize: 12, lineHeight: 17,
    color: colors.slate700,
    marginTop: 3,
  },
  gauge: {
    width: 72,
    paddingVertical: 4,
    paddingHorizontal: 4,
    borderRadius: 12,
    backgroundColor: colors.slate100,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    alignItems: 'center',
  },
  gaugeLabel: { letterSpacing: -0.2, fontFamily: fonts.bold, fontSize: 9.5, lineHeight: 13, color: colors.slate500, marginTop: 2, textAlign: 'center' },
  etaStrip: {
    backgroundColor: colors.slate100,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  etaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  etaBold: { fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.slate900 },
  etaRegular: { fontFamily: fonts.semiBold, fontSize: 11.5, lineHeight: 16, color: colors.slate700 },
  etaDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.slate300 },
  mapArea: { width: '100%', height: 320, backgroundColor: '#E2E8F0', overflow: 'hidden' },
  mapMarker: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.greenDark,
    borderWidth: 2,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapOverlay: { ...StyleSheet.absoluteFill, padding: 12, justifyContent: 'space-between' },
  mapTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  mapPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.8)',
    shadowColor: '#0F172A',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  mapPillText: { fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.slate900 },
  mapPillMuted: { maxWidth: 160, fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.slate700 },
  livePing: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(34,197,94,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  livePingInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.green },
  truckPin: { alignSelf: 'center', alignItems: 'center' },
  truckPinLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.green700,
    borderWidth: 1,
    borderColor: colors.emerald200,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    shadowColor: '#0F172A',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
    maxWidth: 260,
  },
  truckPinText: { fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.white },
  truckPinArrow: {
    width: 12,
    height: 12,
    backgroundColor: colors.green700,
    marginTop: -6,
    transform: [{ rotate: '45deg' }],
  },
  mapBottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  mapsFab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.9)',
    shadowColor: '#0F172A',
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  mapsFabText: { fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.slate900 },
  recenterFab: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -20,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: -8 },
    elevation: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 14,
  },
  dragHandle: {
    width: 48,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.slate300,
    alignSelf: 'center',
  },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.emerald50,
    borderWidth: 1,
    borderColor: 'rgba(187,247,208,0.75)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flex: 1,
  },
  statusDotOuter: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(34,197,94,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusDotInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.green700 },
  statusBadgeText: { fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: '#166534' },
  otpBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.slate100,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  otpTexts: { alignItems: 'flex-end' },
  otpLabel: { fontFamily: fonts.bold, fontSize: 9, lineHeight: 13, color: colors.slate400 },
  otpCode: { fontFamily: fonts.black, fontSize: 17, lineHeight: 24, color: colors.green700, letterSpacing: 2 },
  infoCard: {
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.85)',
    borderRadius: 16,
    padding: 14,
    gap: 10,
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  infoCardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  waybillRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  waybillCode: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    fontFamily: fonts.black,
    fontSize: 11.5, lineHeight: 16,
    color: colors.slate900,
  },
  waybillSub: { fontFamily: fonts.medium, fontSize: 11.5, lineHeight: 16, color: colors.slate500 },
  insuredBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.emerald50,
    borderWidth: 1,
    borderColor: colors.emerald100,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  insuredText: { fontFamily: fonts.bold, fontSize: 10.5, lineHeight: 15, color: colors.green700 },
  cargoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  cargoIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  warehouseIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(220,252,231,0.7)',
    borderWidth: 1,
    borderColor: 'rgba(187,247,208,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cargoTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.slate900, lineHeight: 22 },
  cargoMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 4, flexWrap: 'wrap' },
  cargoMeta: { fontFamily: fonts.semiBold, fontSize: 11.5, lineHeight: 16, color: colors.slate500 },
  metaDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.slate300 },
  cardEyebrow: { fontFamily: fonts.semiBold, fontSize: 11, lineHeight: 16, color: colors.slate500 },
  cardMainText: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 21, color: colors.slate900, marginTop: 2 },
  cardSubText: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.slate600, marginTop: 2, lineHeight: 18 },
  gatePassRow: {
    backgroundColor: colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  gatePassLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  gatePassText: { fontFamily: fonts.semiBold, fontSize: 11.5, lineHeight: 16, color: colors.slate700 },
  gatePassBadge: {
    backgroundColor: colors.emerald50,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  gatePassBadgeText: { fontFamily: fonts.bold, fontSize: 10.5, lineHeight: 15, color: colors.green700 },
  consigneeCard: {
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.85)',
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  consigneeInfo: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 },
  consigneeAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
  },
  consigneeName: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 21, color: colors.slate900, marginTop: 1 },
  consigneeActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  roundBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatBtn: { backgroundColor: '#F59E0B', borderColor: '#F59E0B' },
  settlementRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  settlementTitle: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  settlementLabel: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 17, color: colors.slate900 },
  settlementAmount: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  settlementValue: { fontFamily: fonts.black, fontSize: 24, lineHeight: 34, color: colors.green700 },
  settlementCurrency: { fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.slate700 },
  commissionRow: {
    backgroundColor: colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  commissionLeft: { flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1 },
  commissionText: { fontFamily: fonts.medium, fontSize: 11.5, lineHeight: 16, color: colors.slate600 },
  commissionValue: { fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.rose600 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.rose50,
    borderWidth: 1,
    borderColor: colors.rose200,
    borderRadius: 12,
    padding: 10,
  },
  errorText: { flex: 1, fontFamily: fonts.medium, fontSize: 12, lineHeight: 17, color: colors.rose600 },
  controls: { gap: 10, paddingTop: 2 },
  primaryBtn: {
    width: '100%',
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.green,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: colors.green,
    shadowOpacity: 0.25,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
  },
  primaryText: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 24, color: colors.white },
  secondaryRow: { flexDirection: 'row', gap: 10 },
  secondaryBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.slate300,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryText: { fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.slate700, textAlign: 'center' },
  emergencyBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.rose50,
    borderWidth: 1,
    borderColor: colors.rose200,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emergencyText: { fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.rose700, textAlign: 'center' },
  proofAttached: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.emerald50,
    borderWidth: 1,
    borderColor: colors.emerald200,
    borderRadius: 12,
    padding: 8,
  },
  proofThumb: { width: 46, height: 46, borderRadius: 8 },
  proofTitle: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 17, color: colors.greenDark },
  proofSub: { fontFamily: fonts.medium, fontSize: 10.5, lineHeight: 15, color: colors.green700, marginTop: 2 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  modalIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.emerald50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: { fontFamily: fonts.extraBold, fontSize: 17, lineHeight: 24, color: colors.slate900, textAlign: 'center' },
  modalSub: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.slate600, textAlign: 'center', lineHeight: 20 },
  modalActions: { flexDirection: 'row', gap: 8, width: '100%' },
  modalProofBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.emerald200,
    backgroundColor: colors.emerald50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  modalProofText: { fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 16, color: colors.greenDark },
  modalButtons: { flexDirection: 'row', gap: 8, width: '100%', marginTop: 4 },
  modalCancel: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: colors.slate100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 18, color: colors.slate700 },
  modalConfirm: {
    flex: 1.4,
    height: 46,
    borderRadius: 12,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmText: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 18, color: colors.white },
  avatarInitial: { backgroundColor: colors.emerald100, alignItems: 'center', justifyContent: 'center' },
  avatarInitialText: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 26, color: colors.greenDark },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32, backgroundColor: colors.background },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.emerald100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontFamily: fonts.extraBold, fontSize: 18, lineHeight: 26, color: colors.slate900 },
  emptySub: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.slate500, textAlign: 'center' },
  emptyBtn: { marginTop: 8 },
});
