import { ImageOff, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { useVendorList, useVendorQuery } from '@/api/vendor';
import { FileUpload } from '@/components/common/FileUpload';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { type Column } from '@/components/data/DataTable';
import { ListPanel } from '@/components/data/ListPanel';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { SearchBox } from '@/components/data/SearchBox';
import { Section } from '@/components/data/Section';
import { Segmented } from '@/components/data/Segmented';
import { Button } from '@/components/ui/button';
import { screenOf } from '@/config/lookup';
import { formatDateTime, humanize } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';

import { AdsTabs } from './parts/AdsTabs';
import { BrandKitForm } from './parts/BrandKitForm';
import { CreativeWorkbench } from './parts/CreativeWorkbench';
import { CREATIVE } from './parts/labels';
import { NewCreativeSheet } from './parts/NewCreativeSheet';
import { CREATIVE_RULE, useAssetUpload } from './parts/useAssetUpload';
import type { BrandKit, CreativeDetail, CreativeRow, CreativeStatus, Template } from './types';

const SCREEN = 'V-19';

const COLUMNS: Column<CreativeRow>[] = [
  {
    key: 'name',
    label: 'Creative',
    cell: (r) => (
      <span className="flex items-center gap-2.5">
        <span className="grid h-9 w-16 shrink-0 place-items-center overflow-hidden rounded-md border bg-surface-muted">
          {r.thumbUrl === null ? <ImageOff className="size-4 text-muted-foreground" /> : <img src={r.thumbUrl} alt="" className="size-full object-cover" loading="lazy" />}
        </span>
        <span className="font-medium">{r.name}</span>
      </span>
    ),
  },
  { key: 'objective', label: 'Objective', cell: (r) => humanize(r.objective) },
  { key: 'status', label: 'Status', cell: (r) => <Pill tone={CREATIVE[r.status].tone}>{CREATIVE[r.status].label}</Pill> },
  { key: 'at', label: 'Updated', hideOnCard: true, cell: (r) => formatDateTime(r.updatedAt) },
];

/** @screen V-19 Creative Studio (Design Book p22): templates, brand kit, assets, layer editor, pre-checks, renditions. English layers only. */
export function StudioPage() {
  const [params, setParams] = useSearchParams();
  const selected = params.get('creative');
  const [status, setStatus] = useState<CreativeStatus | 'ALL'>('ALL');
  const [text, setText] = useState('');
  const [creating, setCreating] = useState<string | null | false>(false);
  const [assets, setAssets] = useState<string[]>([]);
  const q = useDebounced(text.trim());
  const templates = useVendorQuery<Template[]>('getVendorCreativesTemplates');
  const kit = useVendorQuery<BrandKit>('getVendorBrandKit');
  const query = useMemo(() => ({ status: status === 'ALL' ? undefined : status, q: q === '' ? undefined : q }), [status, q]);
  const creatives = useVendorList<CreativeRow>('getVendorCreatives', query);
  const detail = useVendorQuery<CreativeDetail>('getVendorCreativesById', { params: { id: selected ?? '-' } }, selected !== null);
  const { upload, register } = useAssetUpload();
  const groups = useMemo(() => [...new Set((templates.data ?? []).map((t) => t.objective))].map((o) => [o, (templates.data ?? []).filter((t) => t.objective === o)] as const), [templates.data]);
  const changed = () => {
    void detail.refetch();
    void creatives.refetch();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Creative Studio"
        description="Make ads from FarmX templates; text is English only"
        actions={
          <Button disabled={templates.data === undefined || templates.data.length === 0} onClick={() => setCreating(null)}>
            <Plus /> New creative
          </Button>
        }
      />
      <AdsTabs active="studio" />
      <PendingBanner screen={screenOf(SCREEN)} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Section screen={SCREEN} title="Template list" label="Templates" hint="Grouped by what the ad is for" state={templates}>
          {() =>
            groups.length === 0 ? (
              <EmptyState compact title="No templates yet" />
            ) : (
              <div className="space-y-5">
                {groups.map(([objective, list]) => (
                  <div key={objective} className="space-y-2">
                    <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{humanize(objective)}</h3>
                    <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                      {list.map((t) => (
                        <div key={t.templateId} className="overflow-hidden rounded-xl border">
                          <div className="aspect-[1.91/1] bg-surface-muted">
                            {t.previewUrl === null ? <ImageOff className="m-auto mt-8 size-6 text-muted-foreground" /> : <img src={t.previewUrl} alt={`${t.name} template`} className="size-full object-cover" loading="lazy" />}
                          </div>
                          <div className="flex items-center justify-between gap-2 px-3 py-2">
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-medium">{t.name}</span>
                              <span className="text-xs text-muted-foreground">{t.size}</span>
                            </span>
                            <Button size="sm" variant="outline" onClick={() => setCreating(t.templateId)}>
                              Use
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )
          }
        </Section>

        <div className="space-y-5">
          <Section screen={SCREEN} title="Brand kit" label="Brand kit" state={kit}>
            {(k) => <BrandKitForm kit={k} onSaved={() => void kit.refetch()} />}
          </Section>
          <Section screen={SCREEN} title="Assets" label="Assets" hint="Pictures for your creatives" state={{ data: assets, pending: register.pending, error: null, refetch: () => undefined }}>
            {/* shortcut: pictures only; motion assets wait for a video type on the upload and the length limits of API #146. */}
            {() => <FileUpload label="Upload pictures" rule={CREATIVE_RULE} value={assets} onChange={setAssets} upload={upload} multiple max={10} />}
          </Section>
        </div>
      </div>

      <ListPanel
        screen={SCREEN}
        title="Creatives"
        label="Your creatives"
        source={creatives}
        columns={COLUMNS}
        rowKey={(r) => r.creativeId}
        onOpen={(r) => setParams({ creative: r.creativeId }, { replace: true })}
        toolbar={
          <>
            <Segmented
              label="Status"
              value={status}
              onChange={setStatus}
              options={[{ value: 'ALL', label: 'All' }, ...Object.entries(CREATIVE).map(([value, c]) => ({ value: value as CreativeStatus, label: c.label }))]}
            />
            <SearchBox value={text} onChange={setText} label="Search creatives" placeholder="Creative name" disabled={creatives.pending} />
          </>
        }
        empty={<EmptyState compact title="No creatives yet" text="Pick a template above to make the first one." />}
      />

      {(detail.pending || selected !== null) && <CreativeWorkbench detail={detail} onChanged={changed} />}

      {creating !== false && templates.data !== undefined && (
        <NewCreativeSheet
          templates={templates.data}
          templateId={creating}
          onClose={() => setCreating(false)}
          onCreated={(id) => {
            setCreating(false);
            void creatives.refetch();
            setParams({ creative: id }, { replace: true });
          }}
        />
      )}
    </div>
  );
}
