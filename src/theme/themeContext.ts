import { createContext } from 'react';

import type { ThemeSettings } from './theme';

export interface ThemeContextValue {
  settings: ThemeSettings;
  update: (patch: Partial<ThemeSettings>) => void;
  reset: () => void;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);
