import React from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors, fonts } from '../theme';
import { Text, directional } from '../i18n';

const RADIUS = 15.9155; // circumference of 100 units, as in the design's SVG

export default function SpeedGauge({ value, percent }: { value: string; percent: number }) {
  return (
    <View style={styles.box}>
      <Svg width={44} height={44} viewBox="0 0 36 36" style={styles.svg}>
        <Circle cx={18} cy={18} r={RADIUS} fill="none" stroke={colors.slate200} strokeWidth={3.5} />
        <Circle
          cx={18}
          cy={18}
          r={RADIUS}
          fill="none"
          stroke={colors.green}
          strokeWidth={3.5}
          strokeLinecap="round"
          strokeDasharray={`${Math.min(Math.max(percent, 0.1), 100)}, 100`}
        />
      </Svg>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = directional({
  box: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  svg: { position: 'absolute', transform: [{ rotate: '-90deg' }] },
  value: { fontFamily: fonts.black, fontSize: 15, color: colors.slate900 },
});
