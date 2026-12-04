import { CheckCircle2, Image as ImageIcon, Lock, RotateCcw, Save, ShieldCheck, Square, Type, XCircle } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorQuery, type ReadState } from '@/api/vendor';
import { FileUpload } from '@/components/common/FileUpload';
import { FormField } from '@/components/common/FormField';
import { EmptyState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { Pill } from '@/components/data/Pill';
import { Section } from '@/components/data/Section';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/cn';

import type { CreativeDetail, Layer, Precheck, Rendition } from '../types';
import { CreativeCanvas } from './CreativeCanvas';
import { CREATIVE, hasIndicScript } from './labels';
import { Renditions } from './Renditions';
import { CREATIVE_RULE, useAssetUpload } from './useAssetUpload';

const SCREEN = 'V-19';
const KIND_ICON = { TEXT: Type, IMAGE: ImageIcon, SHAPE: Square } as const;
const BOUND = { NAME: 'product name', PACK: 'pack size', PRICE: 'tier price' } as const;
const CHECKS = ['File size', 'Text density', 'Banned words', 'Price consistency', 'Rx flag', 'Offer expiry', 'Prohibited claims'];

/** Editor, pre-checks and renditions of one creative (API #149–#152, resubmit #138). */
export function CreativeWorkbench({ detail, onChanged }: { detail: ReadState<CreativeDetail>; onChanged: () => void }) {
  const d = detail.data;
  const [seed, setSeed] = useState<string | null>(null);
  const [layers, setLayers] = useState<Layer[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [checks, setChecks] = useState<Precheck[] | null>(null);
  if (d !== undefined && seed !== d.creativeId) {
    setSeed(d.creativeId);
    setLayers(d.layers);
    setActive(d.layers.find((l) => !l.locked)?.layerId ?? null);
    setChecks(null);
  }
  const save = useVendorAction('putVendorCreativesById');
  const precheck = useVendorAction<Precheck[]>('postVendorCreativesByIdPrecheck');
  const resubmit = useVendorAction('postVendorAdsBookingsByIdResubmit');
  const renditions = useVendorQuery<Rendition[]>('postVendorCreativesByIdRenditions', { params: { id: d?.creativeId ?? '-' }, body: {} }, d !== undefined);
  const { upload, register } = useAssetUpload();

  const layer = layers.find((l) => l.layerId === active);
  const dirty = d !== undefined && JSON.stringify(layers) !== JSON.stringify(d.layers);
  const indic = layers.some((l) => l.text !== undefined && hasIndicScript(l.text));
  const passed = checks !== null && checks.every((c) => c.pass);
  const setLayer = (id: string, patch: Partial<Layer>) => {
    setLayers((all) => all.map((l) => (l.layerId === id ? { ...l, ...patch } : l)));
    setChecks(null);
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
      <Section
        screen={SCREEN}
        title="Editor with layer list"
        label={d === undefined ? 'Editor' : `Editor · ${d.name}`}
        hint="Free-drag canvas and motion editing come later"
        state={detail}
        actions={d !== undefined && <Pill tone={CREATIVE[d.status].tone}>{CREATIVE[d.status].label}</Pill>}
      >
        {(c) => (
          <div className="grid gap-4 lg:grid-cols-[210px_minmax(0,1fr)]">
            <ul aria-label="Layers" className="space-y-1">
              {layers.map((l) => {
                const Icon = KIND_ICON[l.kind];
                return (
                  <li key={l.layerId}>
                    <button
                      type="button"
                      aria-pressed={active === l.layerId}
                      onClick={() => setActive(l.layerId)}
                      className={cn('flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-surface-muted', active === l.layerId && 'bg-primary-soft font-medium')}
                    >
                      <Icon className="size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate">{l.name}</span>
                      {l.bound !== undefined && <Pill tone="info">catalogue</Pill>}
                      {l.locked && <Lock className="size-3.5 text-muted-foreground" aria-label="Locked" />}
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="min-w-0 space-y-4">
              <CreativeCanvas width={c.width} height={c.height} background={c.background} layers={layers} active={active} />
              {layer === undefined ? (
                <p className="text-sm text-muted-foreground">Pick a layer to edit it.</p>
              ) : layer.locked ? (
                <p className="flex items-center gap-2 rounded-xl bg-surface-muted px-3 py-2 text-sm">
                  <Lock className="size-4" /> {layer.name} is locked by the template.
                </p>
              ) : layer.bound !== undefined ? (
                <p className="rounded-xl bg-surface-muted px-3 py-2 text-sm">
                  {layer.name} shows the {BOUND[layer.bound]} from your catalogue, so it always matches the listing.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {layer.kind === 'TEXT' && (
                    <FormField id="layer-text" label="Text" wide error={layer.text !== undefined && hasIndicScript(layer.text) ? 'English only: ad text cannot use Indian-language scripts' : undefined}>
                      <Input id="layer-text" value={layer.text ?? ''} maxLength={120} onChange={(e) => setLayer(layer.layerId, { text: e.target.value })} />
                    </FormField>
                  )}
                  {layer.kind === 'IMAGE' && (
                    <div className="sm:col-span-2">
                      <FileUpload
                        key={layer.layerId}
                        label="Picture"
                        rule={CREATIVE_RULE}
                        value={layer.imageUrl === undefined ? [] : [layer.imageUrl]}
                        onChange={(v) => setLayer(layer.layerId, { imageUrl: v[0] })}
                        upload={upload}
                        disabled={register.pending}
                      />
                    </div>
                  )}
                  {layer.kind !== 'IMAGE' && (
                    <FormField id="layer-color" label="Colour">
                      <input id="layer-color" type="color" value={layer.color ?? '#000000'} onChange={(e) => setLayer(layer.layerId, { color: e.target.value })} className="h-10 w-20 cursor-pointer rounded-lg border bg-transparent" />
                    </FormField>
                  )}
                  {layer.kind === 'TEXT' && (
                    <FormField id="layer-size" label={`Size ${String(layer.size ?? 5)}`}>
                      <input id="layer-size" type="range" min={2} max={14} step={0.5} value={layer.size ?? 5} onChange={(e) => setLayer(layer.layerId, { size: Number(e.target.value) })} className="w-full accent-[var(--primary)]" />
                    </FormField>
                  )}
                </div>
              )}
              <div className="flex justify-end">
                <ActionButton
                  action={save}
                  disabled={!dirty || indic}
                  onClick={() =>
                    void save
                      .run({ params: { id: c.creativeId }, body: { layers } })
                      .then(() => {
                        save.reset();
                        toast.success('Master saved');
                        onChanged();
                        void renditions.refetch();
                      })
                      .catch((e: unknown) => toast.error(errorMessage(e)))
                  }
                >
                  <Save /> Save master
                </ActionButton>
              </div>
            </div>
          </div>
        )}
      </Section>

      <div className="space-y-5">
        <Section screen={SCREEN} title="Automated pre-checks" label="Pre-checks" state={detail}>
          {(c) => (
            <div className="space-y-3">
              {checks === null ? (
                <ul className="grid grid-cols-2 gap-1 text-xs text-muted-foreground">
                  {CHECKS.map((k) => (
                    <li key={k}>· {k}</li>
                  ))}
                </ul>
              ) : (
                <ul className="space-y-1.5">
                  {checks.map((k) => (
                    <li key={k.key} className="flex items-start gap-2 text-sm">
                      {k.pass ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-danger" />}
                      <span>
                        {k.label}
                        {k.detail !== null && <span className="block text-xs text-muted-foreground">{k.detail}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <ActionButton
                action={precheck}
                variant="outline"
                className="w-full"
                disabled={dirty}
                onClick={() =>
                  void precheck
                    .run({ params: { id: c.creativeId }, body: {} })
                    .then((result) => {
                      precheck.reset();
                      setChecks(result);
                      onChanged();
                    })
                    .catch((e: unknown) => toast.error(errorMessage(e)))
                }
              >
                <ShieldCheck /> {dirty ? 'Save the master first' : 'Run the checks'}
              </ActionButton>
              {c.returnedBookingId !== null && (
                <ActionButton
                  action={resubmit}
                  className="w-full"
                  disabled={!passed}
                  onClick={() =>
                    void resubmit
                      .run({ params: { id: c.returnedBookingId ?? '-' }, body: { creativeId: c.creativeId } })
                      .then(() => {
                        resubmit.reset();
                        toast.success('The booking went back for validation');
                        onChanged();
                      })
                      .catch((e: unknown) => toast.error(errorMessage(e)))
                  }
                >
                  <RotateCcw /> Resubmit the returned booking
                </ActionButton>
              )}
            </div>
          )}
        </Section>
        <Section screen={SCREEN} title="Renditions" label="Sizes per placement" state={renditions}>
          {(list) => (dirty ? <EmptyState compact title="Save to refresh the sizes" /> : <Renditions list={list} className="sm:grid-cols-2 xl:grid-cols-1" />)}
        </Section>
      </div>
    </div>
  );
}
