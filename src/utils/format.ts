/** Formatting helpers shared across the driver app. Locale follows the app language. */
import { getLanguage, tr } from '../i18n/translate';

const arNumberFormat = new Intl.NumberFormat('ar-EG', {
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

const enNumberFormat = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

const arDateFormat = new Intl.DateTimeFormat('ar-EG', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const enDateFormat = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const arTimeFormat = new Intl.DateTimeFormat('ar-EG', {
  hour: 'numeric',
  minute: '2-digit',
});

const enTimeFormat = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
});

const numberFormat = () => (getLanguage() === 'en' ? enNumberFormat : arNumberFormat);
const dateFormat = () => (getLanguage() === 'en' ? enDateFormat : arDateFormat);
const timeFormat = () => (getLanguage() === 'en' ? enTimeFormat : arTimeFormat);

export function money(amount: number | string | null | undefined): string {
  const value = typeof amount === 'string' ? parseFloat(amount) : (amount ?? 0);
  return `${numberFormat().format(Number.isFinite(value) ? value : 0)} ${tr('ج', 'EGP')}`;
}

/** Header/pill form used by the design, e.g. "٢٤٥ ج.م" / "245 EGP". */
export function egp(amount: number | null | undefined): string {
  return `${numberFormat().format(Math.round(amount ?? 0))} ${tr('ج.م', 'EGP')}`;
}

export function distance(km: number | null | undefined): string | null {
  if (km == null || !Number.isFinite(km)) return null;
  if (km < 1) return `${Math.round(km * 1000)} ${tr('متر', 'm')}`;
  return `${numberFormat().format(Math.round(km * 10) / 10)} ${tr('كم', 'km')}`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '—' : dateFormat().format(date);
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '—' : timeFormat().format(date);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return `${formatDate(iso)} - ${formatTime(iso)}`;
}

/** "منذ ٥ دقائق" / "5 min ago" style relative stamp for lists. */
export function relativeTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '—';

  const seconds = Math.round((Date.now() - then) / 1000);
  const en = getLanguage() === 'en';

  if (seconds < 60) return tr('الآن', 'Now');
  if (seconds < 3600) {
    const mins = Math.floor(seconds / 60);
    return en ? `${mins} min ago` : `منذ ${numberFormat().format(mins)} دقيقة`;
  }
  if (seconds < 86400) {
    const hours = Math.floor(seconds / 3600);
    return en ? `${hours} hour(s) ago` : `منذ ${numberFormat().format(hours)} ساعة`;
  }
  if (seconds < 604800) {
    const days = Math.floor(seconds / 86400);
    return en ? `${days} day(s) ago` : `منذ ${numberFormat().format(days)} يوم`;
  }

  return formatDate(iso);
}

const AR_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];
const EN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const AR_DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const EN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "الأربعاء ٣٠ سبتمبر - ٦:٠٠ م" for a scheduled pickup. */
export function scheduledAt(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;

  const en = getLanguage() === 'en';
  const day = (en ? EN_DAYS : AR_DAYS)[date.getDay()];
  const month = (en ? EN_MONTHS : AR_MONTHS)[date.getMonth()];
  const dayNumber = en ? date.getDate() : numberFormat().format(date.getDate());

  return `${day} ${dayNumber} ${month} - ${formatTime(iso)}`;
}

/**
 * Straight-line km between two coordinates.
 *
 * Only used to draw the map's connecting line; the backend computes the real
 * pickup distance for sorting the job board.
 */
export function haversineKm(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;

  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/** Region that fits every coordinate with padding, or null when there are none. */
export function regionFor(
  points: { latitude: number; longitude: number }[],
  fallback: { latitude: number; longitude: number; latitudeDelta: number; longitudeDelta: number },
) {
  const valid = points.filter(p => Number.isFinite(p.latitude) && Number.isFinite(p.longitude));
  if (valid.length === 0) return fallback;

  if (valid.length === 1) {
    return {
      latitude: valid[0].latitude,
      longitude: valid[0].longitude,
      latitudeDelta: 0.03,
      longitudeDelta: 0.03,
    };
  }

  const lats = valid.map(p => p.latitude);
  const lngs = valid.map(p => p.longitude);

  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);

  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max((maxLat - minLat) * 1.5, 0.02),
    longitudeDelta: Math.max((maxLng - minLng) * 1.5, 0.02),
  };
}
