import { ChevronsLeft, ChevronsRight } from 'lucide-react';
import { NavLink } from 'react-router';

import { Tooltip } from '@/components/ui/tooltip';
import { LogoMark } from '@/components/ui/logo';
import { navFor, type CountKey } from '@/config/navigation';
import { ROLE_LABEL } from '@/features/auth/roles';
import { useAuth } from '@/features/auth/useAuth';
import { cn } from '@/lib/cn';
import { initialsOf } from '@/lib/format';

/**
 * C-03 menu of Design Book p6: the screens the user's role may open. Counts come from the dashboard
 * (API #36); until it exists no count is drawn.
 */
export function Sidebar({
  collapsed,
  onToggle,
  onNavigate,
  onOpenAccount,
  counts = {},
}: {
  collapsed: boolean;
  onToggle?: () => void;
  onNavigate?: () => void;
  onOpenAccount: () => void;
  counts?: Partial<Record<CountKey, number>>;
}) {
  const { me, roles } = useAuth();
  const role = [...roles].map((r) => ROLE_LABEL[r]).join(' · ');
  return (
    <nav aria-label="Main" className="bg-sidebar-ink flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className={cn('flex h-16 shrink-0 items-center gap-3 px-4', collapsed && 'justify-center px-0')}>
        <LogoMark className="size-9" />
        {!collapsed && (
          <div className="min-w-0 leading-tight">
            <p className="font-display text-[15px] font-bold text-white">FarmX</p>
            <p className="text-[11px] text-sidebar-foreground/70">Vendor Portal</p>
          </div>
        )}
      </div>

      <div className="scrollbar-none min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {navFor(roles).map((group) => (
          <div key={group.label ?? 'main'} className="mt-3 first:mt-1">
            {group.label !== null &&
              (collapsed ? (
                <div className="mx-auto my-2 h-px w-6 bg-[var(--sidebar-line)]" />
              ) : (
                <p className="px-3 pt-2 pb-1.5 text-[10px] font-semibold tracking-[0.14em] text-sidebar-foreground/50 uppercase">
                  {group.label}
                </p>
              ))}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const count = item.count === undefined ? undefined : counts[item.count];
                const link = (
                  <NavLink
                    to={item.to}
                    end={item.to === '/'}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex h-10 items-center gap-3 rounded-xl px-3 text-[13px] font-medium transition-colors pointer-coarse:h-11',
                        collapsed && 'justify-center px-0',
                        isActive
                          ? 'bg-white/[0.07] text-white'
                          : 'hover:bg-white/[0.04] hover:text-white',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-flame" aria-hidden />
                        )}
                        <item.icon
                          className={cn('size-[18px] shrink-0', isActive ? 'text-primary' : 'opacity-80')}
                          aria-hidden
                        />
                        {!collapsed && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
                        {count !== undefined && count > 0 && (
                          <span
                            className={cn(
                              'rounded-full bg-primary/90 px-1.5 text-[10px] leading-[18px] font-bold text-white tabular-nums',
                              collapsed && 'absolute top-1 right-1',
                            )}
                          >
                            {count}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
                return (
                  <li key={item.to}>
                    {collapsed ? <Tooltip content={item.label}>{link}</Tooltip> : link}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      <div className="shrink-0 border-t border-[var(--sidebar-line)] p-3">
        <button
          type="button"
          onClick={onOpenAccount}
          className={cn(
            'flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-white/[0.05]',
            collapsed && 'justify-center p-1',
          )}
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-flame text-xs font-bold text-white">
            {initialsOf(me?.fullName ?? '')}
          </span>
          {!collapsed && (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold text-white">{me?.fullName}</span>
              <span className="block truncate text-[11px] text-sidebar-foreground/70">{role}</span>
            </span>
          )}
        </button>
        {onToggle !== undefined && (
          <button
            type="button"
            onClick={onToggle}
            aria-label={collapsed ? 'Expand menu' : 'Collapse menu'}
            className="mt-1 flex h-8 w-full items-center justify-center gap-2 rounded-lg text-[11px] text-sidebar-foreground/60 hover:bg-white/[0.04] hover:text-white"
          >
            {collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
            {!collapsed && 'Collapse'}
          </button>
        )}
      </div>
    </nav>
  );
}
