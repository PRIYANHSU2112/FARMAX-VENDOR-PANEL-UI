import { ArrowLeft, BadgeCheck, CheckCheck, GitCompareArrows, Lock, PencilLine, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorQuery } from '@/api/vendor';
import { EmptyState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { DataTable, type Column } from '@/components/data/DataTable';
import { Pill } from '@/components/data/Pill';
import { Section } from '@/components/data/Section';
import { Timeline } from '@/components/data/Timeline';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { formatDateTime, formatMoney, formatNumber, toNumber } from '@/lib/format';

import type { CatalogueItem, Correction, ItemField, ItemVersion, StorefrontPreview, VersionDiff } from '../types';
import { CorrectionSheet } from './CorrectionSheet';
import { STATE } from './itemState';

const SCREEN = 'V-05';

function VerifyField({ itemId, field, onDone }: { itemId: string; field: ItemField; onDone: () => void }) {
  const verify = useVendorAction('postVendorCatalogueItemsByIdFieldsByFieldKeyVerify');
  if (field.state === 'VERIFIED') return <Pill tone="success">Verified</Pill>;
  return (
    <ActionButton
      action={verify}
      size="sm"
      variant="outline"
      onClick={() =>
        void verify
          .run({ params: { id: itemId, fieldKey: field.key } })
          .then(() => {
            verify.reset();
            onDone();
          })
          .catch((e: unknown) => toast.error(errorMessage(e)))
      }
    >
      <CheckCheck /> Verify
    </ActionButton>
  );
}

const CORRECTION_TONE = { OPEN: 'info', APPROVED: 'success', REJECTED: 'danger' } as const;

/** One item: fields to verify, storefront preview, corrections, versions with diff. */
export function ItemDetail({ itemId }: { itemId: string }) {
  const item = useVendorQuery<CatalogueItem>('getVendorCatalogueItemsById', { params: { id: itemId } });
  const preview = useVendorQuery<StorefrontPreview>('getVendorCatalogueItemsByIdStorefrontPreview', { params: { id: itemId } });
  const corrections = useVendorQuery<Correction[]>('getVendorCatalogueItemsByIdCorrections', { params: { id: itemId } });
  const versions = useVendorQuery<ItemVersion[]>('getVendorCatalogueItemsByIdVersions', { params: { id: itemId } });
  const [version, setVersion] = useState<number | null>(null);
  const diff = useVendorQuery<VersionDiff>('getVendorCatalogueItemsByIdVersionsByVDiff', { params: { id: itemId, v: String(version ?? 0) } }, version !== null);
  const verifyItem = useVendorAction('postVendorCatalogueItemsByIdVerify');
  const [correcting, setCorrecting] = useState<string | null>(null);
  const refresh = () => {
    void item.refetch();
    void preview.refetch();
    void versions.refetch();
  };

  const i = item.data;
  const blocked = i !== undefined && i.openCorrections > 0;
  const fieldColumns: Column<ItemField>[] = [
    { key: 'label', label: 'Field', cell: (f) => <span className="font-medium">{f.label}</span> },
    { key: 'value', label: 'Value', minWidth: 200, cell: (f) => <span className="whitespace-pre-line">{f.value ?? '—'}</span> },
    { key: 'source', label: 'Source', cell: (f) => <span className="text-muted-foreground">{f.source}</span> },
    { key: 'verify', label: 'State', cell: (f) => <VerifyField itemId={itemId} field={f} onDone={refresh} /> },
    {
      key: 'fix',
      label: '',
      align: 'right',
      cell: (f) => (
        <Button size="sm" variant="ghost" onClick={() => setCorrecting(f.key)}>
          <PencilLine /> Correct
        </Button>
      ),
    },
  ];
  const versionColumns: Column<ItemVersion>[] = [
    { key: 'v', label: 'Version', cell: (v) => <span className="num font-mono">v{v.version}</span> },
    { key: 'what', label: 'What changed', cell: (v) => v.what },
    { key: 'by', label: 'Who', cell: (v) => v.by },
    { key: 'source', label: 'Source', cell: (v) => v.source },
    { key: 'at', label: 'Date', cell: (v) => formatDateTime(v.at) },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link to="/catalogue" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft className="size-4" /> All items
        </Link>
        {i !== undefined && (
          <>
            <h1 className="font-display text-2xl font-bold">{i.name}</h1>
            <span className="text-sm text-muted-foreground">{i.pack}</span>
            <Pill tone={STATE[i.state].tone}>{STATE[i.state].label}</Pill>
          </>
        )}
        <div className="ml-auto flex flex-col items-end gap-1">
          <ActionButton
            action={verifyItem}
            disabled={i === undefined || blocked || i.state === 'VERIFIED'}
            onClick={() =>
              void verifyItem
                .run({ params: { id: itemId } })
                .then(() => {
                  verifyItem.reset();
                  toast.success('Item verified');
                  refresh();
                })
                .catch((e: unknown) => toast.error(errorMessage(e)))
            }
          >
            <ShieldCheck /> Verify item
          </ActionButton>
          {blocked && <span className="text-xs text-warning">Waits for the open correction</span>}
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Section screen={SCREEN} title="Field table with verify per field" label="Fields" hint="Check each value; ask for a correction where it is wrong" state={item} bodyClassName="px-0 py-0 sm:px-0">
          {(d) => (
            <div>
              <DataTable columns={fieldColumns} rows={d.fields} rowKey={(f) => f.key} empty={<EmptyState compact title="No fields yet" />} />
              <div className="border-t px-4 py-3 sm:px-5">
                <p className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                  <Lock className="size-4 text-muted-foreground" /> Published price tiers · set by FarmX, read-only
                </p>
                <div className="flex flex-wrap gap-2">
                  {d.priceTiers.length === 0
                    ? <span className="text-sm text-muted-foreground">Not priced yet</span>
                    : d.priceTiers.map((t) => (
                        <span key={t.label} className="rounded-lg bg-surface-muted px-2.5 py-1.5 text-xs">
                          {t.label} · {formatNumber(t.minQty)}+ · <span className="num font-semibold">{formatMoney(toNumber(t.price), true)}</span>
                        </span>
                      ))}
                </div>
              </div>
            </div>
          )}
        </Section>

        <Section screen={SCREEN} title="Storefront preview" label="What the farmer sees" state={preview}>
          {(p) => (
            <div className="mx-auto max-w-[300px] overflow-hidden rounded-[1.75rem] border-4 border-surface-muted bg-background shadow-lg">
              <div className="aspect-square bg-surface-muted">
                {p.imageUrl === null ? (
                  <div className="grid size-full place-items-center text-xs text-muted-foreground">No picture yet</div>
                ) : (
                  <img src={p.imageUrl} alt={p.title} className="size-full object-cover" loading="lazy" />
                )}
              </div>
              <div className="space-y-2 p-4">
                <p className="font-display font-semibold leading-tight">{p.title}</p>
                <p className="text-xs text-muted-foreground">{p.subtitle}</p>
                <div className="flex flex-wrap gap-1">
                  {p.badges.map((b) => (
                    <span key={b} className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-medium text-success">
                      <BadgeCheck className="size-3" /> {b}
                    </span>
                  ))}
                </div>
                <ul className="list-disc space-y-0.5 pl-4 text-xs">
                  {p.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
                <p className="num text-lg font-bold">{p.priceText ?? 'Price set by FarmX'}</p>
              </div>
            </div>
          )}
        </Section>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section
          screen={SCREEN}
          title="Correction drawer"
          label="Corrections"
          state={corrections}
          actions={
            <Button size="sm" variant="outline" disabled={i === undefined} onClick={() => setCorrecting(i?.fields[0]?.key ?? '')}>
              <PencilLine /> Request
            </Button>
          }
        >
          {(list) =>
            list.length === 0 ? (
              <EmptyState compact title="No corrections asked" />
            ) : (
              <Timeline
                items={list.map((c) => ({
                  key: c.correctionId,
                  at: c.createdAt,
                  tone: CORRECTION_TONE[c.status],
                  title: (
                    <span>
                      {c.fieldLabel} → <span className="font-semibold">{c.requested}</span>
                    </span>
                  ),
                  text: [c.reason, c.status === 'OPEN' ? 'Waiting for FarmX' : c.status === 'APPROVED' ? 'Approved' : 'Not accepted', c.note].filter(Boolean).join(' · '),
                }))}
              />
            )
          }
        </Section>

        <Section screen={SCREEN} title="Version history" hint="Pick a version to see what changed" state={versions} bodyClassName="px-0 py-0 sm:px-0">
          {(list) => (
            <div>
              <DataTable columns={versionColumns} rows={list} rowKey={(v) => String(v.version)} onOpen={(v) => setVersion(v.version)} empty={<EmptyState compact title="No versions yet" />} />
              {version !== null && (
                <div className="space-y-2 border-t px-4 py-3 sm:px-5">
                  <p className="flex items-center gap-1.5 text-sm font-medium">
                    <GitCompareArrows className="size-4" /> Changes in v{version}
                  </p>
                  {diff.data === undefined ? (
                    <p className="text-sm text-muted-foreground">{diff.pending ? 'Waits for the diff endpoint (API #56).' : 'Loading…'}</p>
                  ) : (
                    <ul className="space-y-1.5 text-sm">
                      {diff.data.changes.map((c) => (
                        <li key={c.field} className="grid gap-1 rounded-lg bg-surface-muted px-3 py-2 sm:grid-cols-[140px_minmax(0,1fr)]">
                          <span className="font-medium">{c.field}</span>
                          <span>
                            <span className={cn('text-danger line-through', c.before === null && 'hidden')}>{c.before}</span>{' '}
                            <span className="text-success">{c.after ?? 'removed'}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}
        </Section>
      </div>

      {correcting !== null && i !== undefined && (
        <CorrectionSheet
          item={i}
          field={correcting}
          onClose={() => setCorrecting(null)}
          onSent={() => {
            setCorrecting(null);
            void corrections.refetch();
            void item.refetch();
          }}
        />
      )}
    </div>
  );
}
