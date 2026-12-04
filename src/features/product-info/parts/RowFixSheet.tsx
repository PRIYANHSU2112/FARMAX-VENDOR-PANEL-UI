import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction } from '@/api/vendor';
import { FormField } from '@/components/common/FormField';
import { ActionButton } from '@/components/data/ActionButton';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';

import type { ValidationRow } from '../types';

/** Fix the values of one file row and validate it again (API #46). */
export function RowFixSheet({ uploadId, row, onClose, onFixed }: { uploadId: string; row: ValidationRow; onClose: () => void; onFixed: () => void }) {
  const fix = useVendorAction<ValidationRow>('patchVendorProductInfoUploadsByIdRowsByRowId');
  const [values, setValues] = useState(row.values);
  const errorOf = (f: string) => row.errors.find((e) => e.field === f)?.message;
  const close = () => {
    fix.reset();
    onClose();
  };

  return (
    <Sheet
      open
      onOpenChange={(o) => !o && close()}
      title={`Row ${String(row.rowNo)} · ${row.product}`}
      description="Correct the fields in red, then validate the row again. Price columns are ignored."
      footer={
        <ActionButton
          action={fix}
          className="w-full"
          onClick={() =>
            void fix
              .run({ params: { id: uploadId, rowId: row.rowId }, body: { values } })
              .then((r) => {
                fix.reset();
                toast[r.state === 'GOOD' ? 'success' : 'warning'](r.state === 'GOOD' ? 'Row is good now' : 'Row still has errors');
                onFixed();
              })
              .catch((e: unknown) => toast.error(errorMessage(e)))
          }
        >
          <RefreshCw /> Save and validate
        </ActionButton>
      }
    >
      <div className="space-y-4">
        {Object.keys(row.values).map((f) => (
          <FormField key={f} id={`fix-${f}`} label={f} error={errorOf(f)}>
            <Input id={`fix-${f}`} value={values[f] ?? ''} aria-invalid={errorOf(f) !== undefined} onChange={(e) => setValues((v) => ({ ...v, [f]: e.target.value }))} />
          </FormField>
        ))}
      </div>
    </Sheet>
  );
}
