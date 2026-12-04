import { AlertTriangle } from 'lucide-react';

import { StatTiles } from '@/components/data/StatTiles';
import { formatMoney, toNumber } from '@/lib/format';

import type { Simulation } from '../types';

const money = (v: string | number) => formatMoney(toNumber(v), true);

/** Margin impact of an offer before it is sent (API #171). */
export function Economics({ sim, per = 'unit' }: { sim: Simulation; per?: 'unit' | 'bundle' }) {
  return (
    <div className="space-y-3">
      <StatTiles
        cols={2}
        items={[
          { label: `Farmer pays per ${per}`, value: money(sim.farmerPrice) },
          { label: 'FarmX fee', value: money(sim.farmxFee) },
          { label: 'Floor price', value: money(sim.floor) },
          { label: `You receive per ${per}`, value: money(sim.vendorReceipt), tone: sim.belowFloor ? 'danger' : 'success' },
        ]}
      />
      {sim.separately !== null && (
        <dl className="grid grid-cols-2 gap-2 rounded-xl border p-3 text-sm">
          <dt className="col-span-2 text-xs font-semibold text-muted-foreground uppercase">Sold one by one today</dt>
          <dd>
            Farmer pays <span className="num font-semibold">{money(sim.separately.farmerPrice)}</span>
          </dd>
          <dd>
            You receive <span className="num font-semibold">{money(sim.separately.vendorReceipt)}</span>
          </dd>
        </dl>
      )}
      {sim.belowFloor && (
        <p className="flex items-center gap-2 rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">
          <AlertTriangle className="size-4 shrink-0" /> Below the floor price: this offer cannot run.
        </p>
      )}
    </div>
  );
}
