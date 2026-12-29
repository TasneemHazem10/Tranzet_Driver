import { Platform } from 'react-native';
import * as Device from 'expo-device';
import { tr } from '../i18n';

/**
 * Resolve the Laravel API base URL.
 *
 * This must resolve to the SAME backend the customer app uses — that shared
 * API is what keeps the two apps in sync over one database.
 *
 * Priority:
 *  1. EXPO_PUBLIC_API_URL env var (this repo's .env)
 *  2. Android emulator -> host machine loopback alias
 *  3. Physical device -> edit the constant below with your PC's LAN IP
 */
function resolveBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');

  if (Platform.OS === 'android' && !Device.isDevice) {
    return 'http://10.0.2.2:8000';
  }

  // Default LAN address of the shared Laravel backend (matches both apps' .env)
  return 'http://192.168.1.9:8000';
}

export const API_BASE_URL = resolveBaseUrl();

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string[]>;

  constructor(message: string, status: number, fieldErrors?: Record<string, string[]>) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  token?: string | null;
  formData?: FormData;
  timeoutMs?: number;
};

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (!options.formData && options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  // The job board polls on a timer, so a stalled socket must not pile up
  // requests behind it. Abort rather than wait forever.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 15000);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      signal: controller.signal,
      body: options.formData ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined),
    });
  } catch (error) {
    const aborted = error instanceof Error && error.name === 'AbortError';
    throw new ApiError(
      aborted
        ? 'استغرق الطلب وقتاً طويلاً، حاول مرة أخرى.'
        : 'تعذر الاتصال بالسيرفر. تأكد أن سيرفر Laravel يعمل.',
      0,
    );
  } finally {
    clearTimeout(timeout);
  }

  let json: any = null;
  try {
    json = await response.json();
  } catch {
    /* non-json response */
  }

  if (!response.ok) {
    const message =
      json?.message ??
      json?.error ??
      `${tr('حدث خطأ غير متوقع', 'An unexpected error occurred')} (${response.status}).`;
    throw new ApiError(message, response.status, json?.errors);
  }

  return json as T;
}

/**
 * Absolute URL for a file the backend stored on its public disk.
 * The API returns these already absolute, but guarding against a bare path
 * keeps image sources from silently rendering nothing.
 */
export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}/${path.replace(/^\//, '')}`;
}
