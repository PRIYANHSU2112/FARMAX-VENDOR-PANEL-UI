import { Check, Lock, LogOut, Moon, ShieldCheck, ShieldOff, Sun } from 'lucide-react';

import { Sheet } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { screenOf } from '@/config/lookup';
import { NAV } from '@/config/navigation';
import { ROLE_LABEL, canOpen } from '@/features/auth/roles';
import { useAuth } from '@/features/auth/useAuth';
import { cn } from '@/lib/cn';
import { initialsOf } from '@/lib/format';
import { useTheme } from '@/theme/useTheme';


/** C-03 user card: profile, roles, 2FA, what the role can open, theme, sign-out. */
export function AccountSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { me, roles, signOut } = useAuth();
  const { settings, update } = useTheme();
  const dark = settings.mode === 'dark';
  const vendorScope = me?.roles.find((r) => r.scopeType === 'VENDOR')?.scopeId ?? null;
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Account"
      size="sm"
      footer={
        <Button variant="outline" className="w-full" onClick={() => void signOut()}>
          <LogOut /> Sign out
        </Button>
      }
    >
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <span className="grid size-12 place-items-center rounded-2xl bg-flame font-bold text-white">
            {initialsOf(me?.fullName ?? '')}
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-bold">{me?.fullName}</p>
            <p className="truncate text-sm text-muted-foreground">{me?.email ?? me?.phone ?? ''}</p>
          </div>
        </div>

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted-foreground">Role</dt>
          <dd>{[...roles].map((r) => ROLE_LABEL[r]).join(', ')}</dd>
          <dt className="text-muted-foreground">Vendor</dt>
          <dd className="truncate font-mono text-xs leading-5">{vendorScope ?? 'Not on the account yet'}</dd>
          <dt className="text-muted-foreground">2FA</dt>
          <dd className={cn('flex items-center gap-1.5', me?.mfaEnabled === true ? 'text-success' : 'text-warning')}>
            {me?.mfaEnabled === true ? <ShieldCheck className="size-4" /> : <ShieldOff className="size-4" />}
            {me?.mfaEnabled === true ? 'On' : 'Off'}
          </dd>
        </dl>

        <button
          type="button"
          onClick={() => update({ mode: dark ? 'light' : 'dark' })}
          className="flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-sm hover:bg-surface-muted"
        >
          <span className="flex items-center gap-2">
            {dark ? <Moon className="size-4" /> : <Sun className="size-4" />} Theme
          </span>
          <span className="text-muted-foreground">{dark ? 'Night Shed (dark)' : 'Field (light)'}</span>
        </button>

        <div>
          <p className="mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Your access</p>
          <ul className="divide-y rounded-xl border">
            {NAV.flatMap((g) => g.items).map((i) => {
              const ok = canOpen(roles, screenOf(i.screen));
              return (
                <li key={i.to} className={cn('flex items-center gap-2.5 px-3 py-2 text-sm', !ok && 'text-muted-foreground')}>
                  <i.icon className="size-4 shrink-0 opacity-70" aria-hidden />
                  <span className="flex-1">{i.label}</span>
                  {ok ? (
                    <Check className="size-4 text-success" aria-label="Open" />
                  ) : (
                    <Lock className="size-3.5" aria-label="Locked" />
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </Sheet>
  );
}
