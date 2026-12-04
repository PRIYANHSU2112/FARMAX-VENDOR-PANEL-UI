import { cn } from '@/lib/cn';
import { leftText, useNow } from '@/lib/useNow';

/** Time left to `to`: amber under `warn` minutes, red under `danger` minutes or past. */
export function Countdown({ to, warn = 60, danger = 15, expired = 'Expired' }: { to: string; warn?: number; danger?: number; expired?: string }) {
  const now = useNow(1000);
  const ms = new Date(to).getTime() - now;
  const min = ms / 60_000;
  return (
    <span className={cn('num font-semibold tabular-nums', ms <= 0 || min < danger ? 'text-danger' : min < warn ? 'text-warning' : 'text-foreground')}>
      {ms <= 0 ? expired : leftText(ms)}
    </span>
  );
}
