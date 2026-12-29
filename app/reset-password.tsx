import React from 'react';
import { View } from 'react-native';
import { Alert } from '../src/utils/rn';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';
import Logo from '../src/components/Logo';
import AppButton from '../src/components/AppButton';
import FormField from '../src/components/FormField';
import OtpBoxes from '../src/components/OtpBoxes';
import AuthBackdrop from '../src/components/AuthBackdrop';
import { Entrance } from '../src/components/Motion';
import { authApi } from '../src/api/endpoints';
import { ApiError } from '../src/api/client';
import { fonts, useTheme, type ThemeColors } from '../src/theme';
import { Text, directional } from '../src/i18n';

type FormValues = { password: string; confirm: string };

export default function ResetPassword() {
  const router = useRouter();
  const colors = useTheme();
  const styles = makeStyles(colors);
  const params = useLocalSearchParams<{ phone?: string; debug?: string }>();
  const phone = (params.phone ?? '').toString();
  const debugCode = (params.debug ?? '').toString();

  const [code, setCode] = React.useState(debugCode);
  const [loading, setLoading] = React.useState(false);
  const { control, handleSubmit } = useForm<FormValues>({
    defaultValues: { password: '', confirm: '' },
  });

  const onSubmit = handleSubmit(async ({ password, confirm }) => {
    if (code.replace(/\s/g, '').length !== 4) {
      Alert.alert('تنبيه', 'أدخل الكود المكوّن من 4 أرقام.');
      return;
    }

    setLoading(true);
    try {
      await authApi.resetPassword(phone, code.replace(/\s/g, ''), password, confirm);
      Alert.alert('تم', 'تم تغيير كلمة المرور، سجل دخولك الآن.', [
        { text: 'حسناً', onPress: () => router.replace('/login') },
      ]);
    } catch (e) {
      Alert.alert('تنبيه', e instanceof ApiError ? e.message : 'كود التحقق غير صحيح.');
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
        <Text style={styles.title}>تعيين كلمة مرور جديدة</Text>
      </Entrance>
      <Entrance delay={160}>
        <Text style={styles.subtitle}>
          أدخل الكود المرسل إلى رقمك ثم اختر كلمة مرور جديدة
        </Text>
      </Entrance>

      <Entrance delay={220}>
        <OtpBoxes value={code} onChange={setCode} />
      </Entrance>

      <Entrance delay={260}>
        <View style={styles.form}>
          <FormField
            control={control}
            name="password"
            label="كلمة المرور"
            placeholder="كلمة المرور"
            icon="lock-closed-outline"
            secure
            rules={{
              required: 'أدخل كلمة المرور',
              minLength: { value: 6, message: '6 أحرف على الأقل' },
            }}
          />
          <FormField
            control={control}
            name="confirm"
            label="تأكيد كلمة المرور"
            placeholder="تأكيد كلمة المرور"
            icon="lock-closed-outline"
            secure
            rules={{
              required: 'أعد كتابة كلمة المرور',
              validate: (v: string, f: FormValues) =>
                v === f.password || 'كلمتا المرور غير متطابقتين',
            }}
          />
          <AppButton title="حفظ كلمة المرور" onPress={onSubmit} loading={loading} style={{ marginTop: 10 }} />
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
    marginBottom: 30,
  },
  title: {
    fontFamily: fonts.extraBold,
    fontSize: 24,
    color: colors.dark,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.textGray,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 26,
  },
  form: {
    width: '100%',
    gap: 6,
  },
});