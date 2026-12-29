import React, { useMemo } from 'react';
import { Text as RNText, type TextProps as RNTextProps } from 'react-native';
import { useLanguage } from '../store/language';
import { chevBack, chevForward, directionFor, type Direction } from './direction';
import { directional } from './directionalStyles';
import { getLanguage, translate, tr, type Language } from './translate';

export { getLanguage, translate, tr, directional, chevBack, chevForward };
export type { Language, Direction };
export { useLanguage };

function translateChildren(node: React.ReactNode, lang: Language): React.ReactNode {
  if (typeof node === 'string') return translate(node, lang);
  if (typeof node === 'number' || typeof node === 'boolean' || node == null) return node;
  if (Array.isArray(node)) return node.map((child) => translateChildren(child, lang));
  return node;
}

/** react-native Text that automatically translates plain Arabic string children. */
export const Text = React.forwardRef<RNText, RNTextProps>(function I18nText(
  { children, ...rest },
  ref,
) {
  const { language } = useLanguage();
  return <RNText ref={ref} {...rest}>{translateChildren(children, language)}</RNText>;
});

/** Direction-aware layout helpers that flip cleanly between Arabic RTL and English LTR. */
export function useDirection(): Direction {
  const { isRTL } = useLanguage();
  return useMemo(() => directionFor(isRTL), [isRTL]);
}

