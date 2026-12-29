import { Alert as RNAlert, Platform } from 'react-native';
import { translate } from '../i18n/translate';

type AlertButton = {
  text: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
};

const web = typeof globalThis !== 'undefined' ? (globalThis as Record<string, unknown>) : {};

function webAlert(title: string, message?: string, buttons?: AlertButton[]) {
  const text = message ? `${title}\n\n${message}` : title;
  if (buttons && buttons.length) {
    const action = [...buttons].reverse().find((b) => b.style !== 'cancel');
    if (typeof web.confirm === 'function') {
      const ok = (web.confirm as (m?: string) => boolean)(text);
      if (ok) action?.onPress?.();
    }
    return;
  }
  if (typeof web.alert === 'function') {
    (web.alert as (m?: string) => void)(text);
  }
}

/**
 * react-native-web's Alert is a silent no-op, so wires and confirms are
 * invisible on the web. Fall back to window.alert/confirm while keeping the
 * exact react-native call signature on native.
 */
export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[]): void {
    const t = translate(title);
    const m = message ? translate(message) : undefined;
    const b = buttons?.map((item) => ({ ...item, text: translate(item.text) }));
    if (Platform.OS === 'web') {
      webAlert(t, m, b);
      return;
    }
    RNAlert.alert(t, m, b as never);
  },
};