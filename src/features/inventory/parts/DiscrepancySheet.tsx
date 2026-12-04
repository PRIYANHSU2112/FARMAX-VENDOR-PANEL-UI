import { Send } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction } from '@/api/vendor';
import { FormField } from '@/components/common/FormField';
import { ActionButton } from '@/components/data/ActionButton';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';

const EMPTY = { item: '', batch: '', bin: '', expected: '', seen: '', note: '' };

/** Tell FarmX the stock looks wrong (API #77). Only FarmX (Super Admin) adjusts stock. */
export function DiscrepancySheet({ prefill, onClose }: { prefill: Partial<typeof EMPTY>; onClose: () => void }) {
  const report = useVendorAction('postVendorInventoryDiscrepancies');
  const [f, setF] = useState({ ...EMPTY, ...prefill });
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const whole = (v: string) => /^\d+$/.test(v);
  const ok = f.item.trim() !== '' && f.batch.trim() !== '' && whole(f.expected) && whole(f.seen) && f.expected !== f.seen;
  const close = () => {
    report.reset();
    onClose();
  };

  return (
    <Sheet
      open
      onOpenChange={(o) => !o && close()}
      title="Report a discrepancy"
      description="FarmX checks the bin and corrects the stock if needed. You cannot change stock yourself."
      footer={
        <ActionButton
          action={report}
          className="w-full"
          disabled={!ok}
          onClick={() =>
            void report
              .run({ body: { item: f.item.trim(), batch: f.batch.trim(), bin: f.bin.trim() || undefined, expectedUnits: Number(f.expected), seenUnits: Number(f.seen), note: f.note.trim() || undefined } })
              .then(() => {
                toast.success('Sent to the FarmX warehouse team');
                close();
              })
              .catch((e: unknown) => toast.error(errorMessage(e)))
          }
        >
          <Send /> Send report
        </ActionButton>
      }
    >
      <div className="form-grid">
        <FormField id="d-item" label="Item" required wide>
          <Input id="d-item" value={f.item} onChange={set('item')} />
        </FormField>
        <FormField id="d-batch" label="Batch" required>
          <Input id="d-batch" value={f.batch} onChange={set('batch')} className="font-mono" />
        </FormField>
        <FormField id="d-bin" label="Bin">
          <Input id="d-bin" value={f.bin} onChange={set('bin')} className="font-mono" />
        </FormField>
        <FormField id="d-exp" label="Units expected" required>
          <Input id="d-exp" inputMode="numeric" value={f.expected} onChange={set('expected')} />
        </FormField>
        <FormField id="d-seen" label="Units seen" required error={f.expected !== '' && f.expected === f.seen ? 'Same as expected: nothing to report' : undefined}>
          <Input id="d-seen" inputMode="numeric" value={f.seen} onChange={set('seen')} />
        </FormField>
        <FormField id="d-note" label="Note" wide>
          <textarea id="d-note" rows={3} value={f.note} onChange={set('note')} className="field-input h-auto py-2.5" />
        </FormField>
      </div>
    </Sheet>
  );
}
