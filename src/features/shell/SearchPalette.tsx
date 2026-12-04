import { CornerDownLeft, FileText, Layers, Megaphone, Package, PhoneCall, Search, Truck, type LucideIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';

import { useVendorQuery } from '@/api/vendor';
import { OpChip, PendingPill } from '@/components/data/PendingApi';
import { Modal } from '@/components/ui/modal';
import { navFor } from '@/config/navigation';
import { useAuth } from '@/features/auth/useAuth';
import { cn } from '@/lib/cn';
import { useDebounced } from '@/lib/useDebounced';

/** GET /search (API #15): tenant-scoped records. No schema is documented: confirm with the backend. */
export interface SearchHit {
  kind: 'SKU' | 'BATCH' | 'CONSIGNMENT' | 'PO' | 'CAMPAIGN' | 'LEAD';
  id: string;
  title: string;
  subtitle: string | null;
  /** Batch: the consignment it came in on. */
  consignmentId?: string | null;
}

const KIND: Record<SearchHit['kind'], { label: string; icon: LucideIcon; to: (h: SearchHit) => string }> = {
  SKU: { label: 'SKU', icon: Package, to: (h) => `/catalogue?item=${h.id}` },
  BATCH: { label: 'Batch', icon: Layers, to: (h) => (h.consignmentId ? `/consignments/${h.consignmentId}` : '/inventory') },
  CONSIGNMENT: { label: 'Consignment', icon: Truck, to: (h) => `/consignments/${h.id}` },
  PO: { label: 'PO', icon: FileText, to: (h) => `/purchasing/po/${h.id}` },
  CAMPAIGN: { label: 'Campaign', icon: Megaphone, to: (h) => `/ads/campaigns?campaign=${h.id}` },
  LEAD: { label: 'Lead', icon: PhoneCall, to: (h) => `/leads?lead=${h.id}` },
};

const rowClass = (first: boolean) =>
  cn('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-surface-muted', first && 'bg-surface-muted');

/**
 * C-03 search: records (SKU, batch, consignment, PO, campaign, lead; API #15) the user's role may open,
 * then screens by name (menu data). Without API #15 only the screens are searched.
 */
export function SearchPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { roles } = useAuth();
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const items = useMemo(() => navFor(roles).flatMap((g) => g.items), [roles]);
  const q = text.trim().toLowerCase();
  const term = useDebounced(q);
  const search = useVendorQuery<SearchHit[]>('getSearch', { query: { q: term } }, term.length >= 2);
  const records = (term.length >= 2 ? (search.data ?? []) : [])
    .map((h) => ({ hit: h, to: KIND[h.kind].to(h) }))
    .filter((r) => items.some((i) => i.to !== '/' && r.to.startsWith(i.to)));
  const hits = q === '' ? items : items.filter((i) => i.label.toLowerCase().includes(q));
  const first = records[0]?.to ?? hits[0]?.to;
  const go = (to: string) => {
    onOpenChange(false);
    setText('');
    void navigate(to);
  };
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Search" className="sm:top-[18%] sm:translate-y-0">
      <div className="space-y-3 pb-1">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && first !== undefined) go(first);
            }}
            placeholder="Search SKU, batch, consignment, PO"
            aria-label="Search"
            className="field-input pl-9"
          />
        </div>
        {search.pending ? (
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-dashed px-3 py-2 text-xs text-muted-foreground">
            <PendingPill label="Record search: waiting for backend" />
            <OpChip op={search.op} />
          </div>
        ) : (
          records.length > 0 && (
            <>
              <p className="px-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">Records</p>
              <ul className="-mx-1 max-h-60 overflow-y-auto">
                {records.map(({ hit, to }, n) => {
                  const k = KIND[hit.kind];
                  return (
                    <li key={`${hit.kind}:${hit.id}`}>
                      <button type="button" onClick={() => go(to)} className={rowClass(n === 0)}>
                        <k.icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{hit.title}</span>
                          {hit.subtitle !== null && <span className="block truncate text-xs text-muted-foreground">{hit.subtitle}</span>}
                        </span>
                        <span className="text-[11px] text-muted-foreground">{k.label}</span>
                        {n === 0 && <CornerDownLeft className="size-3.5 text-muted-foreground" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )
        )}
        <p className="px-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">Jump to</p>
        <ul className="-mx-1 max-h-72 overflow-y-auto">
          {hits.map((i, n) => (
            <li key={i.to}>
              <button type="button" onClick={() => go(i.to)} className={rowClass(n === 0 && q !== '' && records.length === 0)}>
                <i.icon className="size-4 text-muted-foreground" aria-hidden />
                <span className="flex-1">{i.label}</span>
                {n === 0 && q !== '' && records.length === 0 && <CornerDownLeft className="size-3.5 text-muted-foreground" />}
              </button>
            </li>
          ))}
          {hits.length === 0 && records.length === 0 && (
            <li className="px-3 py-6 text-center text-sm text-muted-foreground">Nothing called “{text}”.</li>
          )}
        </ul>
      </div>
    </Modal>
  );
}
