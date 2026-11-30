import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { DEFAULT_SETTINGS } from '@/config/defaults';

import { store } from './store';
import type { AppSettings } from './types';

/**
 * Admin settings: classes, prices, places, fixed routes, commission,
 * currencies, languages, captain rules. Loaded from `cv_settings` (one row,
 * edited from the admin screens). In demo mode they live on the device.
 */
type Ctx = { settings: AppSettings; save: (next: AppSettings) => Promise<void> };

const SettingsContext = createContext<Ctx>({ settings: DEFAULT_SETTINGS, save: async () => {} });

const merge = (data: Partial<AppSettings> | null | undefined): AppSettings => ({ ...DEFAULT_SETTINGS, ...(data ?? {}) });

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    let alive = true;
    store
      .loadSettings()
      .then((d) => {
        if (alive && d && Object.keys(d).length) setSettings(merge(d));
      })
      .catch(() => {
        // keep defaults
      });
    return () => {
      alive = false;
    };
  }, []);

  const save = useCallback(async (next: AppSettings) => {
    await store.saveSettings(next);
    setSettings(next);
  }, []);

  return <SettingsContext.Provider value={{ settings, save }}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext).settings;
export const useSaveSettings = () => useContext(SettingsContext).save;
