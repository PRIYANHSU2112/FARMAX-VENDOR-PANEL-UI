import { useId, type ReactElement } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from 'recharts';

import { formatCompact, formatMoney, formatNumber } from '@/lib/format';
import type { ChartPoint, ChartSpec } from './types';
import { pointColors } from './visual';

const tick = { fontSize: 11, fill: 'var(--muted-foreground)' };

function Tip({
  active,
  payload,
  fmt,
  colorOf,
}: TooltipProps<number, string> & {
  fmt: (v: number) => string;
  colorOf: (name: string) => string;
}) {
  const point = payload?.[0]?.payload as ChartPoint | undefined;
  if (active !== true || point === undefined) return null;
  return (
    <div className="rounded-xl border bg-surface px-3 py-2 text-xs shadow-card-lg">
      <div className="flex items-center gap-2">
        <span className="size-2.5 rounded-full" style={{ background: colorOf(point.name) }} />
        <span className="text-muted-foreground">{point.name}</span>
      </div>
      <div className="mt-0.5 pl-[18px] text-sm font-semibold text-foreground tabular-nums">
        {fmt(point.value)}
      </div>
    </div>
  );
}

function Donut({
  data,
  colors,
  fmt,
  short,
  tip,
}: {
  data: ChartPoint[];
  colors: string[];
  fmt: (v: number) => string;
  short: (v: number) => string;
  tip: ReactElement;
}) {
  const total = data.reduce((a, d) => a + d.value, 0);
  return (
    <div className="@container h-full">
      <div className="flex h-full flex-col items-center justify-center gap-5 @md:flex-row @md:gap-8">
        <div className="relative size-[180px] shrink-0">
          {/* Before the chart in the DOM so the tooltip paints above it. */}
          <div className="absolute inset-0 grid place-content-center text-center">
            <span className="text-xl font-bold tracking-tight tabular-nums">{short(total)}</span>
            <span className="text-[11px] text-muted-foreground">Total</span>
          </div>
          <PieChart width={180} height={180}>
            <Tooltip content={tip} />
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={62}
              outerRadius={88}
              cornerRadius={4}
              stroke="var(--surface)"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {data.map((d, i) => (
                <Cell key={d.name} fill={colors[i]} />
              ))}
            </Pie>
          </PieChart>
        </div>
        <ul className="w-full min-w-0 space-y-2 text-sm @md:max-w-[17rem]">
          {data.map((d, i) => (
            <li key={d.name} className="flex items-center gap-2.5">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: colors[i] }} />
              <span className="min-w-0 flex-1 truncate text-muted-foreground" title={d.name}>
                {d.name}
              </span>
              <span className="font-medium tabular-nums">{fmt(d.value)}</span>
              <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">
                {total === 0 ? 0 : Math.round((d.value / total) * 100)}%
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Recharts drawing (own chunk, loaded when a chart has something to show). */
export function Chart({ spec }: { spec: ChartSpec }) {
  const fillId = `area-${useId().replace(/:/g, '')}`;
  const fmt = (v: number) => (spec.format === 'money' ? formatMoney(v) : formatNumber(v));
  const short = (v: number) =>
    spec.format === 'money' ? `₹${formatCompact(v)}` : formatCompact(v);
  const colors =
    spec.type === 'area'
      ? spec.data.map(() => 'var(--primary)')
      : pointColors(spec.data, spec.type === 'donut' ? 'category' : 'var(--primary)');
  const byName = new Map(spec.data.map((d, i) => [d.name, colors[i]!]));
  const tip = <Tip fmt={fmt} colorOf={(name) => byName.get(name) ?? 'var(--primary)'} />;

  if (spec.type === 'donut')
    return <Donut data={spec.data} colors={colors} fmt={fmt} short={short} tip={tip} />;

  return (
    <ResponsiveContainer width="100%" height="100%">
      {spec.type === 'area' ? (
        <AreaChart data={spec.data} margin={{ left: 0, right: 8, top: 8 }}>
          <defs>
            <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.28} />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="name"
            tick={tick}
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
            minTickGap={24}
          />
          <YAxis tick={tick} tickLine={false} axisLine={false} width={48} tickFormatter={short} />
          <Tooltip
            content={tip}
            cursor={{
              stroke: 'var(--muted-foreground)',
              strokeDasharray: '4 4',
              strokeOpacity: 0.5,
            }}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke="var(--primary)"
            strokeWidth={2}
            fill={`url(#${fillId})`}
            dot={false}
            activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--surface)', fill: 'var(--primary)' }}
            isAnimationActive={false}
          />
        </AreaChart>
      ) : spec.type === 'bar' ? (
        <BarChart data={spec.data} margin={{ left: 0, right: 8, top: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="name"
            tick={tick}
            tickLine={false}
            axisLine={false}
            interval={0}
            angle={spec.data.length > 5 ? -20 : 0}
            textAnchor={spec.data.length > 5 ? 'end' : 'middle'}
            height={spec.data.length > 5 ? 56 : 30}
          />
          <YAxis tick={tick} tickLine={false} axisLine={false} width={48} tickFormatter={short} />
          <Tooltip content={tip} cursor={{ fill: 'var(--surface-muted)' }} />
          <Bar dataKey="value" radius={[4, 4, 0, 0]} isAnimationActive={false} maxBarSize={42}>
            {spec.data.map((d, i) => (
              <Cell key={d.name} fill={colors[i]} />
            ))}
          </Bar>
        </BarChart>
      ) : (
        // Ranked list: the value sits at the end of each bar, so no value axis.
        <BarChart
          data={spec.data}
          layout="vertical"
          margin={{ left: 4, right: 48, top: 4, bottom: 4 }}
          barCategoryGap={6}
        >
          <XAxis type="number" hide />
          <YAxis
            type="category"
            dataKey="name"
            tick={tick}
            tickLine={false}
            axisLine={false}
            width={118}
            interval={0}
          />
          <Tooltip content={tip} cursor={{ fill: 'var(--surface-muted)' }} />
          <Bar dataKey="value" radius={[0, 4, 4, 0]} isAnimationActive={false} maxBarSize={22}>
            {spec.data.map((d, i) => (
              <Cell key={d.name} fill={colors[i]} />
            ))}
            <LabelList
              dataKey="value"
              position="right"
              formatter={short}
              style={{ fontSize: 11, fill: 'var(--foreground)', fontWeight: 500 }}
            />
          </Bar>
        </BarChart>
      )}
    </ResponsiveContainer>
  );
}
