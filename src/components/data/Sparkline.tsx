/** Tiny trend line (SVG, no chart library). */
export function Sparkline({ values, className = 'h-8 w-24', color = 'var(--primary)' }: { values: readonly number[]; className?: string; color?: string }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const points = values.map((v, i) => `${String((i / (values.length - 1)) * 100)},${String(28 - ((v - min) / span) * 24)}`).join(' ');
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className={className} aria-hidden>
      <polyline points={points} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
