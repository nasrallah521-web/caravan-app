import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { DEFAULT_SETTINGS } from '@/config/defaults';

import { supabase } from './supabase';
import type { AppSettings } from './types';

/**
 * Admin settings: classes, prices, places, fixed routes, commission,
 * currencies, languages, captain rules. Loaded from `cv_settings` (one row,
 * edited from the admin screens). In demo mode they live on the device.
 */
type Ctx = { settings: AppSettings; save: (next: AppSettings) => Promise<void> };

const SettingsContext = createContext<Ctx>({ settings: DEFAULT_SETTINGS, save: async () => {} });
const DEMO_KEY = 'caravan.demo.settings';

const merge = (data: Partial<AppSettings> | null | undefined): AppSettings => ({ ...DEFAULT_SETTINGS, ...(data ?? {}) });

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (supabase) {
        const { data } = await supabase.from('cv_settings').select('data').eq('id', 1).maybeSingle();
        const d = data?.data as Partial<AppSettings> | undefined;
        if (alive && d && Object.keys(d).length) setSettings(merge(d));
      } else {
        try {
          const raw = await AsyncStorage.getItem(DEMO_KEY);
          if (alive && raw) setSettings(merge(JSON.parse(raw)));
        } catch {
          // keep defaults
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const save = useCallback(async (next: AppSettings) => {
    if (supabase) {
      const { error } = await supabase.from('cv_settings').update({ data: next, updated_at: new Date().toISOString() }).eq('id', 1);
      if (error) throw error;
    } else {
      await AsyncStorage.setItem(DEMO_KEY, JSON.stringify(next));
    }
    setSettings(next);
  }, []);

  return <SettingsContext.Provider value={{ settings, save }}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext).settings;
export const useSaveSettings = () => useContext(SettingsContext).save;
