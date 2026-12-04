import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import type { MasterItem } from '@/api/master';
import { useVendorList, useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { type Column } from '@/components/data/DataTable';
import { ListPanel } from '@/components/data/ListPanel';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { FilterSelect, SearchBox } from '@/components/data/SearchBox';
import { Segmented } from '@/components/data/Segmented';
import { screenOf } from '@/config/lookup';
import { formatDateTime } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';

import { ItemDetail } from './parts/ItemDetail';
import { STATE } from './parts/itemState';
import type { CatalogueRow, ItemState } from './types';

const SCREEN = 'V-05';
type Tab = ItemState | 'ALL';

const COLUMNS: Column<CatalogueRow>[] = [
  {
    key: 'item',
    label: 'Item',
    cell: (r) => (
      <span>
        <span className="font-medium">{r.name}</span>
        <span className="block text-xs text-muted-foreground">{r.pack}</span>
      </span>
    ),
  },
  { key: 'category', label: 'Category', cell: (r) => r.category },
  { key: 'state', label: 'State', cell: (r) => <Pill tone={STATE[r.state].tone}>{STATE[r.state].label}</Pill> },
  { key: 'corrections', label: 'Open corrections', align: 'right', cell: (r) => (r.openCorrections > 0 ? <Pill tone="info">{r.openCorrections}</Pill> : '—') },
  { key: 'changed', label: 'Changed', cell: (r) => formatDateTime(r.changedAt) },
];

/** @screen V-05 Catalogue check (Design Book p8): FarmX drafts each listing, the vendor checks every field. */
export function CataloguePage() {
  const [params, setParams] = useSearchParams();
  const itemId = params.get('item');
  const [tab, setTab] = useState<Tab>('WAITING');
  const [text, setText] = useState('');
  const [category, setCategory] = useState('');
  const q = useDebounced(text.trim());
  const categories = useVendorQuery<MasterItem[]>('getMasterProductCategories');
  const query = useMemo(() => ({ state: tab === 'ALL' ? undefined : tab, q: q === '' ? undefined : q, category: category === '' ? undefined : category }), [tab, q, category]);
  const list = useVendorList<CatalogueRow>('getVendorCatalogueItems', query);

  return (
    <div className="space-y-5">
      {itemId === null && <PageHeader title="Catalogue check" description="FarmX writes every listing from your product facts; check each field before it goes live." />}
      <PendingBanner screen={screenOf(SCREEN)} />
      {itemId !== null ? (
        <ItemDetail key={itemId} itemId={itemId} />
      ) : (
        <ListPanel
          screen={SCREEN}
          title="Item list"
          label="Items"
          source={list}
          columns={COLUMNS}
          rowKey={(r) => r.itemId}
          onOpen={(r) => setParams({ item: r.itemId })}
          toolbar={
            <>
              <Segmented
                label="State"
                value={tab}
                onChange={setTab}
                options={[
                  { value: 'WAITING', label: 'Waiting' },
                  { value: 'NEW', label: 'New' },
                  { value: 'CHANGED', label: 'Changed' },
                  { value: 'VERIFIED', label: 'Verified' },
                  { value: 'WAIVED', label: 'Waived' },
                  { value: 'ALL', label: 'All' },
                ]}
              />
              <FilterSelect
                label="Category"
                value={category}
                onChange={setCategory}
                disabled={list.pending}
                options={[{ value: '', label: 'All categories' }, ...(categories.data ?? []).map((c) => ({ value: c.code, label: c.label }))]}
              />
              <SearchBox value={text} onChange={setText} label="Search items" placeholder="Item or pack" disabled={list.pending} />
            </>
          }
          empty={<EmptyState compact title="No items here" text="Change the state, category or search." />}
        />
      )}
    </div>
  );
}
