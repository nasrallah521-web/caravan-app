import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import * as Updates from 'expo-updates';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { DevSettings, I18nManager, Platform } from 'react-native';

import brand from '@/config/brand.json';
import type { Localized } from '@/lib/types';

import ar from './locales/ar';
import en from './locales/en';
import he from './locales/he';
import ja from './locales/ja';
import ru from './locales/ru';

/**
 * Translation files shipped with the app. To add a language: copy `en.ts`,
 * translate it, add it here and to LANGUAGE_NAMES, then enable it from the Speed One admin panel (cv_settings.data.languages)
 * settings (`languages`). Missing keys fall back to English.
 */
export const RESOURCES = { ar, en, ja, ru, he } as const;
export type LangCode = keyof typeof RESOURCES;

export const LANGUAGE_NAMES: Record<string, string> = {
  ar: 'العربية',
  en: 'English',
  ja: '日本語',
  ru: 'Русский',
  he: 'עברית',
};

const RTL_LANGS = new Set(['ar', 'he', 'fa', 'ur']);
export const isRTL = (lang: string) => RTL_LANGS.has(lang);

const STORAGE_KEY = 'caravan.lang';

function pickInitial(saved: string | null): LangCode {
  if (saved && saved in RESOURCES) return saved as LangCode;
  for (const l of getLocales()) {
    const code = l.languageCode ?? '';
    if (code in RESOURCES) return code as LangCode;
  }
  return 'en';
}

function applyDirection(lang: string): boolean {
  const rtl = isRTL(lang);
  if (Platform.OS === 'web') {
    if (typeof document !== 'undefined') {
      document.documentElement.dir = rtl ? 'rtl' : 'ltr';
      document.documentElement.lang = lang;
    }
    return false;
  }
  I18nManager.allowRTL(true);
  if (I18nManager.isRTL === rtl) return false;
  I18nManager.forceRTL(rtl);
  return true; // native layout direction only changes after a reload
}

async function reloadApp() {
  try {
    await Updates.reloadAsync();
  } catch {
    DevSettings.reload();
  }
}

export async function initI18n() {
  let saved: string | null = null;
  try {
    saved = await AsyncStorage.getItem(STORAGE_KEY);
  } catch {
    // storage unavailable: use device language
  }
  const lng = pickInitial(saved);
  // eslint-disable-next-line import/no-named-as-default-member
  await i18n.use(initReactI18next).init({
    resources: Object.fromEntries(
      Object.entries(RESOURCES).map(([k, v]) => [
        k,
        { translation: { ...v, brand: { ...v.brand, name: k === 'ar' ? brand.nameAr : brand.name } } },
      ]),
    ),
    lng,
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
  });
  if (applyDirection(lng)) await reloadApp();
}

export async function setLanguage(lang: LangCode) {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // not fatal
  }
  // eslint-disable-next-line import/no-named-as-default-member
  await i18n.changeLanguage(lang);
  if (applyDirection(lang)) await reloadApp();
}

/** Pick the right translation of an admin-entered name. */
export function loc(value: Localized | undefined, lang = i18n.language): string {
  if (!value) return '';
  return value[lang] ?? value.en;
}

export default i18n;
