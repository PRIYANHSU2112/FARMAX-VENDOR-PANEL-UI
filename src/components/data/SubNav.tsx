import { Link } from 'react-router';

import { cn } from '@/lib/cn';

export interface SubNavTab {
  key: string;
  label: string;
  to: string;
}

/** Tabs between the screens of one module that the sidebar does not list; scrolls sideways on a phone. */
export function SubNav({ label, tabs, active }: { label: string; tabs: readonly SubNavTab[]; active: string }) {
  return (
    <nav aria-label={label} className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl bg-surface-muted p-1 text-sm [scrollbar-width:none]">
      {tabs.map((t) => (
        <Link
          key={t.key}
          to={t.to}
          aria-current={t.key === active ? 'page' : undefined}
          className={cn('shrink-0 rounded-lg px-3 py-1.5 font-medium whitespace-nowrap transition-colors', t.key === active ? 'bg-surface text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
