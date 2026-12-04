import { Check, Circle } from 'lucide-react';

import { cn } from '@/lib/cn';

import { passwordChecks } from '../password';

export function PasswordRules({ value }: { value: string }) {
  return (
    <ul className="space-y-1 text-xs" aria-live="polite">
      {passwordChecks(value).map((c) => (
        <li key={c.label} className={cn('flex items-center gap-1.5', c.ok ? 'text-success' : 'text-muted-foreground')}>
          {c.ok ? <Check className="size-3.5" /> : <Circle className="size-3" />} {c.label}
        </li>
      ))}
      <li className="pl-5 text-muted-foreground">Not a recent or common password (checked on save).</li>
    </ul>
  );
}
