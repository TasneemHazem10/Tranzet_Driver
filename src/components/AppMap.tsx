import React from 'react';
import { Platform, View } from 'react-native';
import { colors, fonts, radius } from '../theme';
import { Text, directional } from '../i18n';

/**
 * `react-native-maps` ships a native-only implementation. Its barrel file pulls
 * in the Fabric codegen specs (`codegenNativeComponent`) at module scope, which
 * `react-native-web` does not provide — so a single static import anywhere in
 * the route tree takes the whole web render down with
 * "(0, _reactNativeWebDistIndex.codegenNativeComponent) is not a function".
 *
 * On native this module is a pass-through: the require runs eagerly and every
 * consumer sees the real `react-native-maps`. On web the require is never
 * executed, so the map package is never evaluated.
 */
type AnyProps = Record<string, any>;

const isNative = Platform.OS !== 'web';

const maps = isNative ? require('react-native-maps') : null;

function MapPlaceholder({ style, children }: AnyProps) {
  return (
    <View style={[styles.placeholder, style]}>
      <Text style={styles.placeholderText}>الخريطة غير متاحة على الويب</Text>
      {children}
    </View>
  );
}

function Hidden(_props: AnyProps) {
  return null;
}

export const MapView: React.ComponentType<AnyProps> = maps ? maps.default : MapPlaceholder;
export const Marker: React.ComponentType<AnyProps> = maps ? maps.Marker : Hidden;
export const Polyline: React.ComponentType<AnyProps> = maps ? maps.Polyline : Hidden;
export const PROVIDER_GOOGLE: unknown = maps ? maps.PROVIDER_GOOGLE : null;

export default MapView;

const styles = directional({
  placeholder: {
    alignItems: 'center',
    backgroundColor: colors.divider,
    borderRadius: radius.md,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  placeholderText: {
    color: colors.textGray,
    fontFamily: fonts.medium,
    fontSize: 13,
  },
});
