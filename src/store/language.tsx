import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Platform } from 'react-native';
import { applyNativeDirection } from '../i18n/nativeDirection';
import { setCurrentLanguage, translate, tr, type Language } from '../i18n/translate';
import { secureStorage } from '../utils/storage';

const LANG_KEY = 'tranzet_driver_language';

type LanguageContextValue = {
  language: Language;
  isRTL: boolean;
  setLanguage: (lang: Language) => void;
  /** Translate text using the dictionary, or supply an explicit English string. */
  t: (ar: string, en?: string) => string;
};

const LanguageContext = createContext<LanguageContextValue>({
  language: 'ar',
  isRTL: true,
  setLanguage: () => {},
  t: (ar) => ar,
});

function applyLanguage(lang: Language) {
  const rtl = lang === 'ar';
  setCurrentLanguage(lang);
  applyNativeDirection(rtl);
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    document.documentElement.dir = rtl ? 'rtl' : 'ltr';
  }
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>('ar');

  useEffect(() => {
    applyLanguage('ar');
    (async () => {
      try {
        const stored = await secureStorage.getItem(LANG_KEY);
        if (stored === 'ar' || stored === 'en') {
          setLanguageState(stored);
          applyLanguage(stored);
        }
      } catch {}
    })();
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    applyLanguage(lang);
    secureStorage.setItem(LANG_KEY, lang).catch(() => {});
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      isRTL: language === 'ar',
      setLanguage,
      t: (ar: string, en?: string) => tr(ar, en, language),
    }),
    [language, setLanguage],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export { translate };
