import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export function isWeb(): boolean {
  return Platform.OS === 'web';
}

function webStorage(): { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void; removeItem: (k: string) => void } | null {
  if (!isWeb()) return null;
  try {
    const g = globalThis as Record<string, unknown>;
    const ls = g.localStorage as { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void; removeItem: (k: string) => void } | undefined;
    return ls ?? null;
  } catch {
    return null;
  }
}

/**
 * expo-secure-store has no web implementation (its web module is an empty
 * object), so auth sessions would break any web flow. Keep SecureStore on
 * native and fall back to localStorage on the web.
 */
const webStore = webStorage();

export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    if (webStore) {
      try {
        return webStore.getItem(key);
      } catch {
        return null;
      }
    }
    try {
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },
  async setItem(key: string, value: string): Promise<void> {
    if (webStore) {
      try {
        webStore.setItem(key, value);
      } catch {
        /* ignore quota/private-mode errors */
      }
      return;
    }
    await SecureStore.setItemAsync(key, value);
  },
  async deleteItem(key: string): Promise<void> {
    if (webStore) {
      try {
        webStore.removeItem(key);
      } catch {
        /* ignore */
      }
      return;
    }
    await SecureStore.deleteItemAsync(key).catch(() => {});
  },
};