import { cn } from '@/lib/cn';

export interface StackPart {
  key: string;
  label: string;
  value: number;
  /** CSS colour, e.g. var(--success). */
  color: string;
}

/** One bar split into parts (share of a total), with a legend of the values. */
export function StackBar({ parts, format, className }: { parts: readonly StackPart[]; format: (v: number) => string; className?: string }) {
  const total = parts.reduce((s, p) => s + Math.max(p.value, 0), 0);
  return (
    <div className={cn('space-y-3', className)}>
      <div
        className="flex h-4 overflow-hidden rounded-full bg-surface-muted"
        role="img"
        aria-label={parts.map((p) => `${p.label} ${format(p.value)}`).join(', ')}
      >
        {total > 0 &&
          parts.map(
            (p) =>
              p.value > 0 && <span key={p.key} title={`${p.label}: ${format(p.value)}`} style={{ width: `${String((p.value / total) * 100)}%`, background: p.color }} />,
          )}
      </div>
      <ul className="grid gap-2 text-sm sm:grid-cols-2 xl:grid-cols-4">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
            <span className="text-muted-foreground">{p.label}</span>
            <span className="num ml-auto font-semibold">{format(p.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
