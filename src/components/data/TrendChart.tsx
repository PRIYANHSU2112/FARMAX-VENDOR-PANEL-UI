import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { formatCompact, formatInrShort, formatNumber } from '@/lib/format';

import type { TrendProps } from './trendTypes';

const tick = { fontSize: 11, fill: 'var(--muted-foreground)' };

const FORMAT = {
  number: { axis: formatCompact, tip: formatNumber },
  money: { axis: formatInrShort, tip: formatInrShort },
  percent: { axis: (v: number) => `${String(v)}%`, tip: (v: number) => `${v.toFixed(1)}%` },
};

/** Lines, areas and bars over one x axis, with an optional range band (forecast 80 %). */
export function TrendChart({ data, x, series, band, format = 'number', height = 240, right }: TrendProps) {
  const f = FORMAT[format];
  const fr = right === undefined ? f : FORMAT[right];
  const labels = new Map<string, string>(series.map((s) => [s.key, s.label]));
  if (band !== undefined) labels.set('band', band.label);
  return (
    <div className="space-y-2">
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {series.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded" style={{ background: s.color, opacity: s.dashed === true ? 0.6 : 1 }} />
            {s.label}
          </li>
        ))}
        {band !== undefined && (
          <li className="flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-sm bg-primary/20" /> {band.label}
          </li>
        )}
      </ul>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data as object[]} margin={{ top: 8, right: right === undefined ? 8 : 0, bottom: 0, left: -8 }}>
            <defs>
              <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.28} />
                <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey={x} tick={tick} tickLine={false} axisLine={false} minTickGap={12} />
            <YAxis yAxisId="left" tick={tick} tickLine={false} axisLine={false} tickFormatter={f.axis} width={52} />
            {right !== undefined && (
              <YAxis yAxisId="right" orientation="right" tick={tick} tickLine={false} axisLine={false} tickFormatter={fr.axis} width={52} />
            )}
            <Tooltip
              cursor={{ stroke: 'var(--border)', fill: 'var(--surface-muted)' }}
              contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 12 }}
              formatter={(v: number | number[], key: string) => {
                const s = series.find((x) => x.key === key);
                const fmt = s?.axis === 'right' ? fr.tip : f.tip;
                return [Array.isArray(v) ? `${fmt(v[0] ?? 0)} – ${fmt(v[1] ?? 0)}` : fmt(v), labels.get(key) ?? key];
              }}
            />
            {band !== undefined && (
              <Area
                yAxisId="left"
                name="band"
                dataKey={(d: Record<string, number>) => [d[band.low], d[band.high]]}
                stroke="none"
                fill="var(--primary)"
                fillOpacity={0.14}
                isAnimationActive={false}
              />
            )}
            {series.map((s) =>
              s.kind === 'bar' ? (
                <Bar key={s.key} yAxisId={s.axis ?? 'left'} dataKey={s.key} fill={s.color} radius={[6, 6, 0, 0]} maxBarSize={36} />
              ) : s.kind === 'area' ? (
                <Area key={s.key} yAxisId={s.axis ?? 'left'} type="monotone" dataKey={s.key} stroke={s.color} strokeWidth={2.5} fill="url(#trend-fill)" dot={false} activeDot={{ r: 4 }} />
              ) : (
                <Line
                  key={s.key}
                  yAxisId={s.axis ?? 'left'}
                  type="monotone"
                  dataKey={s.key}
                  stroke={s.color}
                  strokeWidth={s.dashed === true ? 1.5 : 2.5}
                  strokeDasharray={s.dashed === true ? '5 5' : undefined}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              ),
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
