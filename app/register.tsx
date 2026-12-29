import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';
import { MaterialIcons } from '@expo/vector-icons';
import AppButton from '../src/components/AppButton';
import FormField from '../src/components/FormField';
import DocPicker from '../src/components/DocPicker';
import { authApi } from '../src/api/endpoints';
import { ApiError } from '../src/api/client';
import { secureStorage } from '../src/utils/storage';
import { Alert } from '../src/utils/rn';
import type { UploadFile } from '../src/utils/uploads';
import { colors, fonts, radius } from '../src/theme';
import { Text, directional, tr } from '../src/i18n';

type FormValues = {
  name: string;
  phone: string;
  email: string;
  password: string;
  password_confirmation: string;
};

type DocState = {
  text: string;
  file?: UploadFile;
};

const EMPTY_DOC: DocState = { text: '' };

/** Driver signup: personal info + three documents (typed or photographed). */
export default function Register() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const { control, handleSubmit } = useForm<FormValues>({
    defaultValues: {
      name: '',
      phone: '',
      email: '',
      password: '',
      password_confirmation: '',
    },
  });

  const [nationalId, setNationalId] = useState<DocState>(EMPTY_DOC);
  const [driverLicense, setDriverLicense] = useState<DocState>(EMPTY_DOC);
  const [carLicense, setCarLicense] = useState<DocState>(EMPTY_DOC);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    if (values.password !== values.password_confirmation) {
      const msg = 'كلمتا المرور غير متطابقتين.';
      setFormError(msg);
      Alert.alert('بيانات التسجيل', msg);
      return;
    }

    const docs = [
      { label: 'رقم الهوية الوطنية', doc: nationalId },
      { label: 'رخصة القيادة', doc: driverLicense },
      { label: 'رخصة العربية', doc: carLicense },
    ];
    const missing = docs.find((d) => !d.doc.text.trim() && !d.doc.file);
    if (missing) {
      const msg = `${tr('أدخل رقم أو ارفع صورة', 'Enter the number or upload a photo of')} ${missing.label}.`;
      setFormError(msg);
      Alert.alert('المستندات', msg);
      return;
    }

    setLoading(true);
    try {
      const email = values.email.trim().toLowerCase();
      await authApi.register({
        name: values.name.trim(),
        phone: values.phone.trim(),
        email,
        password: values.password,
        password_confirmation: values.password_confirmation,
        national_id: nationalId.text.trim() || undefined,
        driver_license_number: driverLicense.text.trim() || undefined,
        car_license_number: carLicense.text.trim() || undefined,
        documents: {
          national_id_doc: nationalId.file,
          license: driverLicense.file,
          registration: carLicense.file,
        },
      });

      await secureStorage.setItem(
        'tranzit_pending_login',
        JSON.stringify({ role: 'driver', email, password: values.password }),
      );

      router.replace({
        pathname: '/pending-approval',
        params: { role: 'driver', email },
      });
    } catch (e) {
      const message =
        e instanceof ApiError
          ? Object.values(e.fieldErrors ?? {})[0]?.[0] ?? e.message
          : 'تعذر إرسال طلب التسجيل.';
      setFormError(message);
      Alert.alert('التسجيل', message);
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
          <Pressable
            onPress={() => router.back()}
            style={styles.backBtn}
            hitSlop={8}>
            <MaterialIcons name="arrow-back" size={22} color={colors.slate900} />
          </Pressable>

          <View style={styles.heading}>
            <View style={styles.logoBadge}>
              <MaterialIcons name="local-shipping" size={26} color={colors.white} />
            </View>
            <Text style={styles.title}>طلب تسجيل سائق</Text>
            <Text style={styles.subtitle}>
              أدخل بياناتك ومستنداتك، وسيتم تفعيل حسابك بعد موافقة الإدارة
            </Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>البيانات الشخصية</Text>
            <View style={styles.card}>
              <Text style={styles.label}>الاسم الكامل</Text>
              <FormField
                control={control}
                name="name"
                placeholder="مثال: محمد أحمد"
                icon="person-outline"
                rules={{ required: 'أدخل الاسم الكامل' }}
              />

              <Text style={styles.label}>رقم الهاتف</Text>
              <FormField
                control={control}
                name="phone"
                placeholder="01xxxxxxxxx"
                icon="call-outline"
                keyboardType="phone-pad"
                rules={{
                  required: 'أدخل رقم الهاتف',
                  pattern: { value: /^[0-9+\s-]{8,15}$/, message: 'رقم هاتف غير صحيح' },
                }}
              />

              <Text style={styles.label}>البريد الإلكتروني</Text>
              <FormField
                control={control}
                name="email"
                placeholder="driver@tranzit.app"
                icon="mail-outline"
                keyboardType="email-address"
                rules={{
                  required: 'أدخل البريد الإلكتروني',
                  pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'بريد إلكتروني غير صحيح' },
                }}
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
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>المستندات</Text>
            <Text style={styles.sectionHint}>
              اكتب الرقم أو التقط صورة / ارفع صورة لكل مستند
            </Text>

            <DocPicker
              label="البطاقة الوطنية (الرقم القومي)"
              hint="الرقم القومي أو صورة البطاقة"
              placeholder="رقم الهوية الوطنية"
              value={nationalId.text}
              onValueChange={(text) => setNationalId((prev) => ({ ...prev, text }))}
              file={nationalId.file}
              onFileChange={(file) => setNationalId((prev) => ({ ...prev, file }))}
              keyboardType="number-pad"
            />

            <DocPicker
              label="رخصة القيادة (الرخصة)"
              hint="رقم الرخصة أو صورة الرخصة"
              placeholder="رقم رخصة القيادة"
              value={driverLicense.text}
              onValueChange={(text) => setDriverLicense((prev) => ({ ...prev, text }))}
              file={driverLicense.file}
              onFileChange={(file) => setDriverLicense((prev) => ({ ...prev, file }))}
            />

            <DocPicker
              label="رخصة العربية (رخصة المركبة)"
              hint="رقم لوحة/رخصة العربية أو صورتها"
              placeholder="رقم رخصة العربية"
              value={carLicense.text}
              onValueChange={(text) => setCarLicense((prev) => ({ ...prev, text }))}
              file={carLicense.file}
              onFileChange={(file) => setCarLicense((prev) => ({ ...prev, file }))}
            />
          </View>

          {!!formError && <Text style={styles.error}>{formError}</Text>}

          <AppButton
            title="إرسال طلب التسجيل"
            onPress={onSubmit}
            loading={loading}
            size="lg"
            style={styles.fullButton}
          />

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
  scroll: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 40 },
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
  heading: { alignItems: 'center', marginBottom: 20 },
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
  section: { marginBottom: 18 },
  sectionTitle: {
    fontFamily: fonts.bold,
    fontSize: 15,
    color: colors.slate900,
    textAlign: 'right',
    marginBottom: 10,
  },
  sectionHint: {
    fontFamily: fonts.medium,
    fontSize: 11,
    color: colors.slate500,
    textAlign: 'right',
    marginBottom: 10,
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
    textAlign: 'center',
    marginBottom: 8,
  },
  fullButton: { width: '100%', marginTop: 6 },
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 18,
  },
  switchText: { fontFamily: fonts.medium, fontSize: 13, color: colors.slate500 },
  switchLink: { fontFamily: fonts.bold, fontSize: 13, color: colors.greenDark },
});
