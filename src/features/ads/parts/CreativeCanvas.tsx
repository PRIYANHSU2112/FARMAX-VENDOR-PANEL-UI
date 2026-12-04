import { cn } from '@/lib/cn';

import type { Layer } from '../types';

/**
 * Live HTML preview of a template creative. Layer boxes are % of the canvas and text size is % of
 * its width, so the preview scales with the panel. The rendered file comes from API #152.
 */
export function CreativeCanvas({ width, height, background, layers, active }: { width: number; height: number; background: string; layers: readonly Layer[]; active: string | null }) {
  return (
    <div
      role="img"
      aria-label="Creative preview"
      className="relative w-full overflow-hidden rounded-xl border shadow-sm"
      style={{ aspectRatio: `${String(width)} / ${String(height)}`, background, containerType: 'inline-size' }}
    >
      {layers.map((l) => (
        <div
          key={l.layerId}
          className={cn('absolute flex items-center overflow-hidden', active === l.layerId && 'outline-2 outline-offset-1 outline-primary outline-dashed')}
          style={{ left: `${String(l.x)}%`, top: `${String(l.y)}%`, width: `${String(l.w)}%`, height: `${String(l.h)}%`, background: l.kind === 'SHAPE' ? l.color : undefined }}
        >
          {l.kind === 'TEXT' && (
            <span className="w-full leading-tight font-bold break-words" style={{ color: l.color, fontSize: `${String(l.size ?? 5)}cqw` }}>
              {l.text}
            </span>
          )}
          {l.kind === 'IMAGE' && l.imageUrl !== undefined && <img src={l.imageUrl} alt="" className="size-full object-contain" />}
        </div>
      ))}
      <span className="absolute top-[3%] left-[2%] rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold text-white">Sponsored</span>
    </div>
  );
}
