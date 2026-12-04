import { Link } from 'react-router';

import { Countdown } from '@/components/data/Countdown';
import { StepTracker } from '@/components/data/StepTracker';
import { cn } from '@/lib/cn';

import { BOOK_STEPS, stepUrl } from './labels';

/** Steps of Book Ad Slot, with links back to finished steps and the seat-hold clock once seats are held. */
export function BookingStepper({ step, bookingId, holdExpiresAt }: { step: number; bookingId: string | null; holdExpiresAt?: string | null }) {
  return (
    <div className="panel space-y-3 px-4 py-3 sm:px-5">
      <StepTracker steps={BOOK_STEPS.map((s, i) => ({ label: s.label, state: i < step ? 'done' : i === step ? 'current' : 'todo' }))} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        {bookingId !== null &&
          BOOK_STEPS.slice(0, step).map((s, i) => (
            <Link key={s.path} to={stepUrl(i, bookingId)} className={cn('text-muted-foreground hover:text-primary')}>
              ← {s.label}
            </Link>
          ))}
        {holdExpiresAt !== undefined && holdExpiresAt !== null && (
          <span className="ml-auto inline-flex items-center gap-1.5">
            Seats held for <Countdown to={holdExpiresAt} warn={5} danger={1} expired="Hold expired: pick the dates again" />
          </span>
        )}
      </div>
    </div>
  );
}
