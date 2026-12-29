import type { ImageStyle, TextStyle, ViewStyle } from 'react-native';
import { getLanguage } from './translate';

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

const cache = new WeakMap<object, Record<string, { ar: any; en: any }>>();

/**
 * Wraps a named style map so RTL-specific declarations (`row-reverse`,
 * `textAlign: 'right'`) flip automatically when the user picks English.
 * Works with plain style objects (React Native accepts them directly) and
 * keeps Arabic rendering byte-for-byte identical to the reference design.
 */
export function directional<T extends NamedStyles<T> | NamedStyles<any>>(
  styles: T | NamedStyles<T>,
): T {
  const target = styles as Record<string, any>;
  const resolved = cache.get(target) ?? {};
  cache.set(target, resolved);

  return new Proxy(target, {
    get(obj, prop) {
      if (typeof prop !== 'string') return undefined;
      const style = obj[prop];
      if (!style || typeof style !== 'object' || Array.isArray(style)) return style;

      let pair = resolved[prop];
      if (!pair) {
        const ar = { ...style };
        const en = { ...style };
        if (en.flexDirection === 'row-reverse') en.flexDirection = 'row';
        if (en.textAlign === 'right') en.textAlign = 'left';
        pair = { ar, en };
        resolved[prop] = pair;
      }
      return pair[getLanguage() === 'en' ? 'en' : 'ar'];
    },
  }) as T;
}
