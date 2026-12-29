import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';
import { MaterialIcons } from '@expo/vector-icons';
import Logo from '../src/components/Logo';
import AppButton from '../src/components/AppButton';
import FormField from '../src/components/FormField';
import { authApi, adminApi, type Role } from '../src/api/endpoints';
import { ApiError } from '../src/api/client';
import { useAuth } from '../src/store/auth';
import { secureStorage } from '../src/utils/storage';
import { Alert } from '../src/utils/rn';
import { colors, fonts, radius } from '../src/theme';
import { Text, directional } from '../src/i18n';

type FormValues = {
  email: string;
  password: string;
};

/** Email + password only, no OTP, available only to approved accounts. */
export default function Login() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [role, setRole] = useState<Role>('driver');
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const { control, handleSubmit } = useForm<FormValues>({
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setLoading(true);
    setFormError(null);
    const normalizedEmail = email.trim().toLowerCase();

    try {
      if (role === 'driver') {
        const res = await authApi.login(normalizedEmail, password);
        if (!res.token || !res.driver) {
          router.push({
            pathname: '/pending-approval',
            params: { role: 'driver', email: normalizedEmail },
          });
          return;
        }
        await signIn({ token: res.token, role: 'driver', user: res.driver });
        router.replace('/(main)');
      } else {
        const res = await adminApi.login(normalizedEmail, password);
        if (!res.token || !res.admin) {
          router.push({
            pathname: '/pending-approval',
            params: { role: 'admin', email: normalizedEmail },
          });
          return;
        }
        await signIn({ token: res.token, role: 'admin', user: res.admin });
        router.replace('/admin');
      }
      await secureStorage.deleteItem('tranzit_pending_login');
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) {
        router.push({
          pathname: '/pending-approval',
          params: { role, email: normalizedEmail },
        });
        return;
      }
      const message = e instanceof ApiError ? e.message : 'تعذر تسجيل الدخول.';
      setFormError(message);
      Alert.alert('تسجيل الدخول', message);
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
          <View style={styles.logoWrap}>
            <View style={styles.logoBadge}>
              <MaterialIcons name="local-shipping" size={30} color={colors.white} />
            </View>
            <Logo width={124} />
            <Text style={styles.subtitle}>تسجيل الدخول لأسطول ترانزيت</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>اختر نوع الحساب</Text>
            <View style={styles.roleRow}>
              <Pressable
                onPress={() => {
                  setRole('driver');
                  setFormError(null);
                }}
                style={[styles.roleTab, role === 'driver' && styles.roleTabActive]}>
                <MaterialIcons
                  name="local-shipping"
                  size={18}
                  color={role === 'driver' ? colors.white : colors.slate500}
                />
                <Text
                  style={[
                    styles.roleText,
                    role === 'driver' && styles.roleTextActive,
                  ]}>
                  سائق
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setRole('admin');
                  setFormError(null);
                }}
                style={[styles.roleTab, role === 'admin' && styles.roleTabActive]}>
                <MaterialIcons
                  name="admin-panel-settings"
                  size={18}
                  color={role === 'admin' ? colors.white : colors.slate500}
                />
                <Text
                  style={[
                    styles.roleText,
                    role === 'admin' && styles.roleTextActive,
                  ]}>
                  إدارة
                </Text>
              </Pressable>
            </View>

            {role === 'admin' && (
              <View style={styles.hintBox}>
                <MaterialIcons name="info" size={16} color={colors.greenDark} />
                <Text style={styles.hintText}>
                  المدير الأول: abdelrahman{'\n'}
                  البريد: abdelrahman@tranzit.app • كلمة المرور: 123456
                </Text>
              </View>
            )}

            <Text style={styles.fieldLabel}>البريد الإلكتروني</Text>
            <FormField
              control={control}
              name="email"
              placeholder="example@tranzit.app"
              icon="mail-outline"
              keyboardType="email-address"
              rules={{
                required: 'أدخل البريد الإلكتروني',
                pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'بريد إلكتروني غير صحيح' },
              }}
            />

            <Text style={styles.fieldLabel}>كلمة المرور</Text>
            <FormField
              control={control}
              name="password"
              placeholder="••••••"
              icon="lock-closed-outline"
              secure
              rules={{ required: 'أدخل كلمة المرور', minLength: { value: 6, message: '٦ أحرف على الأقل' } }}
            />

            {!!formError && <Text style={styles.error}>{formError}</Text>}

            <AppButton
              title="تسجيل الدخول"
              onPress={onSubmit}
              loading={loading}
              size="lg"
              style={styles.fullButton}
            />

            <Pressable
              onPress={() => router.push(role === 'admin' ? '/admin-register' : '/register')}
              style={styles.switchRow}>
              <Text style={styles.switchText}>
                {role === 'admin' ? 'ليس لديك حساب إدارة؟ ' : 'جديد على ترانزيت؟ '}
              </Text>
              <Text style={styles.switchLink}>
                {role === 'admin' ? 'طلب حساب إدارة' : 'إنشاء حساب سائق'}
              </Text>
            </Pressable>
          </View>

          <Text style={styles.footerNote}>
            الدخول متاح فقط بعد اعتماد حسابك من لوحة الإدارة
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = directional({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1, paddingHorizontal: 20, paddingVertical: 24 },
  logoWrap: { alignItems: 'center', marginBottom: 24 },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: colors.brand,
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  subtitle: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.slate500,
    marginTop: 6,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    gap: 6,
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  cardTitle: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.slate900,
    textAlign: 'right',
    marginBottom: 8,
  },
  roleRow: {
    flexDirection: 'row',
    backgroundColor: colors.slate100,
    borderRadius: 14,
    padding: 4,
    gap: 4,
    marginBottom: 12,
  },
  roleTab: {
    flex: 1,
    height: 44,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  roleTabActive: {
    backgroundColor: colors.brand,
    shadowColor: colors.brand,
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  roleText: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.slate500,
  },
  roleTextActive: { color: colors.white },
  hintBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.emerald50,
    borderWidth: 1,
    borderColor: colors.emerald200,
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
  },
  hintText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 11,
    color: colors.greenDark,
    lineHeight: 18,
    textAlign: 'left',
  },
  fieldLabel: {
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
  },
  fullButton: { width: '100%', marginTop: 14 },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 16,
    paddingVertical: 4,
  },
  switchText: { fontFamily: fonts.medium, fontSize: 13, color: colors.slate500 },
  switchLink: { fontFamily: fonts.bold, fontSize: 13, color: colors.greenDark },
  footerNote: {
    fontFamily: fonts.medium,
    fontSize: 11,
    color: colors.slate400,
    textAlign: 'center',
    marginTop: 16,
  },
});
