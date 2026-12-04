import { Camera, FileDown, MapPin } from 'lucide-react';

import { formatDateTime, formatNumber } from '@/lib/format';

import type { ReceiptView } from '../types';

/** Receipt acknowledgement: received / damaged / short, GPS-stamped photos, GRN. */
export function ReceiptCard({ r }: { r: ReceiptView }) {
  const stats = [
    { label: 'Received', value: `${formatNumber(r.received)} of ${formatNumber(r.expected)}`, tone: 'text-success' },
    { label: 'Damaged', value: formatNumber(r.damaged), tone: r.damaged > 0 ? 'text-warning' : '' },
    { label: 'Short', value: formatNumber(r.short), tone: r.short > 0 ? 'text-danger' : '' },
  ];
  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-3 gap-2">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border bg-surface-muted/40 p-2.5">
            <dt className="text-[11px] text-muted-foreground">{s.label}</dt>
            <dd className={`num text-base font-bold ${s.tone}`}>{s.value}</dd>
          </div>
        ))}
      </dl>
      {r.photos.length > 0 && (
        <div>
          <p className="mb-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Camera className="size-3.5" /> GPS-stamped photos
          </p>
          <div className="grid grid-cols-3 gap-2">
            {r.photos.slice(0, 6).map((p) => (
              <a
                key={p.url}
                href={p.url}
                target="_blank"
                rel="noreferrer"
                title={`${formatDateTime(p.takenAt)}${p.lat === null ? '' : ` · ${p.lat.toFixed(4)}, ${(p.lng ?? 0).toFixed(4)}`}`}
                className="group relative aspect-square overflow-hidden rounded-lg border bg-surface-muted"
              >
                <img src={p.url} alt="Receipt photo" loading="lazy" className="size-full object-cover transition-transform duration-300 group-hover:scale-105" />
                {p.lat !== null && <MapPin className="absolute right-1 bottom-1 size-3.5 text-white drop-shadow" aria-hidden />}
              </a>
            ))}
          </div>
        </div>
      )}
      {r.grnUrl !== null && (
        <a href={r.grnUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
          <FileDown className="size-4" /> Download GRN
        </a>
      )}
    </div>
  );
}
