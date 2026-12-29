import React, { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Alert } from '../../src/utils/rn';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';
import { Ionicons } from '@expo/vector-icons';
import AppButton from '../../src/components/AppButton';
import BottomNav from '../../src/components/BottomNav';
import FormField from '../../src/components/FormField';
import ScreenHeader from '../../src/components/ScreenHeader';
import Stars from '../../src/components/Stars';
import { authApi } from '../../src/api/endpoints';
import { ApiError } from '../../src/api/client';
import { useAuth } from '../../src/store/auth';
import { useLanguage } from '../../src/store/language';
import { colors, fonts, radius, VEHICLE_TYPES } from '../../src/theme';
import { Text, directional } from '../../src/i18n';

type ProfileForm = {
  name: string;
  email: string;
  vehicle_model: string;
  vehicle_year: string;
  vehicle_plate: string;
  vehicle_capacity: string;
};

const APPROVAL: Record<
  string,
  { label: string; tone: string; icon: keyof typeof Ionicons.glyphMap; body: string }
> = {
  pending: {
    label: 'قيد المراجعة',
    tone: colors.orange,
    icon: 'time-outline',
    body: 'حسابك قيد مراجعة الإدارة. يمكنك تصفح التطبيق لكن لن تصلك طلبات حتى يتم اعتمادك.',
  },
  approved: {
    label: 'حساب معتمد',
    tone: colors.green,
    icon: 'checkmark-circle-outline',
    body: 'تم اعتماد حسابك، يمكنك تفعيل الاتصال واستلام الطلبات الآن.',
  },
  rejected: {
    label: 'حساب مرفوض',
    tone: colors.red,
    icon: 'close-circle-outline',
    body: 'تم رفض حسابك. يرجى مراجعة الإدارة أو تحديث بياناتك ثم التواصل مع الدعم.',
  },
};

export default function Profile() {
  const router = useRouter();
  const { driver, token, signOut, setDriver } = useAuth();
  const { language, setLanguage, isRTL, t } = useLanguage();
  const dirRow = isRTL ? 'row-reverse' : 'row';
  const textAlign = isRTL ? 'right' : 'left';

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { control, handleSubmit } = useForm<ProfileForm>({
    defaultValues: {
      name: driver?.name ?? '',
      email: driver?.email ?? '',
      vehicle_model: driver?.vehicle_model ?? '',
      vehicle_year: driver?.vehicle_year ?? '',
      vehicle_plate: driver?.vehicle_plate ?? '',
      vehicle_capacity: driver?.vehicle_capacity ?? '',
    },
  });

  const save = useCallback(
    async (values: ProfileForm) => {
      if (!token) return;
      setSaving(true);
      setError(null);

      try {
        const res = await authApi.updateProfile(token, {
          name: values.name,
          email: values.email,
          vehicle_model: values.vehicle_model,
          vehicle_year: values.vehicle_year,
          vehicle_plate: values.vehicle_plate,
          vehicle_capacity: values.vehicle_capacity,
        });
        setDriver(res.driver);
        Alert.alert('تم', res.message || 'تم تحديث بياناتك بنجاح.');
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'تعذر حفظ البيانات.');
      } finally {
        setSaving(false);
      }
    },
    [token, setDriver],
  );

  const confirmLogout = () => {
    Alert.alert('تسجيل الخروج', 'هل تريد تسجيل الخروج من حسابك؟', [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'تسجيل الخروج',
        style: 'destructive',
        onPress: () => void signOut(),
      },
    ]);
  };

  const approval = APPROVAL[driver?.approval_status ?? 'pending'] ?? APPROVAL.pending;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title="حسابي" back={false} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          <View style={styles.hero}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {(driver?.name ?? '?').trim().charAt(0) || '?'}
              </Text>
            </View>
            <Text style={styles.name}>{driver?.name ?? '—'}</Text>
            <Text style={styles.phone}>{driver?.phone ?? '—'}</Text>

            <View style={[styles.ratingRow, { flexDirection: dirRow }]}>
              <Stars rating={driver?.rating_avg ?? 5} size={16} />
              <Text style={styles.ratingText}>
                {(driver?.rating_avg ?? 5).toFixed(1)} · {driver?.rating_count ?? 0} {t('تقييم', 'ratings')}
              </Text>
            </View>

            <View style={[styles.heroStats, { flexDirection: dirRow }]}>
              <View style={styles.heroStat}>
                <Text style={styles.heroStatValue}>{driver?.total_trips ?? 0}</Text>
                <Text style={styles.heroStatLabel}>رحلة</Text>
              </View>
              <View style={styles.heroDivider} />
              <View style={styles.heroStat}>
                <Text style={styles.heroStatValue}>
                  {VEHICLE_TYPES[driver?.vehicle_type ?? ''] ?? '—'}
                </Text>
                <Text style={styles.heroStatLabel}>وسيلة النقل</Text>
              </View>
              <View style={styles.heroDivider} />
              <View style={styles.heroStat}>
                <Text style={styles.heroStatValue}>{driver?.vehicle_plate ?? '—'}</Text>
                <Text style={styles.heroStatLabel}>اللوحة</Text>
              </View>
            </View>
          </View>

          <View style={[styles.banner, { flexDirection: dirRow, borderColor: `${approval.tone}44`, backgroundColor: `${approval.tone}12` }]}>
            <Ionicons name={approval.icon} size={20} color={approval.tone} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.bannerTitle, { color: approval.tone, textAlign }]}>{approval.label}</Text>
              <Text style={[styles.bannerBody, { textAlign }]}>
                {driver?.approval_status === 'rejected' && driver?.rejection_reason
                  ? driver.rejection_reason
                  : approval.body}
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={[styles.cardTitle, { textAlign }]}>البيانات الشخصية</Text>
            <FormField
              control={control}
              name="name"
              placeholder="الاسم بالكامل"
              icon="person-outline"
              rules={{ required: 'الاسم مطلوب' }}
            />
            <View style={{ height: 10 }} />
            <FormField
              control={control}
              name="email"
              placeholder="البريد الإلكتروني (اختياري)"
              icon="mail-outline"
              keyboardType="email-address"
            />
          </View>

          <View style={styles.card}>
            <Text style={[styles.cardTitle, { textAlign }]}>بيانات المركبة</Text>
            <FormField
              control={control}
              name="vehicle_model"
              placeholder="موديل المركبة"
              icon="car-outline"
            />
            <View style={{ height: 10 }} />
            <FormField
              control={control}
              name="vehicle_year"
              placeholder="سنة الصنع"
              icon="calendar-outline"
              keyboardType="number-pad"
            />
            <View style={{ height: 10 }} />
            <FormField
              control={control}
              name="vehicle_plate"
              placeholder="رقم اللوحة"
              icon="barcode-outline"
              rules={{ required: 'رقم اللوحة مطلوب' }}
            />
            <View style={{ height: 10 }} />
            <FormField
              control={control}
              name="vehicle_capacity"
              placeholder="سعة التحميل"
              icon="cube-outline"
            />
          </View>

          {!!error && (
            <View style={[styles.errorBox, { flexDirection: dirRow }]}>
              <Ionicons name="alert-circle" size={16} color={colors.red} />
              <Text style={[styles.errorText, { textAlign }]}>{error}</Text>
            </View>
          )}

          <AppButton
            title="حفظ التعديلات"
            onPress={handleSubmit(save)}
            loading={saving}
          />

          <View style={styles.links}>
            <LinkRow
              icon="star-outline"
              label="تقييماتي"
              onPress={() => router.push('/ratings')}
              rowDir={dirRow}
            />
            <LinkRow
              icon="wallet-outline"
              label="أرباحي والرصيد"
              onPress={() => router.push('/earnings')}
              rowDir={dirRow}
            />
            <LinkRow
              icon="cube-outline"
              label="رحلاتي"
              onPress={() => router.push('/trips')}
              rowDir={dirRow}
            />
          </View>

          <View style={styles.card}>
            <Text style={[styles.cardTitle, { textAlign }]}>{t('الإعدادات', 'Settings')}</Text>
            <Text style={[styles.settingLabel, { textAlign }]}>{t('لغة التطبيق', 'App language')}</Text>
            <View style={styles.langRow}>
              <Pressable
                onPress={() => setLanguage('ar')}
                style={[styles.langOption, language === 'ar' && styles.langOptionActive]}>
                <Text style={[styles.langOptionText, language === 'ar' && styles.langOptionTextActive]}>العربية</Text>
              </Pressable>
              <Pressable
                onPress={() => setLanguage('en')}
                style={[styles.langOption, language === 'en' && styles.langOptionActive]}>
                <Text style={[styles.langOptionText, language === 'en' && styles.langOptionTextActive]}>English</Text>
              </Pressable>
            </View>
            <Text style={[styles.settingHint, { textAlign }]}>
              {t('غيّر لغة الواجهة بين العربية والإنجليزية.', 'Switch the app interface between Arabic and English.')}
            </Text>
          </View>

          <Pressable style={[styles.logout, { flexDirection: dirRow as any }]} onPress={confirmLogout}>
            <Ionicons name="log-out-outline" size={19} color={colors.red} />
            <Text style={styles.logoutText}>تسجيل الخروج</Text>
          </Pressable>

          <Text style={styles.version}>TRANZET Driver</Text>
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={styles.navWrap}>
        <BottomNav active="profile" />
      </View>
    </SafeAreaView>
  );
}

function LinkRow({
  icon,
  label,
  onPress,
  rowDir = 'row-reverse',
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  rowDir?: 'row' | 'row-reverse';
}) {
  const isRTL = rowDir === 'row-reverse';
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.linkRow, { flexDirection: rowDir }, pressed && { opacity: 0.7 }]}>
      <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={16} color={colors.textLight} />
      <Text style={[styles.linkLabel, { textAlign: isRTL ? 'right' : 'left' }]}>{label}</Text>
      <View style={styles.linkIcon}>
        <Ionicons name={icon} size={17} color={colors.dark} />
      </View>
    </Pressable>
  );
}

const styles = directional({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingHorizontal: 16, paddingBottom: 24 },
  hero: {
    backgroundColor: colors.dark,
    borderRadius: radius.xl,
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 24,
    marginBottom: 12,
  },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarText: { fontFamily: fonts.black, fontSize: 30, color: colors.white },
  name: { fontFamily: fonts.extraBold, fontSize: 20, color: colors.white },
  phone: { fontFamily: fonts.medium, fontSize: 13, color: 'rgba(255,255,255,0.7)', marginTop: 2 },
  ratingRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  ratingText: { fontFamily: fonts.medium, fontSize: 12.5, color: 'rgba(255,255,255,0.7)' },
  heroStats: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 10,
    marginTop: 16,
    width: '100%',
  },
  heroStat: { flex: 1, alignItems: 'center', gap: 2 },
  heroStatValue: { fontFamily: fonts.extraBold, fontSize: 15, color: colors.white },
  heroStatLabel: { fontFamily: fonts.medium, fontSize: 10.5, color: 'rgba(255,255,255,0.65)' },
  heroDivider: { width: 1, height: 26, backgroundColor: 'rgba(255,255,255,0.15)' },
  banner: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
  },
  bannerTitle: { fontFamily: fonts.bold, fontSize: 13.5, textAlign: 'right' },
  bannerBody: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textGray,
    textAlign: 'right',
    lineHeight: 19,
    marginTop: 3,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
    padding: 14,
    marginBottom: 12,
  },
  cardTitle: {
    fontFamily: fonts.bold,
    fontSize: 14.5,
    color: colors.dark,
    textAlign: 'right',
    marginBottom: 12,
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
    marginBottom: 12,
  },
  errorText: { flex: 1, fontFamily: fonts.medium, fontSize: 12.5, color: colors.red, textAlign: 'right' },
  links: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
    marginTop: 14,
    overflow: 'hidden',
  },
  linkRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  linkLabel: { flex: 1, fontFamily: fonts.semiBold, fontSize: 14, color: colors.dark, textAlign: 'right' },
  linkIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logout: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 54,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.red + '44',
    backgroundColor: colors.red + '0D',
    marginTop: 14,
  },
  logoutText: { fontFamily: fonts.bold, fontSize: 15, color: colors.red },
  settingLabel: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.slate600, marginBottom: 10 },
  settingHint: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.textGray, marginTop: 10, lineHeight: 18 },
  langRow: { flexDirection: 'row', gap: 10 },
  langOption: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langOptionActive: { borderColor: colors.green, backgroundColor: colors.greenLight },
  langOptionText: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.slate600 },
  langOptionTextActive: { color: colors.greenDark, fontFamily: fonts.bold },
  version: {
    fontFamily: fonts.medium,
    fontSize: 11,
    color: colors.textLight,
    textAlign: 'center',
    marginTop: 16,
  },
  navWrap: { paddingHorizontal: 16 },
});
