import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { storage } from '@/lib/storage';

import { DEFAULT_THEME, THEME_KEY, applyTheme, loadTheme, type ThemeSettings } from './theme';
import { ThemeContext } from './themeContext';

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<ThemeSettings>(loadTheme);

  useEffect(() => {
    applyTheme(settings);
    storage.set(THEME_KEY, settings);
  }, [settings]);

  const update = useCallback(
    (patch: Partial<ThemeSettings>) => setSettings((s) => ({ ...s, ...patch })),
    [],
  );
  const reset = useCallback(() => setSettings(DEFAULT_THEME), []);
  const value = useMemo(() => ({ settings, update, reset }), [settings, update, reset]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
