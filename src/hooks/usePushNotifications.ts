import { useEffect } from 'react';
import Constants from 'expo-constants';
import { useAuth } from '../store/auth';
import { authApi } from '../api/endpoints';

// Expo Go removed remote push notifications with SDK 53+. Guard the import so
// the app still boots in Expo Go (pushes no-op there) while working in a
// development/production build where TripNotifier can reach this device.
let NotificationsApi: typeof import('expo-notifications') | null = null;
let notificationsAvailable = true;

try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  NotificationsApi = require('expo-notifications') as typeof import('expo-notifications');
  NotificationsApi!.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
} catch {
  notificationsAvailable = false;
}

const Notifications = NotificationsApi;

/** Register the Expo push token with the shared Laravel backend once signed in. */
export function usePushNotifications() {
  const { token } = useAuth();

  useEffect(() => {
    if (!token || !notificationsAvailable || !Notifications) return;
    let alive = true;

    registerForPushNotificationsAsync()
      .then((pushToken) => {
        if (alive && pushToken) {
          return authApi.updatePushToken(token, pushToken);
        }
        return undefined;
      })
      .catch(() => {
        // Retry on next app launch if the device is offline.
      });

    const received = Notifications.addNotificationReceivedListener(() => {});
    const response = Notifications.addNotificationResponseReceivedListener(() => {});

    return () => {
      alive = false;
      received.remove();
      response.remove();
    };
  }, [token]);
}

async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (!Notifications) return null;

  const { isDevice } = await import('expo-device').catch(() => ({ isDevice: false }));
  if (!isDevice) return null;

  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') return null;

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.expoGoConfig?.extra?.eas?.projectId;

    const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
    return tokenData.data;
  } catch {
    return null;
  }
}
