import React from 'react';
import { type StyleProp, type TextStyle } from 'react-native';
import { Text } from '../i18n';

type Props = {
  /** Material Symbols Outlined ligature name, exactly as written in driver_app.html. */
  name: string;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
};

export default function Symbol({ name, size = 24, color, style }: Props) {
  return (
    <Text
      allowFontScaling={false}
      selectable={false}
      accessibilityElementsHidden
      importantForAccessibility="no"
      numberOfLines={1}
      style={[
        {
          fontFamily: 'MaterialSymbols_400Regular',
          fontSize: size,
          lineHeight: size,
          width: size,
          height: size,
          color,
          textAlign: 'center',
          writingDirection: 'ltr',
          includeFontPadding: false,
        },
        style,
      ]}>
      {name}
    </Text>
  );
}
