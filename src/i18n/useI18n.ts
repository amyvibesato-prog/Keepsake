import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from 'react';
import { en } from './en';
import type { AppLanguage, TranslationKey, TranslationParams, TranslationSchema } from './types';
import { uk } from './uk';

const DICTIONARIES: Record<AppLanguage, TranslationSchema> = {
  uk,
  en,
};

export function getTranslations(language: AppLanguage): TranslationSchema {
  return DICTIONARIES[language] ?? uk;
}

export function translate(
  language: AppLanguage,
  key: TranslationKey,
  params?: TranslationParams
): string {
  const dict = getTranslations(language);
  const parts = key.split('.');
  let current: unknown = dict;

  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return key;
    }
  }

  if (typeof current !== 'string') {
    return key;
  }

  if (!params) return current;

  return current.replace(/\{(\w+)\}/g, (_, token: string) =>
    token in params ? String(params[token]) : `{${token}}`
  );
}

export interface I18nContextValue {
  language: AppLanguage;
  dict: TranslationSchema;
  t: (key: TranslationKey, params?: TranslationParams) => string;
}

const I18nContext = createContext<I18nContextValue>({
  language: 'uk',
  dict: uk,
  t: (key, params) => translate('uk', key, params),
});

export function I18nProvider({
  language,
  children,
}: {
  language: AppLanguage;
  children: ReactNode;
}) {
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  const t = useCallback(
    (key: TranslationKey, params?: TranslationParams) => translate(language, key, params),
    [language]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      dict: getTranslations(language),
      t,
    }),
    [language, t]
  );

  return createElement(I18nContext.Provider, { value }, children);
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
