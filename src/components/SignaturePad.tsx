import React from 'react';
import { Modal, Pressable, View } from 'react-native';
import { Alert } from '../utils/rn';
import { SafeAreaView } from 'react-native-safe-area-context';
import Signature from 'react-native-signature-canvas';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radius } from '../theme';
import { Text, directional } from '../i18n';

/**
 * Full-screen signature capture.
 *
 * Wraps `react-native-signature-canvas`'s in-canvas Confirm button so the
 * driver app captures evidence the same way the customer app already does:
 * `onOK` hands back a base64 data URL that is uploaded as `signature_image`.
 */
type Props = {
  visible: boolean;
  onClose: () => void;
  onSigned: (dataUrl: string) => void;
};

export default function SignaturePad({ visible, onClose, onSigned }: Props) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.headerRow}>
          <Pressable onPress={onClose} style={styles.circle}>
            <Ionicons name="close" size={22} color={colors.dark} />
          </Pressable>
          <Text style={styles.title}>توقيع العميل</Text>
          <View style={{ width: 38 }} />
        </View>

        <Text style={styles.hint}>
          اطلب من العميل التوقيع داخل الإطار ثم اضغط «تأكيد».
        </Text>

        <View style={styles.padWrap}>
          <Signature
            onOK={data => onSigned(data)}
            onEmpty={() => Alert.alert('تنبيه', 'لم يتم التوقيع بعد.')}
            descriptionText="وقّع داخل الإطار"
            clearText="مسح"
            confirmText="تأكيد"
            penColor={colors.dark}
            backgroundColor={colors.background}
            autoClear
            webStyle={PAD_STYLE}
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const PAD_STYLE = `
.pad {
  width: 100%;
  height: 100%;
  border: none;
}
.m-signature-pad--footer .button.clear,
.m-signature-pad--footer .button.save {
  font-family: -apple-system, sans-serif;
}`;

const styles = directional({
  safe: {
    flex: 1,
    backgroundColor: colors.white,
    paddingHorizontal: 20,
  },
  headerRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
  },
  circle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: fonts.extraBold,
    fontSize: 18,
    color: colors.dark,
  },
  hint: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textGray,
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 14,
  },
  padWrap: {
    flex: 1,
    overflow: 'hidden',
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    marginBottom: 24,
  },
});
