import React from 'react';
import {  } from 'react-native';
import { colors } from '../theme';
import { Text, directional } from '../i18n';

type Props = {
  width?: number;
  variant?: 'dark' | 'white';
  fallbackText?: boolean;
};

/** Text wordmark — identical to the customer app's logo. */
export default function Logo({ width = 120, variant = 'dark' }: Props) {
  const color = variant === 'dark' ? colors.dark : colors.white;
  return (
    <Text style={[styles.wordmark, { fontSize: width / 4.2, color }]}>{'TRANZET'}</Text>
  );
}

const styles = directional({
  wordmark: {
    letterSpacing: 6,
    fontWeight: '900',
    textAlign: 'center',
  },
});