import { dictionary } from './dictionary';

export type Language = 'ar' | 'en';

/** Synchronous mirror of the active language, so non-React helpers can format. */
let currentLanguage: Language = 'ar';

export function getLanguage(): Language {
  return currentLanguage;
}

export function setCurrentLanguage(lang: Language): void {
  currentLanguage = lang;
}

/** Look up an exact Arabic string in the English dictionary. */
export function translate(text: string, lang: Language = getLanguage()): string {
  if (lang === 'ar' || !text) return text;
  return dictionary[text] ?? text;
}

/**
 * Translate a string with an optional inline English override.
 * Keeps small or dynamic strings readable without a dictionary entry.
 */
export function tr(ar: string, en?: string, lang: Language = getLanguage()): string {
  if (lang === 'ar') return ar;
  return en ?? translate(ar, lang);
}
