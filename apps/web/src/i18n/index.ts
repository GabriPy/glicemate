import { createI18n } from 'vue-i18n';
import it from './locales/it.json';
import en from './locales/en.json';

export const SUPPORTED_LOCALES = ['it', 'en'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

const STORAGE_KEY = 'glicemate.locale';

function detectLocale(): SupportedLocale {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored && (SUPPORTED_LOCALES as readonly string[]).includes(stored)) {
    return stored as SupportedLocale;
  }
  const nav = navigator.language.slice(0, 2);
  return (SUPPORTED_LOCALES as readonly string[]).includes(nav)
    ? (nav as SupportedLocale)
    : 'it';
}

export const i18n = createI18n({
  legacy: false,
  globalInjection: true,
  locale: detectLocale(),
  fallbackLocale: 'it',
  messages: { it, en },
  datetimeFormats: {
    it: {
      short: { year: 'numeric', month: '2-digit', day: '2-digit' },
      long: {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      },
    },
    en: {
      short: { year: 'numeric', month: '2-digit', day: '2-digit' },
      long: {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      },
    },
  },
});

export function setLocale(locale: SupportedLocale): void {
  i18n.global.locale.value = locale;
  localStorage.setItem(STORAGE_KEY, locale);
  document.documentElement.setAttribute('lang', locale);
}

export function currentLocale(): SupportedLocale {
  return i18n.global.locale.value as SupportedLocale;
}

/** Traduce un codice errore API con fallback generico. */
export function translateError(code: string | undefined): string {
  if (!code) return i18n.global.t('errors.INTERNAL_ERROR');
  const key = `errors.${code}`;
  const translated = i18n.global.t(key);
  return translated === key ? i18n.global.t('errors.INTERNAL_ERROR') : translated;
}
