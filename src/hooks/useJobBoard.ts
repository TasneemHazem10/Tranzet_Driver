import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { jobsApi, type JobBoardResponse, type Shipment } from '../api/endpoints';
import { ApiError } from '../api/client';

const POLL_MS = 4000;

export type JobBoardState = {
  requests: Shipment[];
  isOnline: boolean;
  hasActiveShipment: boolean;
  /** Shipment ids that arrived since the previous poll. */
  freshIds: number[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  /** Optimistically drop a request the driver just dismissed. */
  removeLocal: (code: string) => void;
};

/**
 * Polls the driver's job board.
 *
 * The backend has no websockets or push — a shipment the customer creates
 * appears as `pending` and the next poll picks it up. The endpoint returns
 * `newest_id`, which we diff against the previous maximum to know which rows
 * are brand new, so the UI can highlight (and ring for) only those.
 *
 * Polling pauses when the app is backgrounded: there is no point waking the
 * radio for a board the driver cannot see, and `last_seen_at` would go stale.
 */
export function useJobBoard(token: string | null, enabled: boolean): JobBoardState {
  const [requests, setRequests] = useState<Shipment[]>([]);
  const [isOnline, setIsOnline] = useState(false);
  const [hasActiveShipment, setHasActiveShipment] = useState(false);
  const [freshIds, setFreshIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const lastMaxId = useRef(0);
  const inFlight = useRef(false);
  const mounted = useRef(true);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const fetchOnce = useCallback(async () => {
    if (!token || inFlight.current) return;

    inFlight.current = true;
    try {
      const res: JobBoardResponse = await jobsApi.list(token);

      if (!mounted.current) return;

      const ids = res.requests.map(r => r.id);
      const currentMax = ids.length > 0 ? Math.max(...ids) : 0;

      // Only treat ids above the previous watermark as new, and skip the very
      // first poll so a fresh login does not flash every open request.
      if (lastMaxId.current > 0) {
        const fresh = ids.filter(id => id > lastMaxId.current);
        if (fresh.length > 0) setFreshIds(fresh);
      }

      lastMaxId.current = currentMax;

      setRequests(res.requests);
      setIsOnline(res.is_online);
      setHasActiveShipment(res.has_active_shipment);
      setError(null);
    } catch (e) {
      if (!mounted.current) return;
      // A silent poll failure should not blank the board the driver is using.
      setError(e instanceof ApiError ? e.message : 'تعذر تحديث الطلبات.');
    } finally {
      inFlight.current = false;
      if (mounted.current) setLoading(false);
    }
  }, [token]);

  const refresh = useCallback(async () => {
    // A manual pull-to-refresh should always re-baseline the watermark so the
    // driver does not get a burst of "new" badges for rows they can already see.
    lastMaxId.current = 0;
    await fetchOnce();
  }, [fetchOnce]);

  const removeLocal = useCallback((code: string) => {
    setRequests(prev => prev.filter(r => r.tracking_code !== code));
  }, []);

  useEffect(() => {
    mounted.current = true;

    if (!token || !enabled) {
      setLoading(false);
      return () => {
        mounted.current = false;
      };
    }

    void fetchOnce();

    const interval = setInterval(() => {
      if (AppState.currentState === 'active') void fetchOnce();
    }, POLL_MS);

    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active' && enabledRef.current) void fetchOnce();
    });

    return () => {
      mounted.current = false;
      clearInterval(interval);
      subscription.remove();
    };
  }, [token, enabled, fetchOnce]);

  // Clear the "new" highlight a few seconds after it is raised.
  useEffect(() => {
    if (freshIds.length === 0) return;
    const timer = setTimeout(() => setFreshIds([]), 12000);
    return () => clearTimeout(timer);
  }, [freshIds]);

  return {
    requests,
    isOnline,
    hasActiveShipment,
    freshIds,
    loading,
    error,
    refresh,
    removeLocal,
  };
}
