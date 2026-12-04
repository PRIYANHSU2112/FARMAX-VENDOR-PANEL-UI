import { useId } from 'react';

import { cn } from '@/lib/cn';

/** FarmX app icon: orange tile in light mode, black tile with orange wordmark in dark mode. */
export function LogoMark({ className }: { className?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <span className={cn('relative inline-block size-9 shrink-0', className)} aria-hidden>
      {/* Light theme */}
      <svg viewBox="0 0 120 120" className="absolute inset-0 size-full dark:hidden">
        <defs>
          <radialGradient id={`fx-l-${id}`} cx="0.5" cy="0.22" r="0.9">
            <stop offset="0" stopColor="#ff9a48" />
            <stop offset="0.55" stopColor="#f86a2a" />
            <stop offset="1" stopColor="#e9461a" />
          </radialGradient>
        </defs>
        <rect width="120" height="120" rx="28" fill={`url(#fx-l-${id})`} />
        <text
          x="60"
          y="72"
          textAnchor="middle"
          fontFamily="Inter, 'Segoe UI', Arial, sans-serif"
          fontSize="33"
          fontWeight="800"
          letterSpacing="-0.5"
          fill="#ffffff"
        >
          FarmX
        </text>
      </svg>
      {/* Dark theme */}
      <svg viewBox="0 0 120 120" className="absolute inset-0 hidden size-full dark:block">
        <rect width="120" height="120" rx="28" fill="#161616" />
        <text
          x="60"
          y="72"
          textAnchor="middle"
          fontFamily="Inter, 'Segoe UI', Arial, sans-serif"
          fontSize="33"
          fontWeight="800"
          letterSpacing="-0.5"
          fill="#f4511e"
        >
          FarmX
        </text>
      </svg>
    </span>
  );
}

/** App icon + console label (sidebar, login). */
export function Logo({
  className,
  subtitle = 'ADMIN CONSOLE',
  inverted = false,
}: {
  className?: string;
  subtitle?: string;
  inverted?: boolean;
}) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <LogoMark />
      <div className="leading-none">
        <div
          className={cn(
            'text-[17px] font-bold tracking-tight',
            inverted ? 'text-white' : 'text-foreground',
          )}
        >
          FarmX
        </div>
        {subtitle !== '' && (
          <div className="mt-1 text-[9px] font-semibold tracking-[0.2em] text-muted-foreground">
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
}
