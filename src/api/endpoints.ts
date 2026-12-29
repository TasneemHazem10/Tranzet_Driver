import { request } from './client';
import { appendFile, type UploadFile } from '../utils/uploads';

/* ------------------------------------------------------------------ */
/* Shared types                                                        */
/* ------------------------------------------------------------------ */

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

/** Offer vocabulary shared with the Laravel backend and the customer app. */
export type OfferStatus = 'pending' | 'accepted' | 'declined';

export type Role = 'driver' | 'admin';

export type Admin = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  approval_status: ApprovalStatus;
  approved_at: string | null;
  is_first_admin: boolean;
  can_approve_admins: boolean;
  rejection_reason: string | null;
  created_at: string | null;
};

export type AdminStats = {
  pending_drivers: number;
  approved_drivers: number;
  pending_admins: number;
  pending_offers: number;
  active_shipments: number;
};

export type AdminOffer = {
  id: number;
  price: number;
  note: string | null;
  status: OfferStatus;
  created_at: string | null;
  driver: {
    id: number;
    name: string;
    phone: string;
    vehicle_type: string;
    vehicle_plate: string;
  };
  shipment: {
    id: number;
    tracking_code: string;
    status: string;
    price: number;
    pickup_address: string;
    dropoff_address: string;
  } | null;
};

export type AdminDashboardResponse = {
  admin: Admin;
  stats: AdminStats;
  pending_drivers: Driver[];
  approved_drivers: Driver[];
  pending_admins: Admin[];
  offers: AdminOffer[];
};

export type DriverOffer = {
  id: number;
  price: number;
  status: OfferStatus;
};

export type OfferRequest = Shipment & { my_offer: DriverOffer | null };

export type Driver = {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  phone_verified_at: string | null;
  national_id: string | null;
  driver_license_number: string | null;
  car_license_number: string | null;
  rating_avg: number;
  rating_count: number;
  total_trips: number;
  balance: number;
  vehicle_type: string;
  vehicle_model: string | null;
  vehicle_year: string | null;
  vehicle_plate: string;
  vehicle_capacity: string | null;
  photo_url: string | null;
  license_url: string | null;
  national_id_url: string | null;
  insurance_url: string | null;
  registration_url: string | null;
  lat: number | null;
  lng: number | null;
  status: 'available' | 'busy' | 'offline' | 'on_trip';
  is_online: boolean;
  approval_status: ApprovalStatus;
  approved_at: string | null;
  rejection_reason: string | null;
  last_seen_at: string | null;
};

export type TripStatus =
  | 'pending'
  | 'assigned'
  | 'picked_up'
  | 'in_transit'
  | 'delivered'
  | 'canceled';

export type ShipmentStatusRow = {
  id: number;
  status: string;
  note: string | null;
  occurred_at: string;
};

export type Customer = {
  id: number | null;
  name: string;
  phone: string | null;
};

export type Shipment = {
  id: number;
  tracking_code: string;
  status: TripStatus;
  pickup_address: string;
  pickup_lat: number | null;
  pickup_lng: number | null;
  dropoff_address: string;
  dropoff_lat: number | null;
  dropoff_lng: number | null;
  package_type: 'small' | 'medium' | 'large';
  payment_method: number;
  scheduled_at: string | null;
  price: number;
  earnings: number;
  /** Only sent to the driver the trip is assigned to. */
  delivery_code: string | null;
  vehicle_type: 'trike' | 'small_car' | 'van' | 'truck' | null;
  weight_kg: number | null;
  payment_status: 'pending' | 'paid' | 'refunded' | null;
  trip_km: number | null;
  notes: string | null;
  delivered_at: string | null;
  created_at: string;
  proof_photo_url: string | null;
  signature_url: string | null;
  statuses: ShipmentStatusRow[];
  customer: Customer;
  driver: {
    id: number;
    name: string;
    phone: string;
    rating_avg: number;
    total_trips: number;
    vehicle_type: string;
    vehicle_plate: string;
    lat: number | null;
    lng: number | null;
  } | null;
  /** Straight-line km from the driver's last known position to pickup. */
  distance_km: number | null;
};

export type OtpResponse = {
  message: string;
  needs_otp?: boolean;
  phone?: string;
  debug_code?: string | null;
};

export type AuthResponse = {
  message: string;
  token?: string;
  driver?: Driver;
  approval_status?: ApprovalStatus;
  rejection_reason?: string | null;
  needs_otp?: boolean;
};

export type MeResponse = {
  driver: Driver;
  active_shipment: Shipment | null;
  unread_notifications: number;
};

export type JobBoardResponse = {
  requests: Shipment[];
  /** Lets the app tell a brand new request apart from ones already shown. */
  newest_id: number;
  is_online: boolean;
  has_active_shipment: boolean;
  server_time: string;
};

export type TripListResponse = {
  shipments: Shipment[];
  active_shipment: Shipment | null;
};

export type ActionResponse = {
  message: string;
  shipment: Shipment;
  /** 0 when the customer app had already completed the trip. */
  earnings?: number;
};

export type Message = {
  id: number;
  body: string;
  is_from_driver: boolean;
  shipment_id?: number | null;
  read_at?: string | null;
  created_at: string;
};

export type DriverNotification = {
  id: number;
  title: string;
  body: string;
  type: string;
  is_read: boolean;
  data: {
    shipment_id?: number;
    tracking_code?: string;
    amount?: number;
    user_id?: number;
  } | null;
  created_at: string;
};

export type DriverWalletTransaction = {
  id: number;
  type: 'earning' | 'bonus' | 'payout';
  amount: number | string;
  description: string | null;
  reference: string | null;
  created_at: string;
};

export type EarningsSummary = {
  balance: number;
  today: number;
  week: number;
  month: number;
  total_trips: number;
  delivered_trips: number;
  canceled_trips: number;
  rating_avg: number;
  rating_count: number;
  /** Driver's share ratio (0.7 = 70%), rendered as a percentage in the UI. */
  share_per_trip: number;
};

export type DriverRating = {
  id: number;
  stars: number;
  comment: string | null;
  created_at: string | null;
  tracking_code: string | null;
  delivered_at: string | null;
};

export type RatingsResponse = {
  rating_avg: number;
  rating_count: number;
  /** Keys 1..5 with the count for each star value. */
  distribution: Record<string, number>;
  ratings: DriverRating[];
};

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

export type DriverRegistration = {
  name: string;
  phone: string;
  email: string;
  password: string;
  password_confirmation: string;
  national_id?: string;
  driver_license_number?: string;
  car_license_number?: string;
  vehicle_type?: string;
  vehicle_model?: string;
  vehicle_year?: string;
  vehicle_capacity?: string;
  /** Document photos: national_id_doc, license, registration, photo, insurance. */
  documents?: Record<string, UploadFile | undefined>;
};

export const authApi = {
  register: async (body: DriverRegistration) => {
    const form = new FormData();
    const entries = Object.entries(body).filter(([key]) => key !== 'documents');
    for (const [key, value] of entries) {
      if (value !== undefined && value !== '') form.append(key, String(value));
    }
    for (const [key, file] of Object.entries(body.documents ?? {})) {
      if (file) await appendFile(form, key, file);
    }
    return request<{ message: string; approval_status: ApprovalStatus; driver: Driver }>(
      '/api/v1/driver/register',
      { method: 'POST', formData: form, timeoutMs: 30000 },
    );
  },

  /** Email + password only; no OTP. Pending/rejected accounts return 403. */
  login: (email: string, password: string) =>
    request<AuthResponse>('/api/v1/driver/login', { method: 'POST', body: { email, password } }),

  verifyOtp: (phone: string, code: string, purpose: OtpPurpose) =>
    request<AuthResponse>('/api/v1/driver/otp/verify', {
      method: 'POST',
      body: { phone, code, purpose },
    }),

  resendOtp: (phone: string, purpose: OtpPurpose) =>
    request<{ message: string; debug_code?: string | null }>('/api/v1/driver/otp/send', {
      method: 'POST',
      body: { phone, purpose },
    }),

  forgotPassword: (phone: string) =>
    request<OtpResponse>('/api/v1/driver/forgot-password', { method: 'POST', body: { phone } }),

  resetPassword: (phone: string, code: string, password: string, passwordConfirmation: string) =>
    request<{ message: string }>('/api/v1/driver/reset-password', {
      method: 'POST',
      body: { phone, code, password, password_confirmation: passwordConfirmation },
    }),

  me: (token: string) => request<MeResponse>('/api/v1/driver/me', { token }),

  logout: (token: string) =>
    request<{ message: string }>('/api/v1/driver/logout', { method: 'POST', token }),

  updateProfile: (token: string, body: Record<string, string>) =>
    request<{ message: string; driver: Driver }>('/api/v1/driver/profile', {
      method: 'POST',
      body,
      token,
    }),

  /** Go online/offline. The job board only reaches you while online. */
  setAvailability: (token: string, isOnline: boolean) =>
    request<{ message: string; driver: Driver }>('/api/v1/driver/availability', {
      method: 'POST',
      body: { is_online: isOnline },
      token,
    }),

  /** Expo push token so TripNotifier can reach this device directly. */
  updatePushToken: (token: string, pushToken: string) =>
    request<{ message: string }>('/api/v1/driver/push-token', {
      method: 'POST',
      body: { push_token: pushToken },
      token,
    }),

  /** GPS heartbeat so the customer app can follow this driver on its map. */
  updateLocation: (token: string, lat: number, lng: number) =>
    request<{ message: string }>('/api/v1/driver/location', {
      method: 'POST',
      body: { lat, lng },
      token,
      timeoutMs: 10000,
    }),
};

export type OtpPurpose = 'login' | 'register' | 'reset';

/* ------------------------------------------------------------------ */
/* Job board                                                           */
/* ------------------------------------------------------------------ */

export const jobsApi = {
  /** Pending, unassigned shipments. Polled on a short interval. */
  list: (token: string) =>
    request<JobBoardResponse>('/api/v1/driver/requests', { token, timeoutMs: 10000 }),

  get: (token: string, code: string) =>
    request<{ shipment: Shipment }>(`/api/v1/driver/requests/${code}`, { token }),

  accept: (token: string, code: string) =>
    request<ActionResponse>(`/api/v1/driver/requests/${code}/accept`, { method: 'POST', token }),

  decline: (token: string, code: string) =>
    request<{ message: string }>(`/api/v1/driver/requests/${code}/decline`, {
      method: 'POST',
      token,
    }),
};

/* ------------------------------------------------------------------ */
/* Trips                                                               */
/* ------------------------------------------------------------------ */

export const tripsApi = {
  /** The driver's own trips, active one first, then history. */
  list: (token: string, status?: 'active') =>
    request<TripListResponse>(
      `/api/v1/driver/shipments${status ? `?status=${status}` : ''}`,
      { token },
    ),

  get: (token: string, code: string) =>
    request<{ shipment: Shipment }>(`/api/v1/driver/shipments/${code}`, { token }),

  pickup: (token: string, code: string) =>
    request<ActionResponse>(`/api/v1/driver/shipments/${code}/pickup`, {
      method: 'POST',
      token,
    }),

  start: (token: string, code: string) =>
    request<ActionResponse>(`/api/v1/driver/shipments/${code}/start`, { method: 'POST', token }),

  /** Marks delivered and credits the driver's ledger. Cash is collected by hand. */
  complete: (token: string, code: string, form?: FormData) =>
    request<ActionResponse>(`/api/v1/driver/shipments/${code}/complete`, {
      method: 'POST',
      token,
      formData: form,
    }),
};

/* ------------------------------------------------------------------ */
/* Routing                                                             */
/* ------------------------------------------------------------------ */

export type RouteStep = {
  distance_m: number;
  type: string;
  modifier: string;
  road: string;
};

export type RouteResponse = {
  distance_km: number;
  duration_min: number | null;
  polyline: { latitude: number; longitude: number }[];
  next_step?: RouteStep | null;
};

type Point = { latitude: number; longitude: number };

export const routeApi = {
  get: (from: Point, to: Point) =>
    request<RouteResponse>(
      `/api/v1/directions?steps=1&from_lat=${from.latitude}&from_lng=${from.longitude}&to_lat=${to.latitude}&to_lng=${to.longitude}`,
    ),
};

/* ------------------------------------------------------------------ */
/* Messages                                                            */
/* ------------------------------------------------------------------ */

export const messagesApi = {
  list: (token: string, userId: number) =>
    request<{ messages: Message[] }>(`/api/v1/driver/messages/${userId}`, { token }),

  send: (token: string, userId: number, body: string, shipmentId?: number | null) =>
    request<{ message: Message }>(`/api/v1/driver/messages/${userId}`, {
      method: 'POST',
      body: { body, shipment_id: shipmentId ?? undefined },
      token,
    }),
};

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

export const notificationsApi = {
  list: (token: string) =>
    request<{ notifications: DriverNotification[]; unread: number }>(
      '/api/v1/driver/notifications',
      { token },
    ),

  markRead: (token: string, id: number) =>
    request<{ message: string }>(`/api/v1/driver/notifications/${id}/read`, {
      method: 'POST',
      token,
    }),

  markAllRead: (token: string) =>
    request<{ message: string }>('/api/v1/driver/notifications/read-all', {
      method: 'POST',
      token,
    }),
};

/* ------------------------------------------------------------------ */
/* Earnings & ratings                                                  */
/* ------------------------------------------------------------------ */

export const earningsApi = {
  summary: (token: string) => request<EarningsSummary>('/api/v1/driver/earnings', { token }),

  transactions: (token: string) =>
    request<{ balance: number; transactions: DriverWalletTransaction[] }>(
      '/api/v1/driver/earnings/transactions',
      { token },
    ),

  ratings: (token: string) => request<RatingsResponse>('/api/v1/driver/ratings', { token }),
};

/* ------------------------------------------------------------------ */
/* Bidding / offers                                                     */
/* ------------------------------------------------------------------ */

export const offersApi = {
  list: (token: string) =>
    request<{ requests: OfferRequest[] }>('/api/v1/driver/offers', { token }),

  place: (token: string, code: string, price: number, note?: string) =>
    request<{ message: string; offer: DriverOffer }>(
      `/api/v1/driver/requests/${code}/offer`,
      { method: 'POST', body: { price, note }, token },
    ),

  withdraw: (token: string, id: number) =>
    request<{ message: string }>(`/api/v1/driver/offers/${id}`, {
      method: 'DELETE',
      token,
    }),
};

/* ------------------------------------------------------------------ */
/* Admin dashboard                                                      */
/* ------------------------------------------------------------------ */

export const adminApi = {
  register: (body: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    password_confirmation: string;
  }) =>
    request<{ message: string; approval_status: ApprovalStatus; admin: Admin }>(
      '/api/v1/admin/register',
      { method: 'POST', body },
    ),

  login: (email: string, password: string) =>
    request<{ message: string; token?: string; admin?: Admin; approval_status?: ApprovalStatus; rejection_reason?: string | null }>(
      '/api/v1/admin/login',
      { method: 'POST', body: { email, password } },
    ),

  me: (token: string) =>
    request<{ admin: Admin; stats: AdminStats }>('/api/v1/admin/me', { token }),

  logout: (token: string) =>
    request<{ message: string }>('/api/v1/admin/logout', { method: 'POST', token }),

  changePassword: (
    token: string,
    currentPassword: string,
    password: string,
    passwordConfirmation: string,
  ) =>
    request<{ message: string }>('/api/v1/admin/password', {
      method: 'POST',
      token,
      body: {
        current_password: currentPassword,
        password,
        password_confirmation: passwordConfirmation,
      },
    }),

  dashboard: (token: string) =>
    request<AdminDashboardResponse>('/api/v1/admin/dashboard', { token }),

  approveDriver: (token: string, id: number) =>
    request<{ message: string; driver: Driver }>(`/api/v1/admin/drivers/${id}/approve`, {
      method: 'POST',
      token,
    }),

  rejectDriver: (token: string, id: number, reason?: string) =>
    request<{ message: string; driver: Driver }>(`/api/v1/admin/drivers/${id}/reject`, {
      method: 'POST',
      token,
      body: { reason },
    }),

  approveAdmin: (token: string, id: number) =>
    request<{ message: string; admin: Admin }>(`/api/v1/admin/admins/${id}/approve`, {
      method: 'POST',
      token,
    }),

  rejectAdmin: (token: string, id: number, reason?: string) =>
    request<{ message: string; admin: Admin }>(`/api/v1/admin/admins/${id}/reject`, {
      method: 'POST',
      token,
      body: { reason },
    }),

  acceptOffer: (token: string, id: number) =>
    request<{ message: string }>(`/api/v1/admin/offers/${id}/accept`, {
      method: 'POST',
      token,
    }),

  rejectOffer: (token: string, id: number) =>
    request<{ message: string }>(`/api/v1/admin/offers/${id}/reject`, {
      method: 'POST',
      token,
    }),
};
