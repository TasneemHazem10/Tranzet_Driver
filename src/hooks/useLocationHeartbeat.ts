import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import { authApi } from '../api/endpoints';

const HEARTBEAT_MS = 20000;

/**
 * Streams the driver's GPS position to the backend so the customer app's map
 * can follow them. Uses a foreground watch plus a slow heartbeat, because the
 * customer only needs a roughly-current dot, not turn-by-turn telemetry.
 *
 * Runs only while `enabled` — i.e. while the driver is online and signed in —
 * so we are not draining the battery of a driver who is off duty.
 */
export function useLocationHeartbeat(token: string | null, enabled: boolean) {
  const lastSent = useRef(0);
  const watch = useRef<Location.LocationSubscription | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const send = async (coords: Location.LocationObjectCoords) => {
      if (!token || !mounted.current) return;

      const now = Date.now();
      if (now - lastSent.current < 5000) return; // throttle bursts
      lastSent.current = now;

      try {
        await authApi.updateLocation(token, coords.latitude, coords.longitude);
      } catch {
        /* a dropped heartbeat is not worth surfacing to the driver */
      }
    };

    const start = async () => {
      if (!token || !enabled) return;

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted' || cancelled) return;

      try {
        const current = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        await send(current.coords);
      } catch {
        /* keep going; the watch below may still succeed */
      }

      if (cancelled) return;

      watch.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          distanceInterval: 50,
          timeInterval: HEARTBEAT_MS,
        },
        location => {
          if (AppState.currentState === 'active') void send(location.coords);
        },
      );
    };

    void start();

    return () => {
      cancelled = true;
      watch.current?.remove();
      watch.current = null;
    };
  }, [token, enabled]);
}
