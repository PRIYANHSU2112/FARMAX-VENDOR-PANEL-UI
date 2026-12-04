import { Plus, Save, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction } from '@/api/vendor';
import { FormField } from '@/components/common/FormField';
import { ActionButton } from '@/components/data/ActionButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { cn } from '@/lib/cn';

import type { CallType, RepWeek, Window } from '../types';
import { isHalfHour } from './week';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const CALL_TYPES: { value: CallType; label: string }[] = [
  { value: 'VOICE', label: 'Voice call' },
  { value: 'VIDEO', label: 'Video call' },
  { value: 'FARM_VISIT', label: 'Farm visit' },
];

/** Weekly windows, call types, covered pin codes and daily cap of one rep (API #118). */
export function AvailabilitySheet({ rep, onClose, onSaved }: { rep: RepWeek['reps'][number]; onClose: () => void; onSaved: () => void }) {
  const save = useVendorAction('putVendorRepsByIdAvailability');
  const [windows, setWindows] = useState<Window[]>(rep.windows);
  const [types, setTypes] = useState<CallType[]>(rep.callTypes);
  const [pins, setPins] = useState(rep.pinCodes.join(', '));
  const [cap, setCap] = useState(String(rep.dailyCap));
  const pinList = [...new Set(pins.split(/[\s,;]+/).filter(Boolean))];
  const badPins = pinList.filter((p) => !/^\d{6}$/.test(p));
  const badWindow = windows.some((w) => !isHalfHour(w.start) || !isHalfHour(w.end) || w.end <= w.start);
  const capOk = /^\d+$/.test(cap) && Number(cap) >= 1 && Number(cap) <= 50;
  const ok = !badWindow && badPins.length === 0 && pinList.length > 0 && types.length > 0 && capOk;
  const setWindow = (i: number, change: Partial<Window>) => setWindows((ws) => ws.map((w, j) => (j === i ? { ...w, ...change } : w)));
  const close = () => {
    save.reset();
    onClose();
  };

  return (
    <Sheet
      open
      onOpenChange={(o) => !o && close()}
      size="lg"
      title={`Availability · ${rep.name}`}
      description="Farmers book calls inside these windows; leads outside the pin codes go to another rep."
      footer={
        <ActionButton
          action={save}
          className="w-full"
          disabled={!ok}
          onClick={() =>
            void save
              .run({ params: { id: rep.repId }, body: { windows, callTypes: types, pinCodes: pinList, dailyCap: Number(cap) } })
              .then(() => {
                save.reset();
                toast.success('Availability saved');
                onSaved();
              })
              .catch((e: unknown) => toast.error(errorMessage(e)))
          }
        >
          <Save /> Save availability
        </ActionButton>
      }
    >
      <div className="space-y-5">
        <div className="space-y-2">
          <p className="text-sm font-medium">Weekly windows (30-minute steps)</p>
          {WEEKDAYS.map((label, i) => {
            const day = i + 1;
            return (
              <div key={label} className="flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2">
                <span className="w-10 text-sm font-semibold">{label}</span>
                {windows.map((w, j) =>
                  w.weekday !== day ? null : (
                    <span key={j} className="inline-flex items-center gap-1">
                      <input type="time" step={1800} aria-label={`${label} start`} value={w.start} onChange={(e) => setWindow(j, { start: e.target.value })} className={cn('field-input h-9 w-28', (!isHalfHour(w.start) || w.end <= w.start) && 'border-danger')} />
                      –
                      <input type="time" step={1800} aria-label={`${label} end`} value={w.end} onChange={(e) => setWindow(j, { end: e.target.value })} className={cn('field-input h-9 w-28', (!isHalfHour(w.end) || w.end <= w.start) && 'border-danger')} />
                      <Button size="icon-sm" variant="ghost" aria-label={`Remove ${label} window`} onClick={() => setWindows((ws) => ws.filter((_, k) => k !== j))}>
                        <Trash2 />
                      </Button>
                    </span>
                  ),
                )}
                <Button size="sm" variant="ghost" onClick={() => setWindows((ws) => [...ws, { weekday: day, start: '10:00', end: '13:00' }])}>
                  <Plus /> Window
                </Button>
              </div>
            );
          })}
          {badWindow && <p className="text-xs text-danger">Each window needs half-hour times, and the end after the start.</p>}
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Call types</legend>
          <div className="flex flex-wrap gap-2">
            {CALL_TYPES.map((c) => {
              const on = types.includes(c.value);
              return (
                <button
                  key={c.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setTypes((t) => (on ? t.filter((x) => x !== c.value) : [...t, c.value]))}
                  className={cn('rounded-full border px-3 py-1.5 text-sm', on ? 'border-primary bg-primary-soft font-medium text-primary' : 'hover:bg-surface-muted')}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <FormField id="av-pins" label="Covered pin codes" required help="6-digit pin codes, comma separated" error={badPins.length > 0 ? `Not a pin code: ${badPins.join(', ')}` : undefined} counter={`${String(pinList.length)}`}>
          <textarea id="av-pins" rows={3} value={pins} onChange={(e) => setPins(e.target.value)} className="field-input h-auto py-2.5 font-mono text-sm" />
        </FormField>
        <FormField id="av-cap" label="Daily cap" required help="Most calls a day (1–50)" error={cap !== '' && !capOk ? 'Between 1 and 50' : undefined}>
          <Input id="av-cap" inputMode="numeric" value={cap} onChange={(e) => setCap(e.target.value)} className="w-32" />
        </FormField>
      </div>
    </Sheet>
  );
}
