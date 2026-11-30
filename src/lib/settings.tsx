import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { DEFAULT_SETTINGS } from '@/config/defaults';

import { supabase } from './supabase';
import type { AppSettings } from './types';

/**
 * Admin settings: classes, prices, places, fixed routes, commission,
 * currencies, languages, captain rules. Loaded from `cv_settings` (one row,
 * edited from the admin panel). Falls back to sample values in demo mode.
 */
const SettingsContext = createContext<AppSettings>(DEFAULT_SETTINGS);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase
      .from('cv_settings')
      .select('data')
      .eq('id', 1)
      .maybeSingle()
      .then(({ data }) => {
        if (alive && data?.data) setSettings({ ...DEFAULT_SETTINGS, ...(data.data as Partial<AppSettings>) });
      });
    return () => {
      alive = false;
    };
  }, []);

  return <SettingsContext.Provider value={settings}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext);
