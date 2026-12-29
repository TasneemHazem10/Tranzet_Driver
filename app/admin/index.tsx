import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Modal, Pressable, RefreshControl, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import {
  adminApi,
  type Admin,
  type AdminDashboardResponse,
  type AdminOffer,
  type Driver,
} from '../../src/api/endpoints';
import { ApiError } from '../../src/api/client';
import { useAuth } from '../../src/store/auth';
import { Alert } from '../../src/utils/rn';
import { colors, fonts, radius, VEHICLE_TYPES } from '../../src/theme';
import { money, relativeTime } from '../../src/utils/format';
import { Text, directional } from '../../src/i18n';

type Tab = 'drivers' | 'admins' | 'offers' | 'approved' | 'settings';

type DocItem = { label: string; url: string | null };

export default function AdminDashboard() {
  const router = useRouter();
  const { token, admin, setAdmin, signOut } = useAuth();

  const [data, setData] = useState<AdminDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<Tab>('drivers');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [viewingDoc, setViewingDoc] = useState<DocItem | null>(null);
  const [rejectTarget, setRejectTarget] = useState<{
    kind: 'driver' | 'admin';
    id: number;
    name: string;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const load = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      if (!token) return;
      if (mode === 'initial') setLoading(true);
      else setRefreshing(true);
      try {
        const res = await adminApi.dashboard(token);
        setData(res);
        setAdmin(res.admin);
        setError(null);
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'تعذر تحميل لوحة الإدارة.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, setAdmin],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const runAction = async (key: string, fn: () => Promise<string>) => {
    setBusyKey(key);
    setError(null);
    setNotice(null);
    try {
      const message = await fn();
      setNotice(message);
      await load('refresh');
    } catch (e) {
      const message = e instanceof ApiError ? e.message : 'تعذر تنفيذ الإجراء.';
      setError(message);
      Alert.alert('لوحة الإدارة', message);
    } finally {
      setBusyKey(null);
    }
  };

  const approveDriver = (driver: Driver) =>
    runAction(`driver-${driver.id}`, async () => {
      const res = await adminApi.approveDriver(token!, driver.id);
      return res.message;
    });

  const approveAdmin = (item: Admin) =>
    runAction(`admin-${item.id}`, async () => {
      const res = await adminApi.approveAdmin(token!, item.id);
      return res.message;
    });

  const acceptOffer = (offer: AdminOffer) =>
    runAction(`offer-${offer.id}`, async () => {
      const res = await adminApi.acceptOffer(token!, offer.id);
      return res.message;
    });

  const rejectOffer = (offer: AdminOffer) =>
    runAction(`offer-${offer.id}`, async () => {
      const res = await adminApi.rejectOffer(token!, offer.id);
      return res.message;
    });

  const confirmReject = () => {
    if (!rejectTarget || !token) return;
    const target = rejectTarget;
    const reason = rejectReason.trim() || undefined;
    setRejectTarget(null);
    setRejectReason('');

    void runAction(`reject-${target.kind}-${target.id}`, async () => {
      const res =
        target.kind === 'driver'
          ? await adminApi.rejectDriver(token, target.id, reason)
          : await adminApi.rejectAdmin(token, target.id, reason);
      return res.message;
    });
  };

  const logout = async () => {
    Alert.alert('تسجيل الخروج', 'هل تريد تسجيل الخروج من لوحة الإدارة؟', [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'خروج',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          router.replace('/login');
        },
      },
    ]);
  };

  const canApproveAdmins = data?.admin?.can_approve_admins ?? admin?.can_approve_admins ?? false;
  const stats = data?.stats;

  const tabs: { key: Tab; label: string; count?: number }[] = [
    { key: 'drivers', label: 'السائقون', count: stats?.pending_drivers ?? 0 },
    ...(canApproveAdmins
      ? [{ key: 'admins' as Tab, label: 'الإدارة', count: stats?.pending_admins ?? 0 }]
      : []),
    { key: 'offers', label: 'المزايدات', count: stats?.pending_offers ?? 0 },
    { key: 'approved', label: 'المعتمدون', count: stats?.approved_drivers ?? 0 },
    { key: 'settings', label: 'الإعدادات' },
  ];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerBrand}>
          <View style={styles.logoBadge}>
            <MaterialIcons name="admin-panel-settings" size={22} color={colors.white} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>لوحة إدارة ترانزيت</Text>
            <Text style={styles.headerSub} numberOfLines={1}>
              {admin?.name ?? 'المدير'}
              {canApproveAdmins ? ' • المدير الأول' : ''}
            </Text>
          </View>
        </View>
        <Pressable style={styles.iconBtn} onPress={() => void load('refresh')}>
          <MaterialIcons name="refresh" size={20} color={colors.slate700} />
        </Pressable>
        <Pressable style={styles.iconBtn} onPress={logout}>
          <MaterialIcons name="logout" size={20} color={colors.rose600} />
        </Pressable>
      </View>

      {/* Stats */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.statsRow}>
        <StatCard icon="hourglass-empty" label="سائقون معلّقون" value={stats?.pending_drivers ?? 0} tone={colors.amber600} />
        {canApproveAdmins && (
          <StatCard icon="verified-user" label="طلبات إدارة" value={stats?.pending_admins ?? 0} tone={colors.greenDark} />
        )}
        <StatCard icon="gavel" label="مزايدات معلّقة" value={stats?.pending_offers ?? 0} tone={colors.green700} />
        <StatCard icon="local-shipping" label="رحلات نشطة" value={stats?.active_shipments ?? 0} tone={colors.slate700} />
      </ScrollView>

      {/* Tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsRow}>
        {tabs.map((t) => {
          const active = tab === t.key;
          return (
            <Pressable
              key={t.key}
              onPress={() => {
                setTab(t.key);
                setNotice(null);
              }}
              style={[styles.tab, active && styles.tabActive]}>
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.label}</Text>
              {!!t.count && (
                <View style={[styles.tabBadge, active && styles.tabBadgeActive]}>
                  <Text style={[styles.tabBadgeText, active && styles.tabBadgeTextActive]}>
                    {t.count}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>

      {!!notice && (
        <View style={styles.noticeBar}>
          <MaterialIcons name="check-circle" size={16} color={colors.greenDark} />
          <Text style={styles.noticeText}>{notice}</Text>
        </View>
      )}
      {!!error && (
        <View style={styles.errorBar}>
          <MaterialIcons name="error" size={16} color={colors.rose600} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.greenDark} size="large" />
        </View>
      ) : (
        <FlatList<Driver | Admin | AdminOffer>
          data={
            (tab === 'drivers'
              ? data?.pending_drivers ?? []
              : tab === 'admins'
                ? data?.pending_admins ?? []
                : tab === 'offers'
                  ? data?.offers ?? []
                  : tab === 'approved'
                    ? data?.approved_drivers ?? []
                    : []) as (Driver | Admin | AdminOffer)[]
          }
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void load('refresh')}
              tintColor={colors.greenDark}
            />
          }
          ListHeaderComponent={tab === 'settings' ? <SettingsCard token={token} onSaved={setNotice} /> : null}
          ListEmptyComponent={
            tab === 'settings' ? null : (
              <View style={styles.empty}>
                <MaterialIcons name="task-alt" size={46} color={colors.slate300} />
                <Text style={styles.emptyText}>
                  {tab === 'drivers'
                    ? 'لا توجد طلبات سائقين بانتظار الاعتماد'
                    : tab === 'admins'
                      ? 'لا توجد طلبات حسابات إدارة معلّقة'
                      : tab === 'offers'
                        ? 'لا توجد مزايدات بانتظار القرار'
                        : 'لا يوجد سائقون معتمدون بعد'}
                </Text>
              </View>
            )
          }
          renderItem={({ item }) => {
            if (tab === 'drivers' || tab === 'approved') {
              const driver = item as Driver;
              return (
                <DriverCard
                  driver={driver}
                  pending={tab === 'drivers'}
                  busy={busyKey === `driver-${driver.id}`}
                  onApprove={() => void approveDriver(driver)}
                  onReject={() => {
                    setRejectReason('');
                    setRejectTarget({ kind: 'driver', id: driver.id, name: driver.name });
                  }}
                  onViewDoc={setViewingDoc}
                />
              );
            }
            if (tab === 'admins') {
              const a = item as Admin;
              return (
                <AdminRequestCard
                  admin={a}
                  busy={busyKey === `admin-${a.id}`}
                  onApprove={() => void approveAdmin(a)}
                  onReject={() => {
                    setRejectReason('');
                    setRejectTarget({ kind: 'admin', id: a.id, name: a.name });
                  }}
                />
              );
            }
            const offer = item as AdminOffer;
            return (
              <OfferCard
                offer={offer}
                busy={busyKey === `offer-${offer.id}`}
                onAccept={() => void acceptOffer(offer)}
                onReject={() => void rejectOffer(offer)}
              />
            );
          }}
        />
      )}

      {/* Reject reason modal */}
      <Modal visible={!!rejectTarget} transparent animationType="fade" onRequestClose={() => setRejectTarget(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>رفض طلب {rejectTarget?.name}</Text>
            <Text style={styles.modalSub}>اكتب السبب (اختياري) ليظهر للطرف الآخر:</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="مثال: المستندات غير واضحة"
              placeholderTextColor={colors.textLight}
              value={rejectReason}
              onChangeText={setRejectReason}
              multiline
              textAlign="right"
            />
            <View style={styles.modalActions}>
              <Pressable style={styles.modalCancel} onPress={() => setRejectTarget(null)}>
                <Text style={styles.modalCancelText}>إلغاء</Text>
              </Pressable>
              <Pressable style={styles.modalDanger} onPress={confirmReject}>
                <Text style={styles.modalDangerText}>تأكيد الرفض</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Full-screen document photo viewer */}
      <Modal visible={!!viewingDoc} animationType="fade" onRequestClose={() => setViewingDoc(null)}>
        <SafeAreaView style={styles.viewer}>
          <View style={styles.viewerHeader}>
            <Text style={styles.viewerTitle} numberOfLines={1}>
              {viewingDoc?.label}
            </Text>
            <Pressable style={styles.iconBtn} onPress={() => setViewingDoc(null)}>
              <MaterialIcons name="close" size={22} color={colors.slate900} />
            </Pressable>
          </View>
          {viewingDoc?.url ? (
            <Image source={{ uri: viewingDoc.url }} style={styles.viewerImage} resizeMode="contain" />
          ) : null}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

/* ------------------------------------------------------------------ */

function StatCard({
  icon,
  label,
  value,
  tone,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  label: string;
  value: number;
  tone: string;
}) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: `${tone}1A` }]}>
        <MaterialIcons name={icon} size={20} color={tone} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function DriverCard({
  driver,
  pending,
  busy,
  onApprove,
  onReject,
  onViewDoc,
}: {
  driver: Driver;
  pending: boolean;
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
  onViewDoc: (doc: DocItem) => void;
}) {
  const docs: DocItem[] = [
    { label: 'البطاقة الوطنية', url: driver.national_id_url },
    { label: 'رخصة القيادة', url: driver.license_url },
    { label: 'رخصة العربية', url: driver.registration_url },
    { label: 'صورة السائق', url: driver.photo_url },
    { label: 'التأمين', url: driver.insurance_url },
  ];
  const attached = docs.filter((d) => d.url);

  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <View style={styles.avatar}>
          <MaterialIcons name="person" size={22} color={colors.greenDark} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>{driver.name}</Text>
          <Text style={styles.cardSub}>
            {driver.phone} {driver.email ? `• ${driver.email}` : ''}
          </Text>
        </View>
        <View style={[styles.pill, pending ? styles.pillPending : styles.pillApproved]}>
          <Text style={[styles.pillText, pending ? styles.pillPendingText : styles.pillApprovedText]}>
            {pending ? 'بانتظار الاعتماد' : 'معتمد'}
          </Text>
        </View>
      </View>

      <View style={styles.infoGrid}>
        <InfoRow label="الرقم القومي" value={driver.national_id} />
        <InfoRow label="رخصة القيادة" value={driver.driver_license_number} />
        <InfoRow label="رخصة العربية" value={driver.car_license_number} />
        <InfoRow
          label="المركبة"
          value={`${VEHICLE_TYPES[driver.vehicle_type] ?? driver.vehicle_type} ${driver.vehicle_plate ?? ''}`}
        />
        {driver.vehicle_model && <InfoRow label="الموديل" value={driver.vehicle_model} />}
      </View>

      <View style={styles.docsBlock}>
        <Text style={styles.docsLabel}>المستندات المرفقة ({attached.length})</Text>
        <View style={styles.docsRow}>
          {docs.map((doc) => (
            <Pressable
              key={doc.label}
              onPress={() => doc.url && onViewDoc(doc)}
              disabled={!doc.url}
              style={[styles.docChip, !doc.url && styles.docChipDisabled]}>
              <MaterialIcons
                name={doc.url ? 'photo-camera' : 'block'}
                size={15}
                color={doc.url ? colors.greenDark : colors.slate400}
              />
              <Text style={[styles.docChipText, !doc.url && styles.docChipTextDisabled]}>
                {doc.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {pending && (
        <View style={styles.cardActions}>
          <Pressable
            style={[styles.actionBtn, styles.approveBtn]}
            onPress={onApprove}
            disabled={busy}>
            {busy ? (
              <ActivityIndicator size="small" color={colors.white} />
            ) : (
              <>
                <MaterialIcons name="check-circle" size={18} color={colors.white} />
                <Text style={styles.approveText}>موافقة وتفعيل</Text>
              </>
            )}
          </Pressable>
          <Pressable
            style={[styles.actionBtn, styles.rejectBtn]}
            onPress={onReject}
            disabled={busy}>
            <MaterialIcons name="cancel" size={18} color={colors.rose600} />
            <Text style={styles.rejectText}>رفض</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={1}>
        {value || '—'}
      </Text>
    </View>
  );
}

function AdminRequestCard({
  admin,
  busy,
  onApprove,
  onReject,
}: {
  admin: Admin;
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <View style={styles.avatar}>
          <MaterialIcons name="shield" size={22} color={colors.greenDark} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>{admin.name}</Text>
          <Text style={styles.cardSub}>{admin.email}</Text>
        </View>
        <View style={[styles.pill, styles.pillPending]}>
          <Text style={styles.pillText}>طلب إدارة</Text>
        </View>
      </View>
      <InfoRow label="الهاتف" value={admin.phone} />
      <InfoRow label="تاريخ الطلب" value={relativeTime(admin.created_at)} />
      <View style={styles.cardActions}>
        <Pressable style={[styles.actionBtn, styles.approveBtn]} onPress={onApprove} disabled={busy}>
          {busy ? (
            <ActivityIndicator size="small" color={colors.white} />
          ) : (
            <>
              <MaterialIcons name="verified-user" size={18} color={colors.white} />
              <Text style={styles.approveText}>اعتماد مدير</Text>
            </>
          )}
        </Pressable>
        <Pressable style={[styles.actionBtn, styles.rejectBtn]} onPress={onReject} disabled={busy}>
          <MaterialIcons name="cancel" size={18} color={colors.rose600} />
          <Text style={styles.rejectText}>رفض</Text>
        </Pressable>
      </View>
    </View>
  );
}

function OfferCard({
  offer,
  busy,
  onAccept,
  onReject,
}: {
  offer: AdminOffer;
  busy: boolean;
  onAccept: () => void;
  onReject: () => void;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <View style={styles.avatar}>
          <MaterialIcons name="gavel" size={22} color={colors.greenDark} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>{offer.driver.name}</Text>
          <Text style={styles.cardSub}>
            {VEHICLE_TYPES[offer.driver.vehicle_type] ?? offer.driver.vehicle_type} •{' '}
            {offer.driver.vehicle_plate}
          </Text>
        </View>
        <Text style={styles.offerPrice}>{money(offer.price)}</Text>
      </View>

      {offer.shipment ? (
        <View style={styles.offerShip}>
          <InfoRow label="الشحنة" value={`#${offer.shipment.tracking_code}`} />
          <InfoRow label="الاستلام" value={offer.shipment.pickup_address} />
          <InfoRow label="التسليم" value={offer.shipment.dropoff_address} />
          <InfoRow label="سعر العميل" value={money(offer.shipment.price)} />
        </View>
      ) : null}
      {!!offer.note && <Text style={styles.offerNote}>{offer.note}</Text>}
      <Text style={styles.offerTime}>{relativeTime(offer.created_at)}</Text>

      <View style={styles.cardActions}>
        <Pressable style={[styles.actionBtn, styles.approveBtn]} onPress={onAccept} disabled={busy}>
          {busy ? (
            <ActivityIndicator size="small" color={colors.white} />
          ) : (
            <>
              <MaterialIcons name="check" size={18} color={colors.white} />
              <Text style={styles.approveText}>قبول المزايدة</Text>
            </>
          )}
        </Pressable>
        <Pressable style={[styles.actionBtn, styles.rejectBtn]} onPress={onReject} disabled={busy}>
          <MaterialIcons name="close" size={18} color={colors.rose600} />
          <Text style={styles.rejectText}>رفض</Text>
        </Pressable>
      </View>
    </View>
  );
}

function SettingsCard({
  token,
  onSaved,
}: {
  token: string | null;
  onSaved: (msg: string) => void;
}) {
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!token) return;
    if (password !== confirm) {
      setError('كلمتا المرور غير متطابقتين.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await adminApi.changePassword(token, current, password, confirm);
      setCurrent('');
      setPassword('');
      setConfirm('');
      onSaved(res.message);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'تعذر تغيير كلمة المرور.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>تغيير كلمة المرور</Text>
      <Text style={styles.cardSub}>
        حدّث كلمة مرور حساب الإدارة؛ يُنصح بتغيير كلمة المدير الأول (123456) بعد أول دخول.
      </Text>
      <Text style={styles.fieldLabel}>كلمة المرور الحالية</Text>
      <TextInput
        style={styles.field}
        value={current}
        onChangeText={setCurrent}
        secureTextEntry
        placeholder="••••••"
        placeholderTextColor={colors.textLight}
        textAlign="right"
      />
      <Text style={styles.fieldLabel}>كلمة المرور الجديدة</Text>
      <TextInput
        style={styles.field}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        placeholder="٦ أحرف على الأقل"
        placeholderTextColor={colors.textLight}
        textAlign="right"
      />
      <Text style={styles.fieldLabel}>تأكيد كلمة المرور الجديدة</Text>
      <TextInput
        style={styles.field}
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry
        placeholder="أعد كتابة كلمة المرور"
        placeholderTextColor={colors.textLight}
        textAlign="right"
      />
      {!!error && <Text style={styles.fieldError}>{error}</Text>}
      <Pressable style={[styles.actionBtn, styles.approveBtn, styles.saveBtn]} onPress={submit} disabled={busy}>
        {busy ? (
          <ActivityIndicator size="small" color={colors.white} />
        ) : (
          <>
            <MaterialIcons name="lock" size={18} color={colors.white} />
            <Text style={styles.approveText}>حفظ كلمة المرور</Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

const styles = directional({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    backgroundColor: colors.white,
    height: 64,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerBrand: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontFamily: fonts.extraBold, fontSize: 15, color: colors.slate900, textAlign: 'right' },
  headerSub: { fontFamily: fonts.medium, fontSize: 11, color: colors.greenDark, textAlign: 'right', marginTop: 2 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.slate100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: { paddingHorizontal: 14, paddingVertical: 12, gap: 8 },
  statCard: {
    minWidth: 104,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    alignItems: 'center',
    gap: 4,
  },
  statIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontFamily: fonts.black, fontSize: 20, color: colors.slate900 },
  statLabel: { fontFamily: fonts.medium, fontSize: 10.5, color: colors.slate500, textAlign: 'center' },
  tabsRow: { paddingHorizontal: 14, gap: 8, paddingBottom: 10 },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  tabText: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.slate600 },
  tabTextActive: { color: colors.white },
  tabBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.slate100,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  tabBadgeActive: { backgroundColor: 'rgba(255,255,255,0.25)' },
  tabBadgeText: { fontFamily: fonts.bold, fontSize: 11, color: colors.slate700 },
  tabBadgeTextActive: { color: colors.white },
  noticeBar: {
    marginHorizontal: 14,
    marginBottom: 8,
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
  errorBar: {
    marginHorizontal: 14,
    marginBottom: 8,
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { paddingHorizontal: 14, paddingBottom: 28, gap: 12 },
  empty: { alignItems: 'center', paddingVertical: 48, gap: 10 },
  emptyText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.slate500, textAlign: 'center' },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
    shadowColor: '#0F172A',
    shadowOpacity: 0.03,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.emerald50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontFamily: fonts.extraBold, fontSize: 15, color: colors.slate900, textAlign: 'right' },
  cardSub: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.slate500, textAlign: 'right', marginTop: 2 },
  pill: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  pillPending: { backgroundColor: colors.amber + '1F' },
  pillApproved: { backgroundColor: colors.emerald50 },
  pillText: { fontFamily: fonts.bold, fontSize: 10, color: colors.amber600 },
  pillPendingText: { fontFamily: fonts.bold, fontSize: 10, color: colors.amber600 },
  pillApprovedText: { fontFamily: fonts.bold, fontSize: 10, color: colors.greenDark },
  infoGrid: {
    backgroundColor: colors.surfaceSubtle,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  infoLabel: { fontFamily: fonts.medium, fontSize: 12, color: colors.slate500, minWidth: 90, textAlign: 'right' },
  infoValue: { flex: 1, fontFamily: fonts.semiBold, fontSize: 12.5, color: colors.slate900, textAlign: 'right' },
  docsBlock: { gap: 8 },
  docsLabel: { fontFamily: fonts.bold, fontSize: 12, color: colors.slate700, textAlign: 'right' },
  docsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end' },
  docChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.emerald50,
    borderWidth: 1,
    borderColor: colors.emerald200,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  docChipDisabled: { backgroundColor: colors.slate100, borderColor: colors.border },
  docChipText: { fontFamily: fonts.bold, fontSize: 11, color: colors.greenDark },
  docChipTextDisabled: { color: colors.slate400 },
  cardActions: { flexDirection: 'row', gap: 8, marginTop: 2 },
  actionBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  approveBtn: { backgroundColor: colors.brand },
  approveText: { fontFamily: fonts.bold, fontSize: 13, color: colors.white },
  rejectBtn: {
    flex: 0.6,
    backgroundColor: colors.rose50,
    borderWidth: 1,
    borderColor: colors.rose200,
  },
  rejectText: { fontFamily: fonts.bold, fontSize: 13, color: colors.rose600 },
  offerShip: {
    backgroundColor: colors.surfaceSubtle,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  offerPrice: { fontFamily: fonts.black, fontSize: 16, color: colors.greenDark },
  offerNote: { fontFamily: fonts.medium, fontSize: 12, color: colors.slate600, textAlign: 'right' },
  offerTime: { fontFamily: fonts.regular, fontSize: 11, color: colors.slate400, textAlign: 'right' },
  fieldLabel: { fontFamily: fonts.semiBold, fontSize: 12.5, color: colors.slate700, textAlign: 'right', marginTop: 6 },
  field: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSubtle,
    paddingHorizontal: 12,
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.slate900,
  },
  fieldError: { fontFamily: fonts.medium, fontSize: 12, color: colors.rose600, textAlign: 'right' },
  saveBtn: { marginTop: 10 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: 18,
    gap: 10,
  },
  modalTitle: { fontFamily: fonts.extraBold, fontSize: 16, color: colors.slate900, textAlign: 'right' },
  modalSub: { fontFamily: fonts.medium, fontSize: 12, color: colors.slate500, textAlign: 'right' },
  modalInput: {
    minHeight: 76,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSubtle,
    padding: 12,
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.slate900,
  },
  modalActions: { flexDirection: 'row', gap: 8 },
  modalCancel: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.slate100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: { fontFamily: fonts.bold, fontSize: 13, color: colors.slate700 },
  modalDanger: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.rose600,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalDangerText: { fontFamily: fonts.bold, fontSize: 13, color: colors.white },
  viewer: { flex: 1, backgroundColor: colors.slate900 },
  viewerHeader: {
    height: 56,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    backgroundColor: colors.white,
  },
  viewerTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.slate900 },
  viewerImage: { flex: 1, width: '100%' },
});
