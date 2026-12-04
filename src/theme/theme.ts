import { storage } from '@/lib/storage';

/** Dark "Night Shed" is the Design Book default; light is offered for bright rooms. */
export type ThemeMode = 'dark' | 'light';

export interface ThemeSettings {
  mode: ThemeMode;
  sidebarCollapsed: boolean;
}

export const THEME_KEY = 'farmx.vendor.theme';

export const DEFAULT_THEME: ThemeSettings = { mode: 'dark', sidebarCollapsed: false };

export const loadTheme = () => storage.get(THEME_KEY, DEFAULT_THEME);

export const isDark = (mode: ThemeMode) => mode === 'dark';

/** Writes the settings onto <html> (CSS variables do the rest). */
export const applyTheme = (s: ThemeSettings) => {
  document.documentElement.classList.toggle('dark', isDark(s.mode));
};
