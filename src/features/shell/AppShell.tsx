import { Suspense, useCallback, useEffect, useState } from 'react';

import { useVendorQuery } from '@/api/vendor';
import { PageSkeleton } from '@/components/layout/PageSkeleton';
import { PageTransition } from '@/components/layout/PageTransition';
import { Sheet } from '@/components/ui/sheet';
import type { CountKey } from '@/config/navigation';
import { useAuth } from '@/features/auth/useAuth';
import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/useTheme';

import { AccountSheet } from './AccountSheet';
import { SearchPalette } from './SearchPalette';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

/** Typing "/" outside a field opens search. */
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/**
 * @screen C-03 App shell: sticky sidebar (collapses) and top bar on desktop, drawer below lg; the
 * window scrolls. Menu counts come from the dashboard (API #36, administrators only).
 */
export function AppShell() {
  const { roles } = useAuth();
  const { settings, update } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const collapsed = settings.sidebarCollapsed;
  const dash = useVendorQuery<{ counts?: Partial<Record<CountKey, number>> }>(
    'getVendorDashboard',
    {},
    roles.has('admin'),
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      e.preventDefault();
      setSearchOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggle = useCallback(() => update({ sidebarCollapsed: !collapsed }), [collapsed, update]);
  const openAccount = useCallback(() => {
    setMenuOpen(false);
    setAccountOpen(true);
  }, []);
  const counts = dash.data?.counts;

  return (
    <div className="flex min-h-dvh bg-background">
      <aside
        className={cn(
          'sticky top-0 hidden h-dvh shrink-0 transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:block',
          collapsed ? 'w-[76px]' : 'w-[256px]',
        )}
      >
        {/* @part Sidebar menu with counts */}
        <Sidebar collapsed={collapsed} onToggle={toggle} onOpenAccount={openAccount} counts={counts} />
      </aside>

      <Sheet
        open={menuOpen}
        onOpenChange={setMenuOpen}
        title="Menu"
        side="left"
        className="w-[min(86vw,300px)] bg-sidebar [&>div:first-child]:hidden"
      >
        <Sidebar collapsed={false} onNavigate={() => setMenuOpen(false)} onOpenAccount={openAccount} counts={counts} />
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onOpenMenu={() => setMenuOpen(true)} onOpenSearch={() => setSearchOpen(true)} />
        <main className="mx-auto w-full max-w-[1600px] min-w-0 flex-1 px-4 py-5 sm:px-6 lg:py-7">
          <Suspense fallback={<PageSkeleton />}>
            <PageTransition />
          </Suspense>
        </main>
      </div>

      {/* @part Global search */}
      <SearchPalette open={searchOpen} onOpenChange={setSearchOpen} />
      {/* @part User card and sign-out */}
      <AccountSheet open={accountOpen} onOpenChange={setAccountOpen} />
    </div>
  );
}
