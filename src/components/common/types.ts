import type { LucideIcon } from 'lucide-react';

export type Tone = 'orange' | 'green' | 'violet' | 'blue' | 'amber' | 'rose';

export interface KpiSpec {
  label: string;
  value: string;
  hint?: string;
  tone: Tone;
  icon?: LucideIcon;
}

export interface ChartPoint {
  name: string;
  value: number;
}

export interface ChartSpec {
  title: string;
  /** donut: parts of a whole, up to 6 parts (more fall back to hbar). */
  type: 'hbar' | 'bar' | 'area' | 'donut';
  data: ChartPoint[];
  /** Formats values in tooltips/axes. */
  format?: 'number' | 'money';
}
