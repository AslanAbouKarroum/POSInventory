import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { translations, type Translations } from '../i18n/translations';
import type { Language } from '../types';

const STORAGE_KEY = 'pos_catalog_lang';

interface LanguageContextValue {
  lang: Language;
  isRtl: boolean;
  t: Translations;
  setLang: (next: Language) => void;
  applyDefaultLanguage: (defaultLang: Language) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readSavedLanguage(): Language | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'ar') return saved;
  } catch {
    // Ignore storage access issues
  }
  return null;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => readSavedLanguage() || 'en');

  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  const setLang = (next: Language) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage access issues
    }
  };

  const applyDefaultLanguage = (defaultLang: Language) => {
    if (!readSavedLanguage()) {
      setLangState(defaultLang);
    }
  };

  return (
    <LanguageContext.Provider
      value={{
        lang,
        isRtl: lang === 'ar',
        t: translations[lang],
        setLang,
        applyDefaultLanguage,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
}
