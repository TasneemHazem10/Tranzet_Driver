import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { secureStorage } from '../utils/storage';
import {
  adminApi,
  authApi,
  type Admin,
  type Driver,
  type Role,
  type Shipment,
} from '../api/endpoints';

/**
 * Sessions live under their own key namespace. The customer app uses
 * `tranzit_token`; this app uses a role-scoped session so the two apps never
 * send each other's Sanctum token to the wrong endpoints.
 */
const SESSION_KEY = 'tranzit_driver_session';
const LEGACY_TOKEN_KEY = 'tranzit_driver_token';
const ONBOARDING_KEY = 'tranzit_driver_seen_onboarding';

type Session = {
  token: string;
  role: Role;
  user: Driver | Admin;
};

type AuthContextValue = {
  role: Role | null;
  driver: Driver | null;
  admin: Admin | null;
  token: string | null;
  loading: boolean;
  seenOnboarding: boolean;
  /** Live trip, hydrated on boot and refreshed by the poller. */
  activeShipment: Shipment | null;
  unreadNotifications: number;
  setDriver: (driver: Driver) => void;
  setAdmin: (admin: Admin) => void;
  setActiveShipment: (shipment: Shipment | null) => void;
  setUnreadNotifications: (count: number) => void;
  signIn: (session: Session, activeShipment?: Shipment | null) => Promise<void>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
  markOnboardingSeen: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue>({
  role: null,
  driver: null,
  admin: null,
  token: null,
  loading: true,
  seenOnboarding: false,
  activeShipment: null,
  unreadNotifications: 0,
  setDriver: () => {},
  setAdmin: () => {},
  setActiveShipment: () => {},
  setUnreadNotifications: () => {},
  signIn: async () => {},
  signOut: async () => {},
  refreshSession: async () => {},
  markOnboardingSeen: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [role, setRole] = useState<Role | null>(null);
  const [driver, setDriver] = useState<Driver | null>(null);
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [seenOnboarding, setSeenOnboarding] = useState(false);
  const [activeShipment, setActiveShipment] = useState<Shipment | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const hydrate = useCallback(async (session: Session) => {
    if (session.role === 'admin') {
      const { admin: me } = await adminApi.me(session.token);
      setRole('admin');
      setAdmin(me);
      setDriver(null);
      setToken(session.token);
      return;
    }

    const { driver: me, active_shipment, unread_notifications } = await authApi.me(
      session.token,
    );
    setRole('driver');
    setDriver(me);
    setAdmin(null);
    setToken(session.token);
    setActiveShipment(active_shipment);
    setUnreadNotifications(unread_notifications);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const [rawSession, storedSeen, legacyToken] = await Promise.all([
          secureStorage.getItem(SESSION_KEY),
          secureStorage.getItem(ONBOARDING_KEY),
          secureStorage.getItem(LEGACY_TOKEN_KEY),
        ]);

        if (storedSeen === '1') setSeenOnboarding(true);

        let session: Session | null = null;
        if (rawSession) {
          try {
            session = JSON.parse(rawSession) as Session;
          } catch {
            session = null;
          }
        } else if (legacyToken) {
          // Upgrade an older driver-only install without losing the session.
          session = { token: legacyToken, role: 'driver', user: {} as Driver };
          await secureStorage.deleteItem(LEGACY_TOKEN_KEY);
        }

        if (session?.token) {
          try {
            await hydrate(session);
          } catch {
            await secureStorage.deleteItem(SESSION_KEY);
          }
        }
      } catch {
        await secureStorage.deleteItem(SESSION_KEY);
      } finally {
        setLoading(false);
      }
    })();
  }, [hydrate]);

  const signIn = useCallback(
    async (session: Session, shipment: Shipment | null = null) => {
      await secureStorage.setItem(SESSION_KEY, JSON.stringify(session));
      setToken(session.token);
      setRole(session.role);
      if (session.role === 'admin') {
        setAdmin(session.user as Admin);
        setDriver(null);
      } else {
        setDriver(session.user as Driver);
        setAdmin(null);
        setActiveShipment(shipment);
      }
      // Keep the session fresh with the authoritative server payload.
      try {
        await hydrate(session);
      } catch {
        /* keep the just-signed-in payload as a fallback */
      }
    },
    [hydrate],
  );

  const signOut = useCallback(async () => {
    if (token) {
      await (role === 'admin' ? adminApi.logout(token) : authApi.logout(token)).catch(
        () => {},
      );
    }
    await secureStorage.deleteItem(SESSION_KEY);
    await secureStorage.deleteItem(LEGACY_TOKEN_KEY);
    setToken(null);
    setRole(null);
    setDriver(null);
    setAdmin(null);
    setActiveShipment(null);
    setUnreadNotifications(0);
  }, [token, role]);

  const refreshSession = useCallback(async () => {
    if (!token || !role) return;
    try {
      await hydrate({ token, role, user: (role === 'admin' ? admin : driver)! });
    } catch {
      await signOut();
    }
  }, [token, role, admin, driver, hydrate, signOut]);

  const markOnboardingSeen = useCallback(async () => {
    await secureStorage.setItem(ONBOARDING_KEY, '1');
    setSeenOnboarding(true);
  }, []);

  const value = useMemo(
    () => ({
      role,
      driver,
      admin,
      token,
      loading,
      seenOnboarding,
      activeShipment,
      unreadNotifications,
      setDriver,
      setAdmin,
      setActiveShipment,
      setUnreadNotifications,
      signIn,
      signOut,
      refreshSession,
      markOnboardingSeen,
    }),
    [
      role,
      driver,
      admin,
      token,
      loading,
      seenOnboarding,
      activeShipment,
      unreadNotifications,
      signIn,
      signOut,
      refreshSession,
      markOnboardingSeen,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
