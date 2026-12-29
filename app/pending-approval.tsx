import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import AppButton from '../src/components/AppButton';
import { adminApi, authApi, type Role } from '../src/api/endpoints';
import { ApiError } from '../src/api/client';
import { useAuth } from '../src/store/auth';
import { secureStorage } from '../src/utils/storage';
import { colors, fonts, radius } from '../src/theme';
import { Text, directional, tr } from '../src/i18n';

type PendingCredentials = {
  role: Role;
  email: string;
  password: string;
};

const POLL_MS = 8000;

/**
 * Waiting room shown after a driver or admin signs up.
 *
 * The backend rejects login with 403 while approval_status is `pending`. This
 * screen retries the stored email/password on a short interval so the account
 * opens automatically as soon as an admin accepts it.
 */
export default function PendingApproval() {
  const router = useRouter();
  const { signIn } = useAuth();
  const params = useLocalSearchParams<{ role?: string; email?: string }>();
  const role: Role = params.role === 'admin' ? 'admin' : 'driver';
  const email = params.email ?? '';

  const [status, setStatus] = useState<'pending' | 'rejected' | 'approved'>('pending');
  const [message, setMessage] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [lastChecked, setLastChecked] = useState<string | null>(null);
  const credentialsRef = useRef<PendingCredentials | null>(null);
  const checkingRef = useRef(false);

  const checkApproval = useCallback(async () => {
    const creds = credentialsRef.current;
    if (!creds || checkingRef.current) return;
    checkingRef.current = true;
    setChecking(true);

    try {
      if (creds.role === 'driver') {
        const res = await authApi.login(creds.email, creds.password);
        if (res.token && res.driver) {
          setStatus('approved');
          await secureStorage.deleteItem('tranzit_pending_login');
          await signIn({ token: res.token, role: 'driver', user: res.driver });
          router.replace('/(main)');
          return;
        }
      } else {
        const res = await adminApi.login(creds.email, creds.password);
        if (res.token && res.admin) {
          setStatus('approved');
          await secureStorage.deleteItem('tranzit_pending_login');
          await signIn({ token: res.token, role: 'admin', user: res.admin });
          router.replace('/admin');
          return;
        }
      }
      setStatus('pending');
      setMessage(null);
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.status === 403) {
          if (String(e.message).includes('رفض')) {
            setStatus('rejected');
            setMessage(e.message);
          } else {
            setStatus('pending');
            setMessage(null);
          }
        } else if (e.status === 0) {
          /* offline: keep waiting quietly */
        } else {
          setMessage(e.message);
        }
      }
    } finally {
      const now = new Date();
      setLastChecked(
        `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
      );
      checkingRef.current = false;
      setChecking(false);
    }
  }, [router, signIn]);

  useEffect(() => {
    (async () => {
      const raw = await secureStorage.getItem('tranzit_pending_login');
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as PendingCredentials;
          if (parsed.role === role && (!email || parsed.email === email)) {
            credentialsRef.current = parsed;
          }
        } catch {
          /* ignore */
        }
      }
      await checkApproval();
    })();
  }, [role, email, checkApproval]);

  useEffect(() => {
    if (status === 'rejected' || status === 'approved') return;
    const id = setInterval(() => void checkApproval(), POLL_MS);
    return () => clearInterval(id);
  }, [status, checkApproval]);

  const goLogin = async () => {
    await secureStorage.deleteItem('tranzit_pending_login');
    router.replace('/login');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.iconWrap}>
          <View style={styles.iconCircle}>
            {status === 'rejected' ? (
              <MaterialIcons name="cancel" size={42} color={colors.rose600} />
            ) : (
              <MaterialIcons name="hourglass-empty" size={42} color={colors.greenDark} />
            )}
          </View>
          {status === 'pending' && (
            <View style={styles.pulseDot}>
              <ActivityIndicator color={colors.white} size="small" />
            </View>
          )}
        </View>

        <Text style={styles.title}>
          {status === 'rejected' ? 'تم رفض طلب التسجيل' : 'بانتظار موافقة الإدارة'}
        </Text>
        <Text style={styles.subtitle}>
          {status === 'rejected'
            ? message ?? 'تواصل مع الإدارة لمعرفة السبب.'
            : role === 'admin'
              ? 'طلب حساب الإدارة خاصتك بانتظار اعتماد المدير الأول (عبد الرحمن). سيُفعّل حسابك تلقائياً فور الموافقة.'
              : 'تم استلام بياناتك ومستنداتك، وسيتم تفعيل حسابك فور اعتماده من لوحة الإدارة. لا تحتاج لإعادة التسجيل.'}
        </Text>

        <View style={styles.card}>
          <View style={styles.infoRow}>
            <MaterialIcons name="person-outline" size={18} color={colors.slate500} />
            <Text style={styles.infoLabel}>الحساب</Text>
            <Text style={styles.infoValue}>{role === 'admin' ? 'إدارة' : 'سائق'}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <MaterialIcons name="mail-outline" size={18} color={colors.slate500} />
            <Text style={styles.infoLabel}>البريد</Text>
            <Text style={styles.infoValue} numberOfLines={1}>
              {email || '—'}
            </Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <MaterialIcons
              name={status === 'rejected' ? 'cancel' : 'schedule'}
              size={18}
              color={status === 'rejected' ? colors.rose600 : colors.greenDark}
            />
            <Text style={styles.infoLabel}>الحالة</Text>
            <Text
              style={[
                styles.infoValue,
                { color: status === 'rejected' ? colors.rose600 : colors.greenDark },
              ]}>
              {status === 'rejected' ? 'مرفوض' : status === 'approved' ? 'معتمد' : 'قيد المراجعة'}
            </Text>
          </View>
        </View>

        {status === 'pending' && (
          <View style={styles.waitBox}>
            <ActivityIndicator color={colors.greenDark} size="small" />
            <Text style={styles.waitText}>
              نتحقق من الاعتماد تلقائياً{lastChecked ? ` • ${tr('آخر فحص', 'Last checked')} ${lastChecked}` : '...'}
            </Text>
          </View>
        )}

        {!!message && status === 'pending' && <Text style={styles.error}>{message}</Text>}

        {status === 'pending' && (
          <AppButton
            title="تحقق الآن من الاعتماد"
            onPress={checkApproval}
            loading={checking}
            style={styles.fullButton}
          />
        )}

        <Pressable onPress={goLogin} style={styles.loginRow}>
          <MaterialIcons name="login" size={16} color={colors.greenDark} />
          <Text style={styles.loginText}>العودة لتسجيل الدخول</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = directional({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 32,
  },
  iconWrap: { position: 'relative', marginBottom: 20 },
  iconCircle: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: colors.emerald50,
    borderWidth: 2,
    borderColor: colors.emerald200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.brand,
    borderWidth: 3,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: fonts.extraBold,
    fontSize: 22,
    color: colors.slate900,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.slate500,
    textAlign: 'center',
    lineHeight: 21,
    marginTop: 10,
    marginBottom: 24,
  },
  card: {
    width: '100%',
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  infoLabel: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.slate500,
    textAlign: 'right',
  },
  infoValue: {
    fontFamily: fonts.bold,
    fontSize: 13,
    color: colors.slate900,
    maxWidth: '55%',
    textAlign: 'right',
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 10,
  },
  waitBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.emerald50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.emerald200,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  waitText: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.greenDark,
  },
  error: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.rose600,
    textAlign: 'center',
    marginBottom: 12,
  },
  fullButton: { width: '100%' },
  loginRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 18,
  },
  loginText: {
    fontFamily: fonts.bold,
    fontSize: 13,
    color: colors.greenDark,
  },
});
