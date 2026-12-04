import { ArrowRight, Check, Lock, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import type { MasterItem } from '@/api/master';
import { useVendorAction, useVendorQuery } from '@/api/vendor';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { PendingBanner } from '@/components/data/PendingApi';
import { SearchBox } from '@/components/data/SearchBox';
import { Section } from '@/components/data/Section';
import { screenOf } from '@/config/lookup';
import { cn } from '@/lib/cn';
import { formatInrShort, formatNumber, toNumber } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';

import { BookingStepper } from './parts/BookingStepper';
import { PRODUCTION, stepUrl } from './parts/labels';
import type { Audience, AudienceEstimate, BookingDetail, EligibleProduct, Objective } from './types';

const SCREEN = 'V-15';
// shortcut: age bands and production types are fixed here; read them from a master list once the backend serves one.
const AGE_BANDS = ['Any age', '18–30', '31–45', '46–60', '60+'];
const EMPTY: Audience = { territories: [], ageBand: 'Any age', productionTypes: [], b2c: false };

const chip = (on: boolean) => cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors', on ? 'border-primary bg-primary-soft font-medium text-primary' : 'hover:bg-surface-muted');
const toggle = <T,>(list: readonly T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** @screen V-15 Book Ad Slot: objective and audience (Design Book p19). */
export function BookObjectivePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const bookingId = params.get('booking');
  const draft = useVendorQuery<BookingDetail>('getVendorAdsBookingsById', { params: { id: bookingId ?? '-' } }, bookingId !== null);
  const objectives = useVendorQuery<Objective[]>('getVendorAdsObjectives');
  const products = useVendorQuery<EligibleProduct[]>('getVendorAdsEligibleProducts');
  const territories = useVendorQuery<MasterItem[]>('getMasterTerritories');
  const create = useVendorAction<BookingDetail>('postVendorAdsBookings');
  const save = useVendorAction<BookingDetail>('patchVendorAdsBookingsById');
  const discard = useVendorAction('deleteVendorAdsBookingsById');

  const [objective, setObjective] = useState<string | null>(null);
  const [productIds, setProductIds] = useState<string[]>([]);
  const [audience, setAudience] = useState<Audience>(EMPTY);
  const [place, setPlace] = useState('');
  const [asking, setAsking] = useState(false);
  // A resumed draft fills the choices once.
  const [seeded, setSeeded] = useState(false);
  if (draft.data !== undefined && !seeded) {
    setSeeded(true);
    setObjective(draft.data.objective);
    setProductIds(draft.data.productIds);
    setAudience(draft.data.audience ?? EMPTY);
  }

  const reachInput = useDebounced(audience, 500);
  const estimate = useVendorQuery<AudienceEstimate>('postVendorAdsAudienceEstimate', { body: { ...reachInput, productIds } }, reachInput.territories.length > 0);
  const e = estimate.data;
  const tooSmall = e !== undefined && e.farms < e.minFarms;
  const q = place.trim().toLowerCase();
  const ready = objective !== null && productIds.length > 0 && audience.territories.length > 0 && e !== undefined && !tooSmall;
  const fail = (err: unknown) => toast.error(errorMessage(err));

  const next = async () => {
    const body = { objective, productIds, audience };
    try {
      const b = bookingId === null ? await create.run({ body }) : await save.run({ params: { id: bookingId }, body });
      create.reset();
      save.reset();
      void navigate(stepUrl(1, b.bookingId));
    } catch (err) {
      fail(err);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Book an ad slot" description="Reach farms that need your products: pick the goal and the audience first" />
      <BookingStepper step={0} bookingId={bookingId} />
      <PendingBanner screen={screenOf(SCREEN)} />

      <Section screen={SCREEN} title="Objective cards" label="1 · What is the ad for?" state={objectives}>
        {(list) => (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {list.map((o) => (
              <button
                key={o.key}
                type="button"
                aria-pressed={objective === o.key}
                onClick={() => setObjective(o.key)}
                className={cn('panel space-y-2 p-4 text-left transition-shadow hover:ring-1 hover:ring-primary/40', objective === o.key && 'ring-2 ring-primary')}
              >
                <p className="flex items-center justify-between font-display font-semibold">
                  {o.label} {objective === o.key && <Check className="size-4 text-primary" />}
                </p>
                <p className="text-xs text-muted-foreground">{o.description}</p>
                <p className="text-[11px] text-muted-foreground">Opens: {o.destinations.join(', ')}</p>
              </button>
            ))}
          </div>
        )}
      </Section>

      <Section screen={SCREEN} title="Product picker" label="2 · Which products?" hint="Only your own listed products can be advertised" state={products}>
        {(list) =>
          list.length === 0 ? (
            <EmptyState compact title="No listed products yet" text="Products appear once FarmX lists them." />
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {list.map((p) => {
                const on = productIds.includes(p.productId);
                return (
                  <label key={p.productId} className={cn('flex items-center gap-3 rounded-xl border p-2.5 text-sm', on && 'border-primary bg-primary-soft/50', !p.eligible && 'opacity-60')} title={p.reason ?? undefined}>
                    <input type="checkbox" checked={on} disabled={!p.eligible} onChange={() => setProductIds((ids) => toggle(ids, p.productId))} className="size-4 accent-[var(--primary)]" />
                    {p.imageUrl === null ? <span className="size-10 rounded-lg bg-surface-muted" /> : <img src={p.imageUrl} alt="" className="size-10 rounded-lg object-cover" loading="lazy" />}
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{p.name}</span>
                      <span className="block text-xs text-muted-foreground">{p.eligible ? p.pack : p.reason}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          )
        }
      </Section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Section screen={SCREEN} title="Audience builder" label="3 · Who should see it?" state={territories}>
          {(list) => (
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium">Territories {audience.territories.length > 0 && <span className="text-muted-foreground">· {audience.territories.length} picked</span>}</p>
                  <SearchBox value={place} onChange={setPlace} label="Search territories" placeholder="District or mandal" />
                </div>
                <div className="flex max-h-48 flex-wrap gap-2 overflow-y-auto">
                  {list
                    .filter((t) => q === '' || t.label.toLowerCase().includes(q) || audience.territories.includes(t.code))
                    .slice(0, 120)
                    .map((t) => (
                      <button key={t.code} type="button" aria-pressed={audience.territories.includes(t.code)} onClick={() => setAudience((a) => ({ ...a, territories: toggle(a.territories, t.code) }))} className={chip(audience.territories.includes(t.code))}>
                        {t.label}
                        {t.parent !== undefined && <span className="text-xs text-muted-foreground">{t.parent}</span>}
                      </button>
                    ))}
                </div>
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium">Production type</p>
                <div className="flex flex-wrap gap-2">
                  {PRODUCTION.map((p) => (
                    <button key={p} type="button" aria-pressed={audience.productionTypes.includes(p)} onClick={() => setAudience((a) => ({ ...a, productionTypes: toggle(a.productionTypes, p) }))} className={chip(audience.productionTypes.includes(p))}>
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-end gap-4">
                <label className="space-y-1.5 text-sm font-medium">
                  Farmer age
                  <select value={audience.ageBand} onChange={(ev) => setAudience((a) => ({ ...a, ageBand: ev.target.value }))} className="field-input w-40 font-normal">
                    {AGE_BANDS.map((b) => (
                      <option key={b}>{b}</option>
                    ))}
                  </select>
                </label>
                <label className={cn('flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm', e !== undefined && e.b2cLocked !== null && 'opacity-60')} title={e?.b2cLocked ?? undefined}>
                  <input type="checkbox" checked={audience.b2c} disabled={e === undefined || e.b2cLocked !== null} onChange={(ev) => setAudience((a) => ({ ...a, b2c: ev.target.checked }))} className="size-4 accent-[var(--primary)]" />
                  Also show to home buyers (B2C)
                  {e !== undefined && e.b2cLocked !== null && <Lock className="size-3.5" aria-label={e.b2cLocked} />}
                </label>
              </div>
            </div>
          )}
        </Section>

        <Section screen={SCREEN} title="Audience builder" label="Reach" state={estimate} idle={audience.territories.length === 0 && 'Pick at least one territory'}>
          {(est) => (
            <div className="space-y-4">
              <div className={cn('rounded-2xl p-4', tooSmall ? 'bg-danger/10' : 'bg-success/10')}>
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Users className="size-4" /> Farms in this audience
                </p>
                <p className={cn('num font-display text-4xl font-bold', tooSmall ? 'text-danger' : 'text-success')}>{formatNumber(est.farms)}</p>
                {tooSmall ? (
                  <p className="text-sm text-danger">At least {est.minFarms} farms are needed, so no farm can be singled out.</p>
                ) : (
                  <p className="text-sm text-muted-foreground">Fares start at {formatInrShort(toNumber(est.startingFare))} a day</p>
                )}
              </div>
              {tooSmall && est.widening.length > 0 && (
                <div>
                  <p className="mb-1 text-xs font-semibold text-muted-foreground">To widen it</p>
                  <ul className="list-disc space-y-0.5 pl-5 text-sm">
                    {est.widening.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
              {est.mandals.length > 0 && (
                <ul className="space-y-1 text-sm">
                  {est.mandals.slice(0, 8).map((m) => (
                    <li key={m.mandal} className="flex justify-between">
                      <span>{m.mandal}</span>
                      <span className="num text-muted-foreground">{formatNumber(m.farms)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Section>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {bookingId !== null ? (
          <ActionButton action={discard} variant="ghost" onClick={() => setAsking(true)}>
            <Trash2 /> Discard draft
          </ActionButton>
        ) : (
          <span />
        )}
        <ActionButton action={bookingId === null ? create : save} disabled={!ready} onClick={() => void next()}>
          Placement and dates <ArrowRight />
        </ActionButton>
      </div>
      {asking && bookingId !== null && (
        <ConfirmDialog
          title="Discard this draft?"
          text="The choices made so far are deleted."
          confirmLabel="Discard"
          tone="danger"
          busy={discard.busy}
          onCancel={() => {
            discard.reset();
            setAsking(false);
          }}
          onConfirm={() =>
            void discard
              .run({ params: { id: bookingId } })
              .then(() => {
                discard.reset();
                void navigate('/ads/book', { replace: true });
                setAsking(false);
                setSeeded(false);
                setObjective(null);
                setProductIds([]);
                setAudience(EMPTY);
              })
              .catch(fail)
          }
        />
      )}
    </div>
  );
}
