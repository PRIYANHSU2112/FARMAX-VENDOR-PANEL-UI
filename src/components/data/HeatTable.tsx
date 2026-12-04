import { cn } from '@/lib/cn';

/**
 * Rows × columns, each cell tinted by its value (darker = more). `format` writes the number;
 * a null cell is shown as hidden (e.g. a territory with too few farms).
 */
export function HeatTable({
  rows,
  cols,
  value,
  format,
  hiddenLabel = '—',
}: {
  rows: readonly string[];
  cols: readonly string[];
  value: (row: string, col: string) => number | null;
  format: (v: number) => string;
  hiddenLabel?: string;
}) {
  const all = rows.flatMap((r) => cols.map((c) => value(r, c) ?? 0));
  const max = Math.max(1, ...all);
  return (
    <div className="scroll-area overflow-x-auto">
      <table className="w-full border-separate border-spacing-1 text-xs">
        <thead>
          <tr>
            <th className="sticky left-0 bg-surface" />
            {cols.map((c) => (
              <th key={c} className="px-2 py-1 font-medium whitespace-nowrap text-muted-foreground">{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r}>
              <th className="sticky left-0 bg-surface pr-2 text-left font-medium whitespace-nowrap">{r}</th>
              {cols.map((c) => {
                const v = value(r, c);
                const share = v === null ? 0 : v / max;
                return (
                  <td
                    key={c}
                    className={cn('h-9 min-w-14 rounded-md text-center tabular-nums', v === null && 'text-muted-foreground', share > 0.55 && 'font-semibold text-white')}
                    style={{ background: v === null ? 'var(--surface-muted)' : `color-mix(in srgb, var(--primary) ${String(Math.round(8 + share * 80))}%, transparent)` }}
                  >
                    {v === null ? hiddenLabel : format(v)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
