import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Alert } from '../src/utils/rn';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Logo from '../src/components/Logo';
import AppButton from '../src/components/AppButton';
import OtpBoxes from '../src/components/OtpBoxes';
import AuthBackdrop from '../src/components/AuthBackdrop';
import { Entrance } from '../src/components/Motion';
import { authApi, type OtpPurpose } from '../src/api/endpoints';
import { ApiError } from '../src/api/client';
import { useAuth } from '../src/store/auth';
import { fonts, useTheme, type ThemeColors } from '../src/theme';
import { Text, directional, tr } from '../src/i18n';

const RESEND_SECONDS = 45;

export default function Otp() {
  const router = useRouter();
  const { signIn } = useAuth();
  const colors = useTheme();
  const styles = makeStyles(colors);
  const params = useLocalSearchParams<{
    phone?: string;
    purpose?: string;
    debug?: string;
  }>();

  const phone = (params.phone ?? '').toString();
  const purpose = ((params.purpose ?? 'login').toString()) as OtpPurpose;
  const debugCode = (params.debug ?? '').toString();

  const [code, setCode] = useState(debugCode);
  const [loading, setLoading] = useState(false);
  const [seconds, setSeconds] = useState(RESEND_SECONDS);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => setSeconds(s => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  const maskedPhone = phone.length >= 4 ? `${phone.slice(0, -3)}***` : phone;

  const verify = async () => {
    if (code.replace(/\s/g, '').length !== 4) {
      Alert.alert('تنبيه', 'أدخل الكود المكوّن من 4 أرقام.');
      return;
    }

    setLoading(true);

    try {
      const res = await authApi.verifyOtp(phone, code.replace(/\s/g, ''), purpose);
      if (!res.token || !res.driver) {
        Alert.alert('تنبيه', 'لا يمكن إكمال الدخول بهذه الطريقة. استخدم تسجيل الدخول بالبريد وكلمة المرور.');
        router.replace('/login');
        return;
      }
      await signIn({ token: res.token, role: 'driver', user: res.driver });
      router.replace('/(main)');
    } catch (e) {
      setCode('');
      Alert.alert('تنبيه', e instanceof ApiError ? e.message : 'كود التحقق غير صحيح.');
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    setResending(true);

    try {
      const res = await authApi.resendOtp(phone, purpose);
      if (res.debug_code) {
        setSeconds(RESEND_SECONDS);
        setCode(res.debug_code);
      }
      const debugMsg = res.debug_code ? `${tr('\n\nكود التحقق:', '\n\nVerification code:')} ${res.debug_code}` : '';
      Alert.alert('تم', `${tr('تم إعادة إرسال الكود.', 'Code resent.')}${debugMsg}`);
    } catch (e) {
      Alert.alert('تنبيه', e instanceof ApiError ? e.message : 'تعذر إعادة الإرسال.');
    } finally {
      setResending(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <AuthBackdrop />
      <Entrance delay={40} distance={12}>
        <View style={styles.logoRow}>
          <Logo width={110} variant="dark" />
        </View>
      </Entrance>

      <Entrance delay={110}>
        <Text style={styles.title}>أدخل كود التحقق</Text>
      </Entrance>
      <Entrance delay={160}>
        <Text style={styles.subtitle}>
          تم إرسال كود مكوّن من 4 أرقام إلى رقم{' '}
          <Text style={styles.phone}>{maskedPhone}</Text>
        </Text>
      </Entrance>

      {debugCode ? (
        <Entrance delay={200} distance={0}>
          <View style={styles.devBanner}>
            <Text style={styles.devBannerText}>
              كود التحقق للتجربة: {debugCode}
            </Text>
          </View>
        </Entrance>
      ) : null}

      <Entrance delay={260}>
        <OtpBoxes value={code} onChange={setCode} />
      </Entrance>

      <Entrance delay={320} distance={0}>
        {seconds > 0 ? (
          <Text style={styles.countdown}>
            إعادة الإرسال بعد 00:{seconds.toString().padStart(2, '0')}
          </Text>
        ) : (
          <Text onPress={resend} style={styles.resend}>
            {resending ? 'جارٍ الإرسال...' : 'إعادة إرسال الكود'}
          </Text>
        )}
      </Entrance>

      <View style={{ flex: 1 }} />

      <Entrance delay={380}>
        <AppButton title="تأكيد الكود" onPress={verify} loading={loading} style={styles.cta} />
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
    marginTop: 24,
    marginBottom: 34,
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
    lineHeight: 24,
    marginTop: 6,
  },
  phone: {
    fontFamily: fonts.bold,
    color: colors.dark,
  },
  devBanner: {
    alignSelf: 'center',
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginBottom: 8,
    marginTop: 14,
  },
  devBannerText: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.textGray,
    letterSpacing: 1,
    textAlign: 'center',
  },
  countdown: {
    alignSelf: 'center',
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.textGray,
  },
  resend: {
    alignSelf: 'center',
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.dark,
    textDecorationLine: 'underline',
  },
  cta: {
    marginBottom: 30,
  },
});