import { PackageX, Recycle, Truck } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction } from '@/api/vendor';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PendingPill } from '@/components/data/PendingApi';
import { Button } from '@/components/ui/button';
import { formatMoney, formatNumber, toNumber } from '@/lib/format';

import type { DamageCase } from '../types';

type Choice = 'RETURN' | 'DESTROY';

/** BL-17: inbound damage, the vendor elects return or certified destruction at its own cost (API #100). */
export function DamageElection({ damage, onDone }: { damage: DamageCase | null; onDone: () => void }) {
  const elect = useVendorAction('postVendorDamageIncidentsByIdElection');
  const [asking, setAsking] = useState<Choice | null>(null);
  if (damage === null)
    return <p className="text-sm text-muted-foreground">No damaged units on this receipt.</p>;
  if (damage.election !== null)
    return (
      <p className="text-sm">
        You chose <strong>{damage.election === 'RETURN' ? 'return' : 'certified destruction'}</strong> for{' '}
        {formatNumber(damage.units)} damaged units.
      </p>
    );
  const options = [
    { choice: 'RETURN' as const, label: 'Return', cost: `freight ${formatMoney(toNumber(damage.returnFreight))}`, icon: Truck },
    { choice: 'DESTROY' as const, label: 'Certified destruction', cost: formatMoney(toNumber(damage.destructionFee)), icon: Recycle },
  ];
  const confirm = async (choice: Choice) => {
    try {
      await elect.run({ params: { id: damage.incidentId }, body: { election: choice } });
      elect.reset();
      setAsking(null);
      toast.success('Election saved');
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/8 p-3 text-sm">
        <PackageX className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
        <p>
          {formatNumber(damage.units)} units arrived damaged. Choose what happens to them; the cost is yours
          (BL-17).
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
        {options.map((o) => (
          <Button
            key={o.choice}
            variant="outline"
            className="h-auto justify-start py-2.5 text-left"
            disabled={elect.pending || elect.busy}
            onClick={() => setAsking(o.choice)}
          >
            <o.icon className="text-primary" />
            <span>
              <span className="block font-semibold">{o.label}</span>
              <span className="block text-xs font-normal text-muted-foreground">{o.cost}</span>
            </span>
          </Button>
        ))}
      </div>
      {elect.pending && (
        <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <PendingPill /> Saving the election needs API #100.
        </p>
      )}
      {asking !== null && (
        <ConfirmDialog
          title={asking === 'RETURN' ? 'Return the damaged units?' : 'Destroy the damaged units?'}
          text={`${formatNumber(damage.units)} units. This choice cannot be changed afterwards.`}
          confirmLabel={asking === 'RETURN' ? 'Return them' : 'Destroy them'}
          tone={asking === 'DESTROY' ? 'danger' : 'primary'}
          busy={elect.busy}
          onConfirm={() => void confirm(asking)}
          onCancel={() => {
            elect.reset();
            setAsking(null);
          }}
        />
      )}
    </div>
  );
}
