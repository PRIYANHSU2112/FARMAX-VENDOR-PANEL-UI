import { ChevronDown, FlaskConical, Menu, Moon, Search, Sun, Wallet as WalletIcon, Warehouse } from 'lucide-react';
import { Link, useNavigate } from 'react-router';

import { getDemo } from '@/api/demo';
import { useVendorQuery } from '@/api/vendor';
import { OpChip, PendingPill } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip } from '@/components/ui/tooltip';
import { screenOf } from '@/config/lookup';
import type { Wallet } from '@/features/ads/types';
import type { NodeInfo } from '@/features/inventory/types';
import { NotificationsBell } from '@/features/notifications/NotificationsBell';
import { canOpen } from '@/features/auth/roles';
import { useAuth } from '@/features/auth/useAuth';
import { formatMoney, toNumber } from '@/lib/format';
import { useTheme } from '@/theme/useTheme';

/** C-03 node switcher: your nodes and their status (API #16); a node opens its live inventory. */
function NodeSwitcher() {
  const nodes = useVendorQuery<NodeInfo[]>('getNodes');
  const navigate = useNavigate();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="hidden md:inline-flex">
          <Warehouse /> All nodes <ChevronDown className="opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel>Nodes</DropdownMenuLabel>
        <DropdownMenuCheckboxItem checked>All nodes</DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        {nodes.pending ? (
          <div className="space-y-1.5 px-2 py-2 text-xs text-muted-foreground">
            <div className="flex flex-wrap gap-1.5">
              <PendingPill />
              <OpChip op={nodes.op} />
            </div>
            <p>Your nodes with their status (open, degraded, closed) and failover node come from this endpoint.</p>
          </div>
        ) : (
          (nodes.data ?? []).map((n) => (
            <DropdownMenuItem key={n.nodeId} onSelect={() => void navigate(`/inventory?node=${n.nodeId}`)}>
              <span className="min-w-0 flex-1 truncate">{n.name}</span>
              <Pill tone={n.status === 'OK' ? 'success' : 'warning'}>{n.status === 'OK' ? 'Open' : 'Degraded'}</Pill>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** C-03 ad wallet chip: the balance (API #155); opens the wallet. */
function WalletChip() {
  const wallet = useVendorQuery<Wallet>('getVendorAdsWallet');
  const { op } = wallet;
  const chip = (
    <Link
      to="/ads/wallet"
      className="hidden h-10 items-center gap-2 rounded-xl border bg-surface px-3 text-sm transition-colors hover:bg-surface-muted lg:inline-flex"
    >
      <WalletIcon className="size-4 text-primary" aria-hidden />
      <span className="text-muted-foreground">Ad wallet</span>
      <span className="num font-semibold">
        {wallet.data === undefined ? '₹ —' : formatMoney(toNumber(wallet.data.balance))}
      </span>
      {wallet.pending && <span className="size-1.5 rounded-full bg-warning" aria-label="Waiting for backend" />}
    </Link>
  );
  if (!wallet.pending) return chip;
  return (
    <Tooltip side="bottom" content={`Balance: ${op.method} ${op.path} (API #${String(op.n)}) is not built yet`}>
      {chip}
    </Tooltip>
  );
}

/** Sample-data mode is on (dev server or a VITE_DEMO build): nothing on screen is real vendor data. */
function DemoBadge() {
  if (getDemo() === null) return null;
  return (
    <Tooltip side="bottom" content="Sample data: the vendor backend is not built yet. Your changes last until you reload.">
      <span
        tabIndex={0}
        aria-label="Demo data"
        className="inline-flex h-7 items-center gap-1.5 rounded-full bg-info/12 px-2.5 text-[11px] font-semibold text-info ring-1 ring-info/25 ring-inset"
      >
        <FlaskConical className="size-3.5" aria-hidden />
        <span className="hidden sm:inline">Demo data</span>
      </span>
    </Tooltip>
  );
}

export function TopBar({ onOpenMenu, onOpenSearch }: { onOpenMenu: () => void; onOpenSearch: () => void }) {
  const { roles } = useAuth();
  const { settings, update } = useTheme();
  const dark = settings.mode === 'dark';
  return (
    <header className="sticky top-0 z-(--z-sticky) flex h-16 items-center gap-2 border-b bg-background/80 px-3 backdrop-blur-xl sm:gap-3 sm:px-6">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onOpenMenu} aria-label="Open menu">
        <Menu />
      </Button>
      <button
        type="button"
        onClick={onOpenSearch}
        className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border bg-surface px-3 text-sm text-muted-foreground transition-colors hover:border-primary/40 sm:max-w-md"
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="truncate">Search SKU, batch, consignment, PO</span>
        <kbd className="ml-auto hidden rounded-md border bg-surface-muted px-1.5 font-sans text-[11px] sm:inline">/</kbd>
      </button>
      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        <DemoBadge />
        {/* @part C-03 · Node switcher */}
        <NodeSwitcher />
        {/* @part C-03 · Ad wallet chip */}
        {canOpen(roles, screenOf('V-20b')) && <WalletChip />}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => update({ mode: dark ? 'light' : 'dark' })}
          aria-label={dark ? 'Light theme' : 'Dark theme'}
        >
          {dark ? <Sun /> : <Moon />}
        </Button>
        {/* @part C-03 · Notifications bell */}
        <NotificationsBell />
      </div>
    </header>
  );
}
