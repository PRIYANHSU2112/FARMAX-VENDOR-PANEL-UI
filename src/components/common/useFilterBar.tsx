import { useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';

import { FilterButton } from './FilterButton';

interface FilterBarProps<T> {
  /** Filters in use. */
  value: T;
  onApply: (value: T) => void;
  /** Filters of a fresh list. */
  empty: T;
  /** How many of them are set. */
  count: (value: T) => number;
  /** The inputs; `set` changes the draft (phones) or the list at once (larger screens). */
  children: (value: T, set: (value: T) => void) => ReactNode;
  phone: boolean;
}

/**
 * Filters of a list. Tablet and desktop: a panel under the toolbar that filters at once. Phones: a
 * drawer with Apply and Reset. Returns the button and the panel, so the toolbar can place both.
 */
export function useFilterBar<T>({
  value,
  onApply,
  empty,
  count,
  children,
  phone,
}: FilterBarProps<T>): { button: ReactNode; panel: ReactNode } {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const n = count(value);
  const button = (
    <FilterButton
      open={open}
      count={n}
      onClick={() => {
        // The drawer starts with what is in use now.
        if (!open) setDraft(value);
        setOpen(!open);
      }}
    />
  );
  if (!open) return { button, panel: null };
  if (!phone)
    return {
      button,
      panel: (
        <div className="grid gap-3 rounded-2xl border bg-surface-muted/40 p-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {children(value, onApply)}
        </div>
      ),
    };
  return {
    button,
    panel: (
      <Sheet
        open
        onOpenChange={setOpen}
        title="Filters"
        side="bottom"
        footer={
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              onClick={() => {
                setDraft(empty);
                onApply(empty);
                setOpen(false);
              }}
            >
              Reset
            </Button>
            <Button
              onClick={() => {
                onApply(draft);
                setOpen(false);
              }}
            >
              Apply{count(draft) > 0 ? ` (${String(count(draft))})` : ''}
            </Button>
          </div>
        }
      >
        <div className="grid gap-4 p-4">{children(draft, setDraft)}</div>
      </Sheet>
    ),
  };
}
