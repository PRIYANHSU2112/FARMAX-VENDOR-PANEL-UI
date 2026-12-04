import { useLayoutEffect, type ReactNode } from 'react';
import { Link } from 'react-router';

import { LogoMark } from '@/components/ui/logo';
import { applyTheme } from '@/theme/theme';
import { useTheme } from '@/theme/useTheme';

/** Public onboarding pages use the light "Field" theme of the Design Book, whatever the saved theme. */
function useForcedLight() {
  const { settings } = useTheme();
  useLayoutEffect(() => {
    document.documentElement.classList.remove('dark');
    return () => applyTheme(settings);
  }, [settings]);
}

export function PublicLayout({ children }: { children: ReactNode }) {
  useForcedLight();
  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-(--z-sticky) border-b bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Link to="/apply" className="flex items-center gap-2.5">
            <LogoMark className="size-9" />
            <span className="font-display font-bold">FarmX Suppliers</span>
          </Link>
          <nav className="ml-auto flex items-center gap-1 text-sm">
            <Link to="/apply/status" className="rounded-lg px-3 py-2 text-muted-foreground hover:bg-surface-muted hover:text-foreground">
              Track application
            </Link>
            <Link to="/sign-in" className="rounded-lg px-3 py-2 font-medium text-primary hover:bg-primary-soft">
              Sign in
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
