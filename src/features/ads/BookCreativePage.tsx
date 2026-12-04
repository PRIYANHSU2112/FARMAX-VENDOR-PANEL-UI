import { ArrowRight, Check, ImageOff, RotateCcw } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorList, useVendorQuery } from '@/api/vendor';
import { FileUpload } from '@/components/common/FileUpload';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { Countdown } from '@/components/data/Countdown';
import { PendingBanner } from '@/components/data/PendingApi';
import { Section } from '@/components/data/Section';
import { Button } from '@/components/ui/button';
import { screenOf } from '@/config/lookup';
import { cn } from '@/lib/cn';
import { useNow } from '@/lib/useNow';

import { BookingStepper } from './parts/BookingStepper';
import { stepUrl } from './parts/labels';
import { NoDraft } from './parts/NoDraft';
import { Renditions } from './parts/Renditions';
import { CREATIVE_RULE, useAssetUpload, type Asset } from './parts/useAssetUpload';
import { useDraft } from './parts/useDraft';
import type { CreativeRow, Destination, Rendition } from './types';

const SCREEN = 'V-17a';

/** @screen V-17a Book Ad Slot: creative and destination (Design Book p21). */
export function BookCreativePage() {
  const navigate = useNavigate();
  const { bookingId, draft } = useDraft();
  const d = draft.data;
  const query = useMemo(() => ({ status: 'APPROVED', objective: d?.objective ?? undefined }), [d?.objective]);
  const creatives = useVendorList<CreativeRow>('getVendorCreatives', query);
  const destinations = useVendorQuery<Destination[]>('getVendorAdsBookingsByIdDestinations', { params: { id: bookingId ?? '-' } }, bookingId !== null);
  const [creativeId, setCreativeId] = useState<string | null>(null);
  const [asset, setAsset] = useState<Asset | null>(null);
  const [destination, setDestination] = useState<string | null>(null);
  const [files, setFiles] = useState<string[]>([]);
  const [seeded, setSeeded] = useState(false);
  if (d !== undefined && !seeded) {
    setSeeded(true);
    setCreativeId(d.creativeId);
    setDestination(d.destination);
  }
  const renditions = useVendorQuery<Rendition[]>('postVendorCreativesByIdRenditions', { params: { id: creativeId ?? '-' }, body: { placementId: d?.placementId } }, creativeId !== null);
  const attach = useVendorAction('putVendorAdsBookingsByIdCreative');
  const onAsset = useCallback((a: Asset) => {
    setAsset(a);
    setCreativeId(null);
  }, []);
  const { upload, register } = useAssetUpload(onAsset);
  const now = useNow(5000);

  if (bookingId === null) return <NoDraft />;
  const holdEnd = d?.holdExpiresAt ?? null;
  const expired = holdEnd !== null && new Date(holdEnd).getTime() <= now;
  const ready = (creativeId !== null || asset !== null) && destination !== null && !expired;

  return (
    <div className="space-y-5">
      <PageHeader title="Book an ad slot" description="Choose the picture farmers see and where a tap takes them" />
      <BookingStepper step={2} bookingId={bookingId} holdExpiresAt={d?.holdExpiresAt} />
      <PendingBanner screen={screenOf(SCREEN)} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Section screen={SCREEN} title="Creative picker" label="Creative" hint="Approved creatives from the Studio, or a ready banner" state={{ ...creatives, data: creatives.isLoading ? undefined : creatives.rows }}>
          {(rows) => (
            <div className="space-y-4">
              {rows.length === 0 ? (
                <EmptyState compact title="No approved creatives" text="Make one in the Creative Studio, or upload a ready banner below." action={<Button asChild size="sm" variant="outline"><Link to="/ads/studio">Open the Studio</Link></Button>} />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                  {rows.map((c) => (
                    <button
                      key={c.creativeId}
                      type="button"
                      aria-pressed={creativeId === c.creativeId}
                      onClick={() => {
                        setCreativeId(c.creativeId);
                        setAsset(null);
                      }}
                      className={cn('overflow-hidden rounded-xl border text-left transition-shadow hover:ring-1 hover:ring-primary/40', creativeId === c.creativeId && 'ring-2 ring-primary')}
                    >
                      <span className="relative block aspect-[1.91/1] bg-surface-muted">
                        {c.thumbUrl === null ? <ImageOff className="absolute inset-0 m-auto size-6 text-muted-foreground" /> : <img src={c.thumbUrl} alt="" className="size-full object-cover" loading="lazy" />}
                        {creativeId === c.creativeId && <Check className="absolute top-2 right-2 size-5 rounded-full bg-primary p-0.5 text-primary-foreground" />}
                      </span>
                      <span className="block px-3 py-2 text-sm font-medium">{c.name}</span>
                    </button>
                  ))}
                </div>
              )}
              <FileUpload
                label="Or upload a ready banner"
                rule={CREATIVE_RULE}
                value={files}
                onChange={setFiles}
                upload={upload}
                disabled={register.pending}
              />
              {register.pending && <p className="text-xs text-muted-foreground">Uploading a banner waits for POST /vendor/creatives/assets (API #146).</p>}
            </div>
          )}
        </Section>

        <div className="space-y-5">
          <Section screen={SCREEN} title="Preview with Sponsored tag" label="Preview" state={asset !== null ? { data: [{ placement: 'Your banner', width: 1200, height: 628, url: asset.url }], pending: false, error: null, refetch: () => undefined } : renditions} idle={creativeId === null && asset === null && 'Pick a creative'}>
            {(list) => <Renditions list={list} />}
          </Section>

          <Section screen={SCREEN} title="Click destination" label="Where a tap goes" state={destinations}>
            {(list) => (
              <div className="space-y-2">
                {list.map((x) => (
                  <label key={x.key} className={cn('flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm', destination === x.key && 'border-primary bg-primary-soft/50', !x.allowed && 'opacity-55')}>
                    <input type="radio" name="destination" checked={destination === x.key} disabled={!x.allowed} onChange={() => setDestination(x.key)} className="mt-0.5 accent-[var(--primary)]" />
                    <span>
                      <span className="font-medium">{x.label}</span>
                      {x.reason !== null && <span className="block text-xs text-muted-foreground">{x.reason}</span>}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </Section>

          <Section screen={SCREEN} title="Hold countdown" label="Seat hold" state={draft}>
            {(b) =>
              b.holdExpiresAt === null || expired ? (
                <div className="space-y-2 text-sm">
                  <p className="text-danger">The 15-minute hold has ended; the seats may be gone.</p>
                  <Button asChild size="sm" variant="outline">
                    <Link to={stepUrl(1, bookingId)}>
                      <RotateCcw /> Pick the dates again
                    </Link>
                  </Button>
                </div>
              ) : (
                <p className="flex items-center justify-between text-sm">
                  Seats are yours for <Countdown to={b.holdExpiresAt} warn={5} danger={1} />
                </p>
              )
            }
          </Section>
        </div>
      </div>

      <div className="flex justify-end">
        <ActionButton
          action={attach}
          disabled={!ready}
          onClick={() =>
            void attach
              .run({ params: { id: bookingId }, body: { creativeId: creativeId ?? undefined, assetId: asset?.assetId, destination } })
              .then(() => {
                attach.reset();
                void navigate(stepUrl(3, bookingId));
              })
              .catch((e: unknown) => toast.error(errorMessage(e)))
          }
        >
          Review and pay <ArrowRight />
        </ActionButton>
      </div>
    </div>
  );
}
