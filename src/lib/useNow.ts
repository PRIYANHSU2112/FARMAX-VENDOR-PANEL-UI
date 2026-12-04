import { useEffect, useState } from 'react';

/** The time now, updated every `ms` (timers on screen, no network). */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

/** "1h 05m" above an hour, "4:09" below, "expired" at or past zero. */
export const leftText = (ms: number) => {
  if (ms <= 0) return 'expired';
  const m = Math.floor(ms / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  if (m >= 60) return `${String(Math.floor(m / 60))}h ${String(m % 60).padStart(2, '0')}m`;
  return `${String(m)}:${String(s).padStart(2, '0')}`;
};
