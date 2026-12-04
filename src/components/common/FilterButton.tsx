import { SlidersHorizontal } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

/** "Filters (2)". */
export function FilterButton({
  open,
  count,
  onClick,
}: {
  open: boolean;
  count: number;
  onClick: () => void;
}) {
  return (
    <Button variant={open ? 'primary' : 'outline'} onClick={onClick} aria-expanded={open}>
      <SlidersHorizontal /> Filters
      {count > 0 && (
        <span
          className={cn(
            'grid size-5 place-items-center rounded-full text-[11px] font-semibold',
            open ? 'bg-white/25' : 'bg-primary text-white',
          )}
          aria-label={`${String(count)} active`}
        >
          {count}
        </span>
      )}
    </Button>
  );
}
