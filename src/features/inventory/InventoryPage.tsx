import { AlertTriangle, ClipboardX, FileSpreadsheet, FileText, Lock } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { useVendorList, useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { type Column } from '@/components/data/DataTable';
import { DownloadButton } from '@/components/data/DownloadButton';
import { ListPanel } from '@/components/data/ListPanel';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { FilterSelect, SearchBox } from '@/components/data/SearchBox';
import { Section } from '@/components/data/Section';
import { Button } from '@/components/ui/button';
import { screenOf } from '@/config/lookup';
import { useAuth } from '@/features/auth/useAuth';
import { cn } from '@/lib/cn';
import { formatDate, formatDateTime, formatInrShort, formatNumber, toNumber } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';

import { BinGrid } from './parts/BinGrid';
import { DiscrepancySheet } from './parts/DiscrepancySheet';
import type { BinDetail, BinMap, InventoryRow, InventorySummary, NodeInfo } from './types';

const SCREEN = 'V-08';

const COLUMNS: Column<InventoryRow>[] = [
  {
    key: 'item',
    label: 'Item · batch',
    cell: (r) => (
      <span className={cn(r.status !== 'AVAILABLE' && 'opacity-70')}>
        <span className="flex items-center gap-1 font-medium">
          {r.status === 'QUARANTINED' && <Lock className="size-3.5" aria-label="Quarantined: locked" />} {r.item}
        </span>
        <span className="block font-mono text-xs text-muted-foreground">{r.batch}</span>
      </span>
    ),
  },
  { key: 'expiry', label: 'Expiry', cell: (r) => formatDate(r.expiry) },
  { key: 'loc', label: 'Location', cell: (r) => <span className="font-mono text-xs">{r.location}</span> },
  { key: 'onhand', label: 'On hand', align: 'right', cell: (r) => <span className="num">{formatNumber(r.onHand)}</span> },
  { key: 'res', label: 'Reserved', align: 'right', cell: (r) => <span className="num text-muted-foreground">{formatNumber(r.reserved)}</span> },
  { key: 'avail', label: 'Available', align: 'right', cell: (r) => <span className="num font-semibold">{formatNumber(r.available)}</span> },
  { key: 'status', label: 'Status', cell: (r) => <Pill tone={r.status === 'AVAILABLE' ? 'success' : r.status === 'QUARANTINED' ? 'info' : 'danger'}>{r.status === 'AVAILABLE' ? 'Available' : r.status === 'QUARANTINED' ? 'Quarantined' : 'Expired'}</Pill> },
];

/** @screen V-08 Live inventory (Design Book p9): read-only stock by node, bin map, batches, export. */
export function InventoryPage() {
  const { roles } = useAuth();
  const canReport = roles.has('admin');
  const [params, setParams] = useSearchParams();
  const node = params.get('node') ?? '';
  const [zone, setZone] = useState('');
  const [bin, setBin] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [text, setText] = useState('');
  const [reporting, setReporting] = useState<Record<string, string> | null>(null);
  const q = useDebounced(text.trim());

  const summary = useVendorQuery<InventorySummary>('getVendorInventorySummary');
  const nodes = useVendorQuery<NodeInfo[]>('getNodes');
  const zones = nodes.data?.find((n) => n.nodeId === node)?.zones ?? [];
  const map = useVendorQuery<BinMap>('getVendorInventoryNodesByNodeIdZonesByZoneIdBinMap', { params: { nodeId: node, zoneId: zone } }, node !== '' && zone !== '');
  const detail = useVendorQuery<BinDetail>('getVendorInventoryBinsByBinId', { params: { binId: bin ?? '-' } }, bin !== null);
  const query = useMemo(() => ({ node: node === '' ? undefined : node, status: status === '' ? undefined : status, q: q === '' ? undefined : q }), [node, status, q]);
  const list = useVendorList<InventoryRow>('getVendorInventory', query);
  const degraded = summary.data?.nodes.find((n) => n.nodeId === node && n.status === 'DEGRADED');

  const pickNode = (id: string) => {
    setParams(id === '' ? {} : { node: id }, { replace: true });
    setZone('');
    setBin(null);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Live inventory"
        description="Your stock in FarmX nodes, updated by every scan · read-only"
        actions={
          <>
            {/* @part Export */}
            <DownloadButton op="getVendorInventoryExport" input={{ query: { format: 'xlsx', node: node || undefined } }} name="farmx-inventory.xlsx">
              <FileSpreadsheet /> XLSX
            </DownloadButton>
            <DownloadButton op="getVendorInventoryExport" input={{ query: { format: 'pdf', node: node || undefined } }} name="farmx-inventory.pdf">
              <FileText /> PDF
            </DownloadButton>
            {/* @part Report a discrepancy */}
            {canReport && (
              <Button variant="outline" onClick={() => setReporting({})}>
                <ClipboardX /> Report a discrepancy
              </Button>
            )}
          </>
        }
      />
      <PendingBanner screen={screenOf(SCREEN)} />

      <Section screen={SCREEN} title="Node tabs with counts" label="Nodes" state={summary}>
        {(s) => (
          <div className="space-y-3">
            <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Nodes">
              {[{ nodeId: '', name: 'All nodes', units: s.nodes.reduce((t, n) => t + n.units, 0), value: String(s.nodes.reduce((t, n) => t + toNumber(n.value), 0)), status: 'OK' as const, note: null }, ...s.nodes].map((n) => (
                <button
                  key={n.nodeId}
                  type="button"
                  role="tab"
                  aria-selected={node === n.nodeId}
                  onClick={() => pickNode(n.nodeId)}
                  className={cn('min-w-36 shrink-0 rounded-xl border px-3 py-2 text-left transition-colors', node === n.nodeId ? 'border-primary bg-primary-soft' : 'hover:bg-surface-muted')}
                >
                  <span className="flex items-center gap-1.5 text-sm font-medium">
                    {n.status === 'DEGRADED' && <AlertTriangle className="size-3.5 text-warning" aria-label="Degraded" />} {n.name}
                  </span>
                  <span className="num block text-lg font-bold">{formatNumber(n.units)}</span>
                  <span className="block text-xs text-muted-foreground">{formatInrShort(toNumber(n.value))}</span>
                </button>
              ))}
            </div>
            {degraded !== undefined && (
              <p className="flex items-center gap-2 rounded-xl border border-warning/30 bg-warning/8 px-3 py-2 text-sm">
                <AlertTriangle className="size-4 shrink-0 text-warning" /> {degraded.name} is degraded{degraded.note === null ? '' : `: ${degraded.note}`}. Counts may lag.
              </p>
            )}
          </div>
        )}
      </Section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Section
          screen={SCREEN}
          title="Cold-room bin map"
          label="Bin map"
          state={map}
          idle={zone === '' && 'Pick a node and a zone to see its bins'}
          actions={
            <FilterSelect
              label="Zone"
              value={zone}
              onChange={(z) => {
                setZone(z);
                setBin(null);
              }}
              disabled={zones.length === 0}
              options={[{ value: '', label: node === '' ? 'Pick a node first' : 'Pick a zone' }, ...zones.map((z) => ({ value: z.zoneId, label: z.name }))]}
            />
          }
        >
          {(m) => <BinGrid map={m} selected={bin} onPick={setBin} />}
        </Section>
        <Section screen={SCREEN} title="Bin detail" label={detail.data === undefined ? 'Bin' : `Bin ${detail.data.code}`} state={detail} idle={bin === null && 'Pick one of your bins on the map'}>
          {(b) => (
            <div className="space-y-4 text-sm">
              <p className={cn('rounded-lg px-3 py-1.5 text-xs', b.stale ? 'bg-warning/10 text-warning' : 'bg-surface-muted text-muted-foreground')}>
                Last scan {b.lastScanAt === null ? 'never' : formatDateTime(b.lastScanAt)}
                {b.stale && ' · older than the count window'}
              </p>
              <ul className="divide-y rounded-xl border">
                {b.batches.map((x) => (
                  <li key={x.batch} className="px-3 py-2">
                    <p className="font-medium">{x.item}</p>
                    <p className="text-xs text-muted-foreground">
                      <span className="font-mono">{x.batch}</span> · exp {formatDate(x.expiry)} · {formatNumber(x.units)} units · {formatNumber(x.reserved)} reserved
                    </p>
                  </li>
                ))}
              </ul>
              <div>
                <p className="mb-1 text-xs font-semibold text-muted-foreground">Latest scans</p>
                <ul className="space-y-1 text-xs">
                  {b.scans.map((s) => (
                    <li key={s.at} className="flex justify-between gap-2">
                      <span>{formatDateTime(s.at)}</span>
                      <span className="text-muted-foreground">{s.by}</span>
                      <span className="num">{formatNumber(s.units)}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {canReport && (
                <Button size="sm" variant="outline" className="w-full" onClick={() => setReporting({ bin: b.code, item: b.batches[0]?.item ?? '', batch: b.batches[0]?.batch ?? '' })}>
                  <ClipboardX /> Report a discrepancy here
                </Button>
              )}
            </div>
          )}
        </Section>
      </div>

      <ListPanel
        screen={SCREEN}
        title="Inventory table"
        label="Stock by batch"
        source={list}
        columns={COLUMNS}
        rowKey={(r) => r.rowId}
        toolbar={
          <>
            <FilterSelect
              label="Status"
              value={status}
              onChange={setStatus}
              disabled={list.pending}
              options={[
                { value: '', label: 'All statuses' },
                { value: 'AVAILABLE', label: 'Available' },
                { value: 'QUARANTINED', label: 'Quarantined' },
                { value: 'EXPIRED', label: 'Expired' },
              ]}
            />
            <SearchBox value={text} onChange={setText} label="Search stock" placeholder="Item or batch" disabled={list.pending} />
          </>
        }
        empty={<EmptyState compact title="No stock matches" text="Try another node, status or search." />}
      />
      {reporting !== null && <DiscrepancySheet prefill={reporting} onClose={() => setReporting(null)} />}
    </div>
  );
}
