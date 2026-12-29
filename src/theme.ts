import { createContext, useContext } from 'react';

/**
 * Palette taken directly from driver_app.html (inDrive-style light theme):
 * emerald #22C55E primary, white cards, #F8FAFC surface, #0F172A ink,
 * #E2E8F0 borders, with #FF461E reserved for the active "الرحلة" tab.
 */
export type ThemeColors = {
  brand: string;
  brandWarm: string;
  brandDeep: string;
  brandSoft: string;
  dark: string;
  darkDeep: string;
  darkSoft: string;
  background: string;
  bodyBg: string;
  white: string;
  card: string;
  surface: string;
  surfaceSubtle: string;
  orange: string;
  green: string;
  green700: string;
  greenDark: string;
  greenLight: string;
  emerald50: string;
  emerald100: string;
  emerald200: string;
  slate100: string;
  slate200: string;
  slate300: string;
  slate400: string;
  slate500: string;
  slate600: string;
  slate700: string;
  slate900: string;
  amber: string;
  amber600: string;
  rose50: string;
  rose200: string;
  rose600: string;
  rose700: string;
  red: string;
  purple: string;
  border: string;
  divider: string;
  textGray: string;
  textLight: string;
  tabActive: string;
  onboardingBlue: string;
  onboardingYellow: string;
  onboardingPurple: string;
};

export const lightColors: ThemeColors = {
  brand: '#22C55E',
  brandWarm: '#16A34A',
  brandDeep: '#15803D',
  brandSoft: '#DCFCE7',
  dark: '#0F172A',
  darkDeep: '#0F172A',
  darkSoft: '#334155',
  background: '#F8FAFC',
  bodyBg: '#F1F5F9',
  white: '#FFFFFF',
  card: '#FFFFFF',
  surface: '#F4F6F8',
  surfaceSubtle: '#F8FAFC',
  orange: '#FF461E',
  green: '#22C55E',
  green700: '#16A34A',
  greenDark: '#15803D',
  greenLight: '#DCFCE7',
  emerald50: '#F0FDF4',
  emerald100: '#DCFCE7',
  emerald200: '#BBF7D0',
  slate100: '#F1F5F9',
  slate200: '#E2E8F0',
  slate300: '#CBD5E1',
  slate400: '#94A3B8',
  slate500: '#64748B',
  slate600: '#475569',
  slate700: '#334155',
  slate900: '#0F172A',
  amber: '#F59E0B',
  amber600: '#D97706',
  rose50: '#FFF1F2',
  rose200: '#FECDD3',
  rose600: '#E11D48',
  rose700: '#BE123C',
  red: '#F43F5E',
  purple: '#0F172A',
  border: '#E2E8F0',
  divider: '#E2E8F0',
  textGray: '#64748B',
  textLight: '#94A3B8',
  tabActive: '#FF461E',
  onboardingBlue: '#1677A8',
  onboardingYellow: '#F2B134',
  onboardingPurple: '#D94F70',
};

export const darkColors: ThemeColors = lightColors;

/** Backwards-compatible alias — the light palette. Prefer `useTheme()` for reactive colors. */
export const colors: ThemeColors = lightColors;

export const ThemeContext = createContext<ThemeColors>(lightColors);

/** Reactive palette. Components calling this re-render when the theme changes. */
export function useTheme(): ThemeColors {
  return useContext(ThemeContext);
}

export type FontWeightName =
  | 'NotoSansArabic_400Regular'
  | 'NotoSansArabic_500Medium'
  | 'NotoSansArabic_600SemiBold'
  | 'NotoSansArabic_700Bold'
  | 'NotoSansArabic_800ExtraBold'
  | 'NotoSansArabic_900Black';

/** driver_app.html asks for Noto Sans; this is its Arabic face. */
export const fonts = {
  regular: 'NotoSansArabic_400Regular' as FontWeightName,
  medium: 'NotoSansArabic_500Medium' as FontWeightName,
  semiBold: 'NotoSansArabic_600SemiBold' as FontWeightName,
  bold: 'NotoSansArabic_700Bold' as FontWeightName,
  extraBold: 'NotoSansArabic_800ExtraBold' as FontWeightName,
  black: 'NotoSansArabic_900Black' as FontWeightName,
};

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 30,
  full: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

/** Mirrors the customer app so both apps name a trip's state identically. */
export const STATUS_TEXT: Record<string, string> = {
  pending: 'بانتظار سائق',
  assigned: 'تم إسناد الطلب',
  picked_up: 'تم استلام الشحنة',
  in_transit: 'في الطريق للتسليم',
  delivered: 'تم التسليم',
  canceled: 'ملغي',
};

export const STATUS_COLOR: Record<string, string> = {
  pending: lightColors.amber,
  assigned: lightColors.dark,
  picked_up: lightColors.green,
  in_transit: lightColors.green,
  delivered: lightColors.greenDark,
  canceled: lightColors.red,
};

export const DRIVER_STATUS_TEXT: Record<string, string> = {
  available: 'متاح',
  busy: 'مشغول برحلة',
  offline: 'غير متصل',
  on_trip: 'في رحلة',
};

export const PAYMENT_METHODS: Record<number, string> = {
  1: 'أونلاين',
  2: 'عند الاستلام',
  3: 'محفظة إلكترونية',
};

export const PACKAGE_LABELS: Record<string, string> = {
  small: 'صغيرة',
  medium: 'متوسطة',
  large: 'كبيرة',
};

export const EARNING_TYPE_LABELS: Record<string, string> = {
  earning: 'أرباح رحلة',
  bonus: 'مكافأة',
  payout: 'صرف رصيد',
};

export const VEHICLE_TYPES: Record<string, string> = {
  motorcycle: 'موتوسيكل',
  car: 'سيارة',
  van: 'شاحنة صغيرة',
  truck: 'شاحنة',
  bicycle: 'دراجة',
};

export const EGYPT = 'ج';
