import React, { useState } from 'react';
import { ActivityIndicator, Image, Pressable, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { MaterialIcons } from '@expo/vector-icons';
import { Alert } from '../utils/rn';
import type { UploadFile } from '../utils/uploads';
import { colors, fonts } from '../theme';
import { Text, directional } from '../i18n';

const MAX_DOC_BYTES = 5 * 1024 * 1024;

type Props = {
  label: string;
  hint?: string;
  placeholder: string;
  value: string;
  onValueChange: (value: string) => void;
  file?: UploadFile;
  onFileChange: (file?: UploadFile) => void;
  keyboardType?: 'default' | 'number-pad';
};

/**
 * A document field that can be filled by typing an ID/license number OR by
 * taking a photo / uploading a picture of the document.
 */
export default function DocPicker({
  label,
  hint,
  placeholder,
  value,
  onValueChange,
  file,
  onFileChange,
  keyboardType = 'default',
}: Props) {
  const [busy, setBusy] = useState(false);

  const handleAsset = (asset: ImagePicker.ImagePickerAsset | undefined) => {
    if (!asset) return;
    if (asset.fileSize && asset.fileSize > MAX_DOC_BYTES) {
      Alert.alert('صورة كبيرة جداً', 'الحد الأقصى لحجم صورة المستند ٥ ميجابايت.');
      return;
    }
    onFileChange({
      uri: asset.uri,
      name: asset.fileName ?? `${Date.now()}.jpg`,
      type: asset.mimeType ?? 'image/jpeg',
    });
  };

  const takePhoto = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('إذن الكاميرا', 'اسمح بالوصول للكاميرا لالتقاط صورة المستند.');
        return;
      }
      setBusy(true);
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.6,
        allowsEditing: true,
      });
      if (!result.canceled) handleAsset(result.assets[0]);
    } catch {
      Alert.alert('تعذر فتح الكاميرا', 'يمكنك رفع صورة من المعرض بدلاً من ذلك.');
    } finally {
      setBusy(false);
    }
  };

  const pickFromLibrary = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('إذن المعرض', 'اسمح بالوصول للمعرض لرفع صورة المستند.');
        return;
      }
      setBusy(true);
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.6,
        allowsEditing: true,
      });
      if (!result.canceled) handleAsset(result.assets[0]);
    } catch {
      Alert.alert('تعذر فتح المعرض', 'حاول مرة أخرى.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>{label}</Text>
          {!!hint && <Text style={styles.hint}>{hint}</Text>}
        </View>
        {file && (
          <Pressable onPress={() => onFileChange(undefined)} style={styles.remove}>
            <MaterialIcons name="close" size={14} color={colors.rose700} />
          </Pressable>
        )}
      </View>

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={colors.textLight}
          value={value}
          onChangeText={onValueChange}
          keyboardType={keyboardType}
          autoCapitalize="none"
          textAlign="right"
        />
        {file && (
          <Image source={{ uri: file.uri }} style={styles.thumb} resizeMode="cover" />
        )}
      </View>

      <View style={styles.actions}>
        <Pressable style={styles.actionBtn} onPress={takePhoto} disabled={busy}>
          {busy ? (
            <ActivityIndicator size="small" color={colors.greenDark} />
          ) : (
            <>
              <MaterialIcons name="photo-camera" size={17} color={colors.greenDark} />
              <Text style={styles.actionText}>التقاط صورة</Text>
            </>
          )}
        </Pressable>
        <Pressable style={[styles.actionBtn, styles.uploadBtn]} onPress={pickFromLibrary} disabled={busy}>
          <MaterialIcons name="image" size={17} color={colors.slate700} />
          <Text style={[styles.actionText, styles.uploadText]}>رفع صورة</Text>
        </Pressable>
        {file && (
          <View style={styles.attached}>
            <MaterialIcons name="check-circle" size={15} color={colors.greenDark} />
            <Text style={styles.attachedText}>مرفقة</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = directional({
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  label: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.slate900,
    textAlign: 'right',
  },
  hint: {
    fontFamily: fonts.regular,
    fontSize: 11,
    color: colors.slate500,
    textAlign: 'right',
    marginTop: 2,
  },
  remove: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.rose50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  input: {
    flex: 1,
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
  thumb: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.emerald50,
    borderWidth: 1,
    borderColor: colors.emerald200,
  },
  uploadBtn: {
    backgroundColor: colors.slate100,
    borderColor: colors.border,
  },
  actionText: {
    fontFamily: fonts.bold,
    fontSize: 12,
    color: colors.greenDark,
  },
  uploadText: {
    color: colors.slate700,
  },
  attached: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginStart: 'auto',
  },
  attachedText: {
    fontFamily: fonts.bold,
    fontSize: 11,
    color: colors.greenDark,
  },
});
