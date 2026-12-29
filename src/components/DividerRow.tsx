import React from 'react';
import { View } from 'react-native';
import { Entrance } from './Motion';
import { fonts, useTheme, type ThemeColors } from '../theme';
import { Text, directional } from '../i18n';

type Props = {
  label?: string;
};

export default function DividerRow({ label = 'أو' }: Props) {
  const colors = useTheme();
  const styles = makeStyles(colors);
  return (
    <Entrance direction="fade" distance={0} delay={180}>
      <View style={styles.row}>
        <View style={styles.line} />
        <Text style={styles.text}>{label}</Text>
        <View style={styles.line} />
      </View>
    </Entrance>
  );
}

const makeStyles = (colors: ThemeColors) =>
  directional({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 18,
    gap: 12,
  },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  text: {
    color: colors.textGray,
    fontFamily: fonts.medium,
    fontSize: 14,
  },
});