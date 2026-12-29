import React from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts } from '../theme';
import { Text, useDirection, translate, directional } from '../i18n';

type Props = {
  title: string;
  subtitle?: string;
  back?: boolean;
  right?: React.ReactNode;
  left?: React.ReactNode;
};

export default function ScreenHeader({ title, subtitle, back = true, right, left }: Props) {
  const router = useRouter();
  const dir = useDirection();

  return (
    <View style={[styles.row, { flexDirection: dir.rowReverse }]}>
      <View style={styles.side}>
        {left ??
          (back ? (
            <Pressable
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              hitSlop={10}
              style={styles.circle}>
              <Ionicons name={dir.chevronForward} size={22} color={colors.dark} />
            </Pressable>
          ) : (
            <View style={{ width: 38 }} />
          ))}
      </View>

      <View style={styles.middle}>
        <Text style={styles.title} numberOfLines={1}>
          {translate(title)}
        </Text>
        {!!subtitle && (
          <Text style={styles.subtitle} numberOfLines={1}>
            {translate(subtitle)}
          </Text>
        )}
      </View>

      <View style={styles.side}>{right ?? <View style={{ width: 38 }} />}</View>
    </View>
  );
}

const styles = directional({
  row: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  side: {
    width: 38,
    alignItems: 'center',
  },
  middle: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  title: {
    fontFamily: fonts.extraBold,
    fontSize: 18,
    color: colors.dark,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.textGray,
    textAlign: 'center',
    marginTop: 1,
  },
  circle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.divider,
  },
});
