import { I18nManager } from 'react-native';

/**
 * react-native-web's I18nManager exposes only readonly flags, so the native
 * mutators are missing during Metro's SSR/export pass. Guard each call.
 */
export function configureRTLPolicy(): void {
  if (typeof I18nManager?.allowRTL === 'function') I18nManager.allowRTL(true);
  if (typeof I18nManager?.swapLeftAndRightInRTL === 'function') {
    // Keep 'left'/'right' physical so RTL styles aren't mirrored twice.
    I18nManager.swapLeftAndRightInRTL(false);
  }
}

export function applyNativeDirection(rtl: boolean): void {
  configureRTLPolicy();
  if (typeof I18nManager?.forceRTL === 'function') I18nManager.forceRTL(rtl);
}
