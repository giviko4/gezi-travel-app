
import React, { createContext, useContext, useState, ReactNode } from 'react';
import { Language } from '../types';
import { TRANSLATIONS } from '../translations';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: keyof typeof TRANSLATIONS['en'], params?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const APP_LANGUAGE_STORAGE_KEY = 'gezi_app_language';

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(APP_LANGUAGE_STORAGE_KEY);
      if (saved === 'en' || saved === 'ka' || saved === 'ru') {
        return saved;
      }
    } catch (_) {}
    return 'en';
  });

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(APP_LANGUAGE_STORAGE_KEY, lang);
    } catch (_) {}
  };

  const t = (key: keyof typeof TRANSLATIONS['en'], params?: Record<string, string | number>) => {
    let translation = (TRANSLATIONS[language] as any)?.[key] ?? (TRANSLATIONS['en'] as any)?.[key];
    
    // Check if translation is undefined, if so fallback to key. 
    // This allows empty strings ("") to be valid translations.
    if (translation === undefined) {
      translation = key;
    }

    if (params && typeof translation === 'string') {
      Object.entries(params).forEach(([k, v]) => {
        translation = translation.replace(new RegExp(`{{${k}}}`, 'g'), String(v));
      });
    }

    return translation;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
