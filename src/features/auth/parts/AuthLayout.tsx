import * as m from 'framer-motion/m';
import { ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';

import { LogoMark } from '@/components/ui/logo';

/**
 * Sign-in, password reset and first sign-in: one dark brand background over the whole page, the logo and a big
 * animated FarmX word (the mascot picture inside the letters) on the left (wide screens), the form on the right.
 * Always the dark theme here, so the form reads on the dark background. One screen high, never scrolls.
 */
export function AuthLayout({
  title,
  subtitle,
  children,
  wide = false,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  /** First sign-in needs more room for the steps. */
  wide?: boolean;
}) {
  return (
    <div className="dark glow-flame relative grid h-dvh overflow-hidden text-foreground lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div
        aria-hidden
        className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(rgb(255_255_255/.5)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/.5)_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(70%_60%_at_30%_30%,black,transparent)]"
      />
      <aside className="relative hidden overflow-hidden p-10 text-white lg:flex lg:flex-col">
        <div className="relative flex items-center gap-3">
          <LogoMark className="size-10" />
          <div>
            <p className="font-display text-lg font-bold leading-tight">FarmX</p>
            <p className="text-xs text-white/60">Vendor Portal</p>
          </div>
        </div>
        {/* Decorative: the logo already names FarmX. A CSS background, so phones (panel hidden) never load it. */}
        <m.div
          aria-hidden
          initial={{ opacity: 0, y: 28, scale: 0.94, filter: 'blur(14px)' }}
          animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
          transition={{ delay: 0.1, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="relative my-auto"
        >
          <div
            data-text="FarmX"
            style={{ backgroundImage: `url(${import.meta.env.BASE_URL}farmx-mascot.webp)` }}
            className="farmx-word font-display text-[clamp(4.5rem,13.5vw,17rem)] leading-[0.9] font-black tracking-tighter select-none"
          >
            FarmX
          </div>
        </m.div>
        <p className="relative flex items-center gap-2 text-xs text-white/50">
          <ShieldCheck className="size-4" aria-hidden /> You only ever see your own company&apos;s data.
        </p>
      </aside>

      <main className="relative flex min-h-0 min-w-0 flex-col overflow-y-auto px-5 py-6 sm:px-10">
        <div className="flex items-center gap-2.5 lg:hidden">
          <LogoMark className="size-9" />
          <span className="font-display font-bold">FarmX Vendor Portal</span>
        </div>
        <m.div
          initial={{ opacity: 0.4, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className={`m-auto w-full py-6 ${wide ? 'max-w-xl' : 'max-w-sm'}`}
        >
          <h1 className="font-display text-[28px] leading-tight font-bold tracking-tight">{title}</h1>
          {subtitle !== undefined && <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>}
          <div className="mt-7">{children}</div>
        </m.div>
      </main>
    </div>
  );
}
