import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import AppHeader from '../../src/components/AppHeader';
import BottomNav from '../../src/components/BottomNav';
import OnlineToggle from '../../src/components/OnlineToggle';
import { authApi, offersApi, type OfferRequest } from '../../src/api/endpoints';
import { ApiError } from '../../src/api/client';
import { useAuth } from '../../src/store/auth';
import { Alert } from '../../src/utils/rn';
import { colors, fonts, PACKAGE_LABELS, radius } from '../../src/theme';
import { distance, money, relativeTime, scheduledAt } from '../../src/utils/format';
import { Text, directional, tr } from '../../src/i18n';

const POLL_MS = 8000;

/** Bidding board: drivers submit price offers; only an admin accepts them. */
export default function BiddingScreen() {
  const { token, driver, activeShipment, setDriver } = useAuth();
  const [requests, setRequests] = useState<OfferRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [prices, setPrices] = useState<Record<number, string>>({});
  const [notes, setNotes] = useState<Record<number, string>>({});

  const isOnline = driver?.is_online ?? false;

  const load = useCallback(
    async (initial = false) => {
      if (!token) return;
      if (initial) setLoading(true);
      else setRefreshing(true);
      try {
        const res = await offersApi.list(token);
        setRequests(res.requests);
        setError(null);
      } catch (e) {
        if (initial) setError(e instanceof ApiError ? e.message : 'تعذر تحميل الطلبات.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token],
  );

  useEffect(() => {
    void load(true);
    const id = setInterval(() => void load(false), POLL_MS);
    return () => clearInterval(id);
  }, [load]);

  const toggleOnline = async (next: boolean) => {
    if (!token) return;
    setToggling(true);
    try {
      const res = await authApi.setAvailability(token, next);
      setDriver(res.driver);
      await load(false);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'تعذر تغيير حالة الاتصال.');
    } finally {
      setToggling(false);
    }
  };

  const submitOffer = async (item: OfferRequest) => {
    if (!token) return;
    const raw = prices[item.id] ?? String(Math.round(item.price * 0.9));
    const price = Number(raw);
    if (!Number.isFinite(price) || price < 1) {
      Alert.alert('المزايدة', 'أدخل سعراً صحيحاً.');
      return;
    }

    setBusyCode(item.tracking_code);
    setError(null);
    setNotice(null);
    try {
      const res = await offersApi.place(token, item.tracking_code, price, notes[item.id]?.trim());
      setNotice(res.message);
      await load(false);
    } catch (e) {
      const message = e instanceof ApiError ? e.message : 'تعذر إرسال المزايدة.';
      setError(message);
      Alert.alert('المزايدة', message);
    } finally {
      setBusyCode(null);
    }
  };

  const withdraw = (item: OfferRequest) => {
    if (!token || !item.my_offer) return;
    Alert.alert('سحب المزايدة', `${tr('هل تريد سحب مزايدتك على الشحنة #', 'Withdraw your bid on shipment #')}${item.tracking_code}${tr('؟', '?')}`, [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'سحب',
        style: 'destructive',
        onPress: async () => {
          try {
            const res = await offersApi.withdraw(token, item.my_offer!.id);
            setNotice(res.message);
            await load(false);
          } catch (e) {
            setError(e instanceof ApiError ? e.message : 'تعذر سحب المزايدة.');
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <AppHeader balance={driver?.balance ?? 245} profileImage={driver?.photo_url} />
      </SafeAreaView>

      <FlatList
        data={requests}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void load(false)}
            tintColor={colors.greenDark}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <View style={styles.titleRow}>
              <View>
                <Text style={styles.title}>المزايدة على الطلبات</Text>
                <Text style={styles.subtitle}>
                  قدّم سعرك؛ تُعرض المزايدات على لوحة الإدارة للاعتماد
                </Text>
              </View>
              <View style={styles.countPill}>
                <MaterialIcons name="gavel" size={16} color={colors.greenDark} />
                <Text style={styles.countText}>{requests.length}</Text>
              </View>
            </View>

            <View style={styles.onlineCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.onlineTitle}>
                  {activeShipment ? 'لديك رحلة نشطة' : isOnline ? 'متاح للمزايدة' : 'أنت غير متصل'}
                </Text>
                <Text style={styles.onlineSub}>
                  {activeShipment
                    ? 'أكمل رحلتك الحالية قبل المزايدة على طلبات جديدة'
                    : 'فعّل الاتصال لاستقبال الطلبات وإرسال عروضك'}
                </Text>
              </View>
              <OnlineToggle
                compact
                value={isOnline}
                onChange={toggleOnline}
                busy={toggling}
                disabled={!!activeShipment}
              />
            </View>

            {!!notice && (
              <View style={styles.noticeBox}>
                <MaterialIcons name="check-circle" size={16} color={colors.greenDark} />
                <Text style={styles.noticeText}>{notice}</Text>
              </View>
            )}
            {!!error && (
              <View style={styles.errorBox}>
                <MaterialIcons name="error" size={16} color={colors.rose600} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.center}>
              <ActivityIndicator color={colors.greenDark} size="large" />
            </View>
          ) : (
            <View style={styles.empty}>
              <MaterialIcons name="gavel" size={46} color={colors.slate300} />
              <Text style={styles.emptyTitle}>لا توجد طلبات للمزايدة الآن</Text>
              <Text style={styles.emptySub}>
                ستظهر الطلبات الجديدة هنا فور إضافتها، أو فعّل حالة الاتصال بالأعلى.
              </Text>
            </View>
          )
        }
        renderItem={({ item }) => (
          <BidCard
            item={item}
            busy={busyCode === item.tracking_code}
            price={prices[item.id] ?? ''}
            note={notes[item.id] ?? ''}
            onPriceChange={(v) => setPrices((p) => ({ ...p, [item.id]: v }))}
            onNoteChange={(v) => setNotes((p) => ({ ...p, [item.id]: v }))}
            onSubmit={() => void submitOffer(item)}
            onWithdraw={() => withdraw(item)}
          />
        )}
      />

      <BottomNav active="bidding" />
    </View>
  );
}

function BidCard({
  item,
  busy,
  price,
  note,
  onPriceChange,
  onNoteChange,
  onSubmit,
  onWithdraw,
}: {
  item: OfferRequest;
  busy: boolean;
  price: string;
  note: string;
  onPriceChange: (v: string) => void;
  onNoteChange: (v: string) => void;
  onSubmit: () => void;
  onWithdraw: () => void;
}) {
  const when = scheduledAt(item.scheduled_at);
  const offer = item.my_offer;
  const suggested = Math.round(item.price * 0.9);

  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <View style={styles.codeBadge}>
          <MaterialIcons name="local-shipping" size={16} color={colors.greenDark} />
          <Text style={styles.codeText}>#{item.tracking_code}</Text>
        </View>
        <Text style={styles.priceLabel}>سعر العميل</Text>
        <Text style={styles.priceValue}>{money(item.price)}</Text>
      </View>

      <View style={styles.routeBox}>
        <View style={styles.routeRow}>
          <View style={[styles.routeDot, { backgroundColor: colors.green }]} />
          <View style={{ flex: 1 }}>
            <Text style={styles.routeLabel}>الاستلام</Text>
            <Text style={styles.routeAddress} numberOfLines={2}>
              {item.pickup_address}
            </Text>
          </View>
        </View>
        <View style={styles.routeLine} />
        <View style={styles.routeRow}>
          <View style={[styles.routeDot, { backgroundColor: colors.slate700 }]} />
          <View style={{ flex: 1 }}>
            <Text style={styles.routeLabel}>التسليم</Text>
            <Text style={styles.routeAddress} numberOfLines={2}>
              {item.dropoff_address}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.metaRow}>
        <MaterialIcons name="inventory-2" size={15} color={colors.slate500} />
        <Text style={styles.metaText}>{PACKAGE_LABELS[item.package_type] ?? 'متوسط'}</Text>
        <View style={styles.metaDot} />
        {distance(item.distance_km) ? (
          <>
            <MaterialIcons name="straighten" size={15} color={colors.slate500} />
            <Text style={styles.metaText}>{distance(item.distance_km)}</Text>
          </>
        ) : null}
        <View style={styles.metaDot} />
        <Text style={styles.metaTime}>{when ?? relativeTime(item.created_at)}</Text>
      </View>

      {offer ? (
        <View style={styles.offerState}>
          <View style={styles.offerStateInfo}>
            <MaterialIcons
              name={offer.status === 'accepted' ? 'check-circle' : offer.status === 'declined' ? 'cancel' : 'hourglass-empty'}
              size={18}
              color={colors.greenDark}
            />
            <Text style={styles.offerStateText}>
              مزايدتك: {money(offer.price)} •{' '}
              {offer.status === 'accepted' ? 'معتمدة' : offer.status === 'declined' ? 'مرفوضة' : 'بانتظار اعتماد الإدارة'}
            </Text>
          </View>
          {offer.status === 'pending' && (
            <Pressable style={styles.withdrawBtn} onPress={onWithdraw}>
              <Text style={styles.withdrawText}>سحب</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <View style={styles.bidForm}>
          <View style={styles.inputRow}>
            <View style={styles.priceInputWrap}>
              <Text style={styles.inputLabel}>سعر عرضك (ج.م)</Text>
              <TextInput
                style={styles.input}
                placeholder={String(suggested)}
                placeholderTextColor={colors.textLight}
                value={price}
                onChangeText={onPriceChange}
                keyboardType="number-pad"
                textAlign="right"
              />
            </View>
            <View style={styles.noteInputWrap}>
              <Text style={styles.inputLabel}>ملاحظة (اختياري)</Text>
              <TextInput
                style={styles.input}
                placeholder="مثال: شاحنة جامبو"
                placeholderTextColor={colors.textLight}
                value={note}
                onChangeText={onNoteChange}
                textAlign="right"
              />
            </View>
          </View>
          <Pressable style={styles.submitBtn} onPress={onSubmit} disabled={busy}>
            {busy ? (
              <ActivityIndicator color={colors.white} size="small" />
            ) : (
              <>
                <MaterialIcons name="gavel" size={18} color={colors.white} />
                <Text style={styles.submitText}>إرسال المزايدة</Text>
              </>
            )}
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = directional({
  root: { flex: 1, backgroundColor: colors.bodyBg },
  safe: { backgroundColor: 'rgba(255,255,255,0.96)', borderBottomWidth: 1, borderBottomColor: colors.border },
  list: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 20, gap: 12 },
  headerBlock: { gap: 10, marginBottom: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { fontFamily: fonts.extraBold, fontSize: 19, color: colors.slate900, textAlign: 'right' },
  subtitle: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.slate500, textAlign: 'right', marginTop: 2 },
  countPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.emerald50,
    borderWidth: 1,
    borderColor: colors.emerald200,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  countText: { fontFamily: fonts.black, fontSize: 13, color: colors.greenDark },
  onlineCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
  },
  onlineTitle: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.slate900, textAlign: 'right' },
  onlineSub: { fontFamily: fonts.medium, fontSize: 11, color: colors.slate500, textAlign: 'right', marginTop: 2 },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.emerald50,
    borderWidth: 1,
    borderColor: colors.emerald200,
    borderRadius: 12,
    padding: 10,
  },
  noticeText: { flex: 1, fontFamily: fonts.bold, fontSize: 12, color: colors.greenDark, textAlign: 'right' },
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
  errorText: { flex: 1, fontFamily: fonts.bold, fontSize: 12, color: colors.rose600, textAlign: 'right' },
  center: { paddingVertical: 40, alignItems: 'center' },
  empty: { alignItems: 'center', paddingVertical: 56, gap: 8 },
  emptyTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.slate900, textAlign: 'center', marginTop: 8 },
  emptySub: { fontFamily: fonts.medium, fontSize: 12, color: colors.slate500, textAlign: 'center', lineHeight: 20 },
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: 14,
    gap: 10,
    shadowColor: '#0F172A',
    shadowOpacity: 0.03,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  cardHead: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  codeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.emerald50,
    borderWidth: 1,
    borderColor: colors.emerald200,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  codeText: { fontFamily: fonts.black, fontSize: 12, color: colors.slate900 },
  priceLabel: { flex: 1, fontFamily: fonts.medium, fontSize: 11.5, color: colors.slate500, textAlign: 'right' },
  priceValue: { fontFamily: fonts.black, fontSize: 15, color: colors.greenDark },
  routeBox: {
    backgroundColor: colors.surfaceSubtle,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 6,
  },
  routeRow: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 10 },
  routeDot: { width: 11, height: 11, borderRadius: 6, marginTop: 4 },
  routeLabel: { fontFamily: fonts.medium, fontSize: 10.5, color: colors.slate500, textAlign: 'right' },
  routeAddress: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.slate900, textAlign: 'right', lineHeight: 19 },
  routeLine: { width: 2, height: 14, backgroundColor: colors.border, alignSelf: 'flex-end', marginRight: 4 },
  metaRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  metaText: { fontFamily: fonts.semiBold, fontSize: 11.5, color: colors.slate600 },
  metaTime: { fontFamily: fonts.medium, fontSize: 11, color: colors.slate400 },
  metaDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.slate300 },
  offerState: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: colors.emerald50,
    borderWidth: 1,
    borderColor: colors.emerald200,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  offerStateInfo: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, flex: 1 },
  offerStateText: { fontFamily: fonts.bold, fontSize: 11.5, color: colors.greenDark, textAlign: 'right' },
  withdrawBtn: {
    backgroundColor: colors.rose50,
    borderWidth: 1,
    borderColor: colors.rose200,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  withdrawText: { fontFamily: fonts.bold, fontSize: 11, color: colors.rose600 },
  bidForm: { gap: 10 },
  inputRow: { flexDirection: 'row', gap: 8 },
  priceInputWrap: { width: '38%' },
  noteInputWrap: { flex: 1 },
  inputLabel: { fontFamily: fonts.semiBold, fontSize: 11, color: colors.slate600, textAlign: 'right', marginBottom: 4 },
  input: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSubtle,
    paddingHorizontal: 10,
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.slate900,
  },
  submitBtn: {
    height: 46,
    borderRadius: 12,
    backgroundColor: colors.green,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  submitText: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.white },
});
