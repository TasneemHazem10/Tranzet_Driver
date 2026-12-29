import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';
import { MaterialIcons } from '@expo/vector-icons';
import AppButton from '../src/components/AppButton';
import FormField from '../src/components/FormField';
import { adminApi } from '../src/api/endpoints';
import { ApiError } from '../src/api/client';
import { secureStorage } from '../src/utils/storage';
import { Alert } from '../src/utils/rn';
import { colors, fonts, radius } from '../src/theme';
import { Text, directional } from '../src/i18n';

type FormValues = {
  name: string;
  email: string;
  phone: string;
  password: string;
  password_confirmation: string;
};

/** New admin accounts wait for abdelrahman's approval before they can sign in. */
export default function AdminRegister() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const { control, handleSubmit } = useForm<FormValues>({
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      password: '',
      password_confirmation: '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    if (values.password !== values.password_confirmation) {
      const msg = 'كلمتا المرور غير متطابقتين.';
      setFormError(msg);
      Alert.alert('بيانات التسجيل', msg);
      return;
    }

    setLoading(true);
    try {
      const email = values.email.trim().toLowerCase();
      await adminApi.register({
        name: values.name.trim(),
        email,
        phone: values.phone.trim() || undefined,
        password: values.password,
        password_confirmation: values.password_confirmation,
      });

      await secureStorage.setItem(
        'tranzit_pending_login',
        JSON.stringify({ role: 'admin', email, password: values.password }),
      );

      router.replace({
        pathname: '/pending-approval',
        params: { role: 'admin', email },
      });
    } catch (e) {
      const message =
        e instanceof ApiError
          ? Object.values(e.fieldErrors ?? {})[0]?.[0] ?? e.message
          : 'تعذر إرسال طلب التسجيل.';
      setFormError(message);
      Alert.alert('طلب حساب إدارة', message);
    } finally {
      setLoading(false);
    }
  });

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
            <MaterialIcons name="arrow-back" size={22} color={colors.slate900} />
          </Pressable>

          <View style={styles.heading}>
            <View style={styles.logoBadge}>
              <MaterialIcons name="admin-panel-settings" size={28} color={colors.white} />
            </View>
            <Text style={styles.title}>طلب حساب إدارة</Text>
            <Text style={styles.subtitle}>
               يُفعّل حسابك فقط بعد موافقة المدير الأول (عبد الرحمن) من لوحة التحكم
            </Text>
          </View>

          <View style={styles.notice}>
            <MaterialIcons name="verified-user" size={18} color={colors.greenDark} />
            <Text style={styles.noticeText}>
              سيبقى طلبك في حالة انتظار حتى يوافق abdelrahman عليه من لوحة الإدارة.
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>الاسم</Text>
            <FormField
              control={control}
              name="name"
              placeholder="اسم المسؤول"
              icon="person-outline"
              rules={{ required: 'أدخل الاسم' }}
            />

            <Text style={styles.label}>البريد الإلكتروني</Text>
            <FormField
              control={control}
              name="email"
              placeholder="admin@tranzit.app"
              icon="mail-outline"
              keyboardType="email-address"
              rules={{
                required: 'أدخل البريد الإلكتروني',
                pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'بريد إلكتروني غير صحيح' },
              }}
            />

            <Text style={styles.label}>رقم الهاتف (اختياري)</Text>
            <FormField
              control={control}
              name="phone"
              placeholder="01xxxxxxxxx"
              icon="call-outline"
              keyboardType="phone-pad"
            />

            <Text style={styles.label}>كلمة المرور</Text>
            <FormField
              control={control}
              name="password"
              placeholder="٦ أحرف على الأقل"
              icon="lock-closed-outline"
              secure
              rules={{ required: 'أدخل كلمة المرور', minLength: { value: 6, message: '٦ أحرف على الأقل' } }}
            />

            <Text style={styles.label}>تأكيد كلمة المرور</Text>
            <FormField
              control={control}
              name="password_confirmation"
              placeholder="أعد كتابة كلمة المرور"
              icon="lock-closed-outline"
              secure
              rules={{ required: 'أكد كلمة المرور' }}
            />

            {!!formError && <Text style={styles.error}>{formError}</Text>}

            <AppButton
              title="إرسال طلب الاعتماد"
              onPress={onSubmit}
              loading={loading}
              size="lg"
              style={styles.fullButton}
            />
          </View>

          <Pressable onPress={() => router.replace('/login')} style={styles.loginRow}>
            <Text style={styles.switchText}>لديك حساب بالفعل؟ </Text>
            <Text style={styles.switchLink}>تسجيل الدخول</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = directional({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 40 },
  backBtn: {
    alignSelf: 'flex-start',
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  heading: { alignItems: 'center', marginBottom: 16 },
  logoBadge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  title: { fontFamily: fonts.extraBold, fontSize: 22, color: colors.slate900 },
  subtitle: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.slate500,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.emerald50,
    borderWidth: 1,
    borderColor: colors.emerald200,
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },
  noticeText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.greenDark,
    lineHeight: 18,
    textAlign: 'right',
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  label: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.slate900,
    textAlign: 'right',
    marginTop: 6,
  },
  error: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.rose600,
    textAlign: 'right',
    marginTop: 8,
  },
  fullButton: { width: '100%', marginTop: 14 },
  loginRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 18 },
  switchText: { fontFamily: fonts.medium, fontSize: 13, color: colors.slate500 },
  switchLink: { fontFamily: fonts.bold, fontSize: 13, color: colors.greenDark },
});
