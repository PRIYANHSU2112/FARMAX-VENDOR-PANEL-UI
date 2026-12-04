export interface Series {
  key: string;
  label: string;
  color: string;
  kind?: 'line' | 'area' | 'bar';
  dashed?: boolean;
  axis?: 'left' | 'right';
}

export type TrendFormat = 'number' | 'money' | 'percent';

export interface TrendProps {
  data: readonly object[];
  /** Key of the x value (month, day, week). */
  x: string;
  series: readonly Series[];
  /** Range band between two keys (forecast 80 %). */
  band?: { low: string; high: string; label: string };
  format?: TrendFormat;
  /** Format of the right axis; given = series with axis 'right' use it. */
  right?: TrendFormat;
  height?: number;
}
