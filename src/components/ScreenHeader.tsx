import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts } from '../theme';

type Props = {
  title: string;
  subtitle?: string;
  back?: boolean;
  right?: React.ReactNode;
  left?: React.ReactNode;
};

export default function ScreenHeader({ title, subtitle, back = true, right, left }: Props) {
  const router = useRouter();

  return (
    <View style={styles.row}>
      <View style={styles.side}>
        {left ??
          (back ? (
            <Pressable
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              hitSlop={10}
              style={styles.circle}>
              <Ionicons name="chevron-forward" size={22} color={colors.dark} />
            </Pressable>
          ) : (
            <View style={{ width: 38 }} />
          ))}
      </View>

      <View style={styles.middle}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {!!subtitle && (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>

      <View style={styles.side}>{right ?? <View style={{ width: 38 }} />}</View>
    </View>
  );
}

const styles = StyleSheet.create({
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
