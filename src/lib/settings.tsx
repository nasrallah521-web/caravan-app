import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { DEFAULT_SETTINGS } from '@/config/defaults';

import { store } from './store';
import type { AppSettings } from './types';

/**
 * App settings: classes, prices, places, fixed routes, commission,
 * currencies, languages, captain rules. Loaded from `cv_settings` (one row,
 * edited only from the Speed One admin panel). In demo mode: sample defaults.
 */
type Ctx = { settings: AppSettings };

const SettingsContext = createContext<Ctx>({ settings: DEFAULT_SETTINGS });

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


  return <SettingsContext.Provider value={{ settings }}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext).settings;
