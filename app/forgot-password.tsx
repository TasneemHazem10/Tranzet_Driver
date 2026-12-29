import React from 'react';
import { View } from 'react-native';
import { Alert } from '../src/utils/rn';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';
import Logo from '../src/components/Logo';
import AppButton from '../src/components/AppButton';
import FormField from '../src/components/FormField';
import AuthBackdrop from '../src/components/AuthBackdrop';
import { Entrance } from '../src/components/Motion';
import { authApi } from '../src/api/endpoints';
import { ApiError } from '../src/api/client';
import { fonts, useTheme, type ThemeColors } from '../src/theme';
import { Text, directional, tr } from '../src/i18n';

type FormValues = { phone: string };

export default function ForgotPassword() {
  const router = useRouter();
  const colors = useTheme();
  const styles = makeStyles(colors);
  const [loading, setLoading] = React.useState(false);
  const { control, handleSubmit } = useForm<FormValues>({ defaultValues: { phone: '' } });

  const onSubmit = handleSubmit(async ({ phone }) => {
    setLoading(true);
    try {
      const res = await authApi.forgotPassword(phone.trim());
      const debugMsg = res.debug_code ? `${tr('\n\nكود التحقق:', '\n\nVerification code:')} ${res.debug_code}` : '';
      Alert.alert('تم', `${tr('تم إرسال كود إعادة التعيين إلى رقمك.', 'A reset code has been sent to your number.')}${debugMsg}`);
      router.replace({
        pathname: '/reset-password',
        params: {
          phone: res.phone ?? phone.trim(),
          debug: res.debug_code ?? '',
        },
      });
    } catch (e) {
      Alert.alert('تنبيه', e instanceof ApiError ? e.message : 'حدث خطأ، حاول مرة أخرى.');
    } finally {
      setLoading(false);
    }
  });

  return (
    <SafeAreaView style={styles.safe}>
      <AuthBackdrop />
      <Entrance delay={40} distance={12}>
        <View style={styles.logoRow}>
          <Logo width={110} variant="dark" />
        </View>
      </Entrance>

      <Entrance delay={110}>
        <Text style={styles.title}>نسيت كلمة المرور</Text>
      </Entrance>
      <Entrance delay={160}>
        <Text style={styles.subtitle}>ما تقلقش، هستعدك ترجع حسابك في خطوات بسيطة.</Text>
      </Entrance>

      <Entrance delay={220}>
        <View style={styles.form}>
          <FormField
            control={control}
            name="phone"
            label="رقم الموبايل"
            placeholder="رقم الموبايل"
            icon="call-outline"
            keyboardType="phone-pad"
            rules={{
              required: 'أدخل رقم الموبايل',
              pattern: { value: /^[0-9+\s-]{8,15}$/, message: 'رقم غير صالح' },
            }}
          />
          <AppButton title="إرسال الكود" onPress={onSubmit} loading={loading} style={{ marginTop: 10 }} />
        </View>
      </Entrance>
    </SafeAreaView>
  );
}

const makeStyles = (colors: ThemeColors) =>
  directional({
  safe: {
    flex: 1,
    backgroundColor: colors.card,
    paddingHorizontal: 28,
  },
  logoRow: {
    alignItems: 'center',
    marginTop: 26,
    marginBottom: 34,
  },
  title: {
    fontFamily: fonts.extraBold,
    fontSize: 25,
    color: colors.dark,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.textGray,
    textAlign: 'center',
    lineHeight: 24,
    marginTop: 6,
    marginBottom: 30,
  },
  form: {
    width: '100%',
    gap: 6,
  },
});