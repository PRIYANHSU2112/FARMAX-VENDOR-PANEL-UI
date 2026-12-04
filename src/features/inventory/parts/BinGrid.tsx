import { cn } from '@/lib/cn';

import type { BinMap, BinState } from '../types';

const CELL: Record<BinState, string> = {
  GREEN: 'bg-success/80 text-white',
  AMBER: 'bg-warning/85 text-white',
  RED: 'bg-danger/85 text-white',
  QUARANTINE: 'bg-info/70 text-white bg-[repeating-linear-gradient(45deg,transparent_0_4px,rgb(255_255_255/0.25)_4px_8px)]',
  EMPTY: 'border border-dashed bg-transparent text-muted-foreground',
  OTHER: 'bg-surface-muted/60 text-transparent',
};

const LEGEND: { state: BinState; label: string }[] = [
  { state: 'GREEN', label: 'Fresh' },
  { state: 'AMBER', label: 'Ageing' },
  { state: 'RED', label: 'Near expiry' },
  { state: 'QUARANTINE', label: 'Quarantined' },
  { state: 'EMPTY', label: 'Your empty bin' },
  { state: 'OTHER', label: 'Not yours' },
];

/** Aisle → rack blocks, shelves as rows and bins as cells; other vendors' bins stay blank. */
export function BinGrid({ map, selected, onPick }: { map: BinMap; selected: string | null; onPick: (binId: string) => void }) {
  const aisles = [...new Set(map.bins.map((b) => b.aisle))];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 text-xs">
        {LEGEND.map((l) => (
          <span key={l.state} className="flex items-center gap-1.5">
            <span className={cn('size-3 rounded', CELL[l.state])} /> {l.label}
          </span>
        ))}
      </div>
      <div className="flex gap-4 overflow-x-auto pb-2">
        {aisles.map((aisle) => {
          const bins = map.bins.filter((b) => b.aisle === aisle);
          const racks = [...new Set(bins.map((b) => b.rack))];
          return (
            <div key={aisle} className="shrink-0 space-y-2">
              <p className="text-xs font-semibold text-muted-foreground">Aisle {aisle}</p>
              <div className="flex gap-2">
                {racks.map((rack) => {
                  const inRack = bins.filter((b) => b.rack === rack);
                  const shelves = [...new Set(inRack.map((b) => b.shelf))].sort().reverse();
                  return (
                    <div key={rack} className="space-y-1 rounded-lg bg-surface-muted/40 p-1.5">
                      {shelves.map((shelf) => (
                        <div key={shelf} className="flex gap-1">
                          {inRack
                            .filter((b) => b.shelf === shelf)
                            .map((b) => {
                              const mine = b.state !== 'OTHER';
                              return (
                                <button
                                  key={b.binId}
                                  type="button"
                                  disabled={!mine}
                                  onClick={() => onPick(b.binId)}
                                  title={mine ? `${b.code} · ${String(b.units)} units` : undefined}
                                  aria-label={mine ? `Bin ${b.code}, ${String(b.units)} units` : 'Bin of another vendor'}
                                  className={cn('grid size-8 place-items-center rounded text-[9px] font-semibold transition-transform enabled:hover:scale-110', CELL[b.state], selected === b.binId && 'ring-2 ring-foreground ring-offset-1 ring-offset-background')}
                                >
                                  {mine && b.units > 0 ? b.units : ''}
                                </button>
                              );
                            })}
                        </div>
                      ))}
                      <p className="text-center text-[10px] text-muted-foreground">R{rack}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
