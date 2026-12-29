import React from 'react';
import { View } from 'react-native';
import { colors, fonts, radius } from '../theme';
import { Text, directional } from '../i18n';

type Props = {
  label: string;
  color?: string;
  small?: boolean;
};

export default function StatusPill({ label, color = colors.dark, small }: Props) {
  return (
    <View
      style={[
        styles.pill,
        small && styles.pillSmall,
        { backgroundColor: `${color}1F`, borderColor: `${color}33` },
      ]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.label, { color }, small && styles.labelSmall]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = directional({
  pill: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  pillSmall: {
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  label: {
    fontFamily: fonts.bold,
    fontSize: 12,
  },
  labelSmall: {
    fontSize: 11,
  },
});
